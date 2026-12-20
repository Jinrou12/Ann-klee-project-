import React, { useRef, useState, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Smartphone, Monitor, FileText, LayoutGrid, Award, ChevronLeft, ChevronRight, ArrowRight, Hand, Home, Sparkles, Menu } from 'lucide-react';
import { toKhmerDigits } from '../utils/khmerNumerals';
import {
  EXTRA_ADMIN_MODULES,
  sanitizeHomeAppMode,
  sanitizeModuleBarOrder,
  swapModuleIntoHomeSlot,
  loadModuleBarOrder,
  saveModuleBarOrder
} from '../utils/adminModulesConfig';
import { renderModuleIcon } from './AdminModulePlaceholderView';
import {
  playLotusSlideSound,
  playLotusReorderTick,
  playLotusDropConfirm
} from '../utils/lotusSoundEffects';

const HOLD_TO_REORDER_MS = 240;
const MOVE_CANCEL_THRESHOLD_PX = 8;

function moveOrderItem(list, fromIndex, toIndex) {
  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= list.length || toIndex >= list.length) {
    return list;
  }
  const next = [...list];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

function MonthSelector({
  useKhmerNumerals = true,
  isMobile = false,
  mobilePreviewA4 = false,
  onToggleMobilePreviewA4,
  onOpenMobileMenu,
  appMode = 'main',
  homeMode = 'main',
  moduleBarOrder = null,
  onSetModuleBarOrder = null,
  onSetHomeMode,
  onGoHome,
  onSelectAppMode,
  onToggleAppMode,
  onToggleAwardMode,
  enableMultiPeriod = false,
  periodMode = 'month'
}) {
  const safeHomeMode = sanitizeHomeAppMode(homeMode);
  const homeModeRef = useRef(safeHomeMode);
  const prevHomeModeRef = useRef(safeHomeMode);

  const isMultiMonthPeriod =
    enableMultiPeriod && (periodMode === 'year' || periodMode === 'semester1' || periodMode === 'semester2');

  const multiMonthCount = periodMode === 'year' ? 10 : periodMode === 'semester1' ? 6 : periodMode === 'semester2' ? 4 : 1;
  const fmtNum = (n) => (useKhmerNumerals ? toKhmerDigits(n) : String(n));

  // Unified persistent order for ALL 9 non-home ribbon buttons (10 total modules = 1 Home + 9 ribbons)
  const [buttonOrder, setButtonOrder] = useState(() =>
    moduleBarOrder
      ? sanitizeModuleBarOrder(moduleBarOrder, safeHomeMode)
      : loadModuleBarOrder(safeHomeMode)
  );
  const orderRef = useRef(buttonOrder);

  const barCardRef = useRef(null);
  const leftRailRef = useRef(null);
  const lotusHomeBtnRef = useRef(null);
  const homeBtnRef = useRef(null);
  const buttonElsRef = useRef({});
  const pcScrollRef = useRef(null);
  const mobileScrollRef = useRef(null);
  const ghostRef = useRef(null);

  // PC Left Hanging Rail (Centered in Empty Left Margin — Image 3)
  // Active only on wide PC screens where left gutter >= 190px; narrow PC & Mobile keep standard scroll bar
  const [pcLayoutMetrics, setPcLayoutMetrics] = useState({ leftGutter: 0, cardWidth: 1160, cardHeight: 52, scrollBoxWidth: 0 });
  const [railOffset, setRailOffset] = useState(null); // null until first layout measurement -> initializes to default 2-3 overflow buttons
  const [lastFlowEvent, setLastFlowEvent] = useState(null); // { id, dir: 'in' | 'out', seq }
  const railOffsetRef = useRef(0);
  const maxRailOffsetRef = useRef(0);
  const railGeomRef = useRef({ firstRailBtnTop: 88, railPitchY: 50 });
  const wheelThrottleRef = useRef(0);
  const flowSeqRef = useRef(0);

  // PC quick drag-to-scroll / conveyor swipe state + 3-point live lotus physics tension
  const panStateRef = useRef({ active: false, startX: 0, startScrollLeft: 0, dragged: false, stepCarryPx: 0 });
  const budPullRef = useRef({ active: false });
  const [isPanningPc, setIsPanningPc] = useState(false);
  const [isPullingBud, setIsPullingBud] = useState(false);
  const [isDraggingSwipeArrow, setIsDraggingSwipeArrow] = useState(false);
  const [swipeArrowDragX, setSwipeArrowDragX] = useState(0);
  const [isHoveringLotusRoots, setIsHoveringLotusRoots] = useState(false);
  const [lotusLiveTension, setLotusLiveTension] = useState({
    stretchY: 0,
    rootShiftX: 0,
    bloomTiltDeg: 0,
    budSwayDeg: 0
  });
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  // Long-press drag-to-reorder state (PC Mouse + Mobile Touch /pm)
  const pressPendingRef = useRef(null);
  const reorderActiveRef = useRef(null);
  const autoScrollRafRef = useRef(null);
  const suppressNextClickRef = useRef(false);
  const toastTimerRef = useRef(null);
  const activeDragCleanupsRef = useRef(new Set());

  const [draggingButton, setDraggingButton] = useState(null); // { id, width, height, initialLeft, initialTop }
  const [isHoveringHomeDrop, setIsHoveringHomeDrop] = useState(false);
  const [reorderToastVisible, setReorderToastVisible] = useState(false);
  const [reorderToastMsg, setReorderToastMsg] = useState('');

  // Keep 9-ribbon list automatically synced whenever Cloud Realtime updates `homeMode` or `moduleBarOrder`
  useEffect(() => {
    homeModeRef.current = safeHomeMode;
    const prevHome = prevHomeModeRef.current;
    if (prevHome !== safeHomeMode) {
      prevHomeModeRef.current = safeHomeMode;
      const nextOrder = moduleBarOrder
        ? sanitizeModuleBarOrder(moduleBarOrder, safeHomeMode)
        : swapModuleIntoHomeSlot(orderRef.current, safeHomeMode, prevHome);
      orderRef.current = nextOrder;
      setButtonOrder(nextOrder);
      saveModuleBarOrder(nextOrder, safeHomeMode);
    }
  }, [safeHomeMode, moduleBarOrder]);

  useEffect(() => {
    if (!Array.isArray(moduleBarOrder) || moduleBarOrder.length === 0) return;
    if (reorderActiveRef.current) return;
    const clean = sanitizeModuleBarOrder(moduleBarOrder, safeHomeMode);
    const same =
      clean.length === orderRef.current.length &&
      clean.every((id, idx) => id === orderRef.current[idx]);
    if (!same) {
      orderRef.current = clean;
      setButtonOrder(clean);
      saveModuleBarOrder(clean, safeHomeMode);
    }
  }, [moduleBarOrder, safeHomeMode]);

  // Require >= 212px gutter so uniformRailWidth (min 146px) + minPoleForLotus + 22px root gap never overlaps Box 1
  const useLeftRail = !isMobile && pcLayoutMetrics.leftGutter >= 212;

  // ALL 9 buttons participate in the unified interlocking swallowtail ribbon conveyor:
  // User can pull all the way until 0 buttons remain in Box 1 (maxRailOffset === 9)!
  const pcAllScrollIds = buttonOrder;
  const maxRailOffset = useLeftRail ? pcAllScrollIds.length : 0;
  const activeRailOffset = useLeftRail ? Math.max(0, Math.min(railOffset ?? maxRailOffset, maxRailOffset)) : 0;
  const pcScrollIds = useLeftRail ? pcAllScrollIds.slice(activeRailOffset) : pcAllScrollIds;
  const isAllPulledOut = useLeftRail && pcScrollIds.length === 0;

  // Measure left empty gutter (Image 3), Box 1 card height, and scrollable slot width on PC
  useEffect(() => {
    if (isMobile) return undefined;

    const measure = () => {
      const cardEl = barCardRef.current;
      const scrollEl = pcScrollRef.current;
      if (!cardEl) return;
      const cardRect = cardEl.getBoundingClientRect();
      const scrollW = scrollEl ? scrollEl.clientWidth : Math.max(0, cardRect.width - 170);
      setPcLayoutMetrics((prev) => {
        const nextLeft = Math.round(cardRect.left);
        const nextW = Math.round(cardRect.width) || 1160;
        const nextH = Math.round(cardRect.height) || 52;
        const nextScrollW = Math.round(scrollW);
        if (
          prev.leftGutter === nextLeft &&
          prev.cardWidth === nextW &&
          prev.cardHeight === nextH &&
          prev.scrollBoxWidth === nextScrollW
        ) {
          return prev;
        }
        return { leftGutter: nextLeft, cardWidth: nextW, cardHeight: nextH, scrollBoxWidth: nextScrollW };
      });
    };

    measure();
    const rafId = requestAnimationFrame(measure);
    window.addEventListener('resize', measure);

    let ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(measure);
      if (barCardRef.current) ro.observe(barCardRef.current);
      if (pcScrollRef.current) ro.observe(pcScrollRef.current);
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', measure);
      if (ro) ro.disconnect();
    };
  }, [isMobile, isAllPulledOut]);

  useEffect(() => {
    orderRef.current = buttonOrder;
    maxRailOffsetRef.current = maxRailOffset;
    railOffsetRef.current = activeRailOffset;
  }, [buttonOrder, maxRailOffset, activeRailOffset]);

  // Step the L-shaped conveyor cleanly by -1 (Left Rail -> Top Box 1) or +1 (Top Box 1 -> Left Rail)
  const stepRailConveyor = useCallback((delta) => {
    if (!useLeftRail) return false;
    const current = railOffsetRef.current;
    const limit = maxRailOffsetRef.current;
    const next = Math.max(0, Math.min(limit, current + delta));
    if (next === current) return false;

    const ids = orderRef.current;
    const movedId = delta < 0 ? ids[next] : ids[current];
    flowSeqRef.current += 1;
    setLastFlowEvent({ id: movedId, dir: delta < 0 ? 'in' : 'out', seq: flowSeqRef.current });
    railOffsetRef.current = next;
    setRailOffset(next);

    if (!isMobile) {
      playLotusSlideSound(delta < 0 ? 'in' : 'out', next, limit);
    }

    // Keep Box 1 cleanly flush-left whenever a button enters from the left rail
    if (pcScrollRef.current) {
      pcScrollRef.current.scrollTo({ left: 0, behavior: 'smooth' });
    }
    return true;
  }, [useLeftRail, isMobile]);

  const updatePcScrollEdges = useCallback(() => {
    const el = pcScrollRef.current;
    if (!el || isMobile) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    if (useLeftRail) {
      // Left arrow appears whenever buttons are waiting on the Left Hanging Rail (or strip scrolled)
      setCanScrollLeft(railOffsetRef.current > 0 || el.scrollLeft > 4);
      // Right arrow appears whenever more buttons overflow right OR can flow onto left rail
      setCanScrollRight(maxScroll - el.scrollLeft > 4 || railOffsetRef.current < maxRailOffsetRef.current);
    } else {
      setCanScrollLeft(el.scrollLeft > 4);
      setCanScrollRight(maxScroll - el.scrollLeft > 4);
    }
  }, [isMobile, useLeftRail]);

  useEffect(() => {
    if (isMobile) return undefined;
    const el = pcScrollRef.current;
    const cardEl = barCardRef.current;
    if (!el && !cardEl) return undefined;

    updatePcScrollEdges();
    const rafId = requestAnimationFrame(updatePcScrollEdges);

    const handleScroll = () => updatePcScrollEdges();
    const handleWheel = (e) => {
      if (reorderActiveRef.current) return;
      const dominantDelta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(dominantDelta) < 2) return;

      if (useLeftRail) {
        const now = Date.now();
        // Scroll Up/Left -> pull button UP from Left Hanging Rail into Box 1
        // Scroll Down/Right -> push leftmost Box 1 button DOWN onto Left Hanging Rail
        if (dominantDelta < 0 && railOffsetRef.current > 0) {
          e.preventDefault();
          if (now - wheelThrottleRef.current > 160) {
            wheelThrottleRef.current = now;
            stepRailConveyor(-1);
          }
          return;
        }
        if (dominantDelta > 0 && railOffsetRef.current < maxRailOffsetRef.current) {
          e.preventDefault();
          if (now - wheelThrottleRef.current > 160) {
            wheelThrottleRef.current = now;
            stepRailConveyor(1);
          }
          return;
        }
      }

      if (!el || el.scrollWidth <= el.clientWidth + 2) return;
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    };

    if (el) {
      el.addEventListener('scroll', handleScroll, { passive: true });
    }
    const wheelHost = cardEl || el;
    if (wheelHost) {
      wheelHost.addEventListener('wheel', handleWheel, { passive: false });
    }
    const railEl = leftRailRef.current;
    if (railEl) {
      railEl.addEventListener('wheel', handleWheel, { passive: false });
    }
    window.addEventListener('resize', updatePcScrollEdges);

    let ro = null;
    if (typeof ResizeObserver !== 'undefined' && el) {
      ro = new ResizeObserver(updatePcScrollEdges);
      ro.observe(el);
    }

    return () => {
      cancelAnimationFrame(rafId);
      if (el) el.removeEventListener('scroll', handleScroll);
      if (wheelHost) wheelHost.removeEventListener('wheel', handleWheel);
      if (railEl) {
        railEl.removeEventListener('wheel', handleWheel);
      }
      window.removeEventListener('resize', updatePcScrollEdges);
      if (ro) ro.disconnect();
    };
  }, [isMobile, updatePcScrollEdges, isMultiMonthPeriod, buttonOrder, useLeftRail, activeRailOffset, stepRailConveyor]);

  // Cleanup any active drag state and window listeners on unmount
  useEffect(() => {
    const cleanupSet = activeDragCleanupsRef.current;
    return () => {
      cleanupSet.forEach((fn) => {
        try {
          fn();
        } catch {
          // ignore
        }
      });
      cleanupSet.clear();
      if (pressPendingRef.current?.timer) {
        clearTimeout(pressPendingRef.current.timer);
      }
      if (autoScrollRafRef.current) {
        cancelAnimationFrame(autoScrollRafRef.current);
      }
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
      if (typeof document !== 'undefined') {
        document.body.classList.remove('module-reordering-active');
        document.body.classList.remove('lotus-bud-pulling-active');
      }
    };
  }, []);

  const showSavedOrderToast = useCallback((customMsg = '') => {
    setReorderToastMsg(customMsg || '✓ បានប្ដូរទីតាំងប៊ូតុង និងរក្សាទុករួចរាល់');
    setReorderToastVisible(true);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setReorderToastVisible(false);
    }, customMsg ? 2400 : 1700);
  }, []);

  const getModuleLabelById = useCallback((id) => {
    if (id === 'main') return 'ប្រចាំថ្ងៃ';
    if (id === 'award_ceremony') return 'ចែកបណ្ណសរសើរ';
    if (id === 'admin_report') return 'របាយការណ៍';
    const found = EXTRA_ADMIN_MODULES.find((m) => m.id === id);
    return found?.label || id;
  }, []);

  const isPointOverHomeDropTarget = useCallback((clientX, clientY) => {
    const checkEl = (el, pad) => {
      if (!el || !el.getBoundingClientRect) return false;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return false;
      return (
        clientX >= r.left - pad &&
        clientX <= r.right + pad &&
        clientY >= r.top - pad &&
        clientY <= r.bottom + pad
      );
    };
    return checkEl(lotusHomeBtnRef.current, 18) || checkEl(homeBtnRef.current, 10);
  }, []);

  // PC immediate click-drag on Box 1:
  // - When Left Hanging Rail is active: dragging Left -> Right smoothly pulls hanging buttons UP into Box 1!
  //   Dragging Right -> Left smoothly feeds leftmost buttons DOWN onto the Left Hanging Rail (all the way to 9/9)!
  //   Simultaneously drives live botanical tension across Top Bloom, Bottom Bud, and Box 1 Root Fibers!
  // - On narrow PC without Left Rail: standard smooth horizontal scroll pan.
  const handlePcPanStart = (e, options = {}) => {
    if (isMobile || e.button !== 0 || reorderActiveRef.current) return;
    const immediateGrab = Boolean(options?.immediateGrab);
    const el = pcScrollRef.current;
    const canMove = useLeftRail || (el && el.scrollWidth > el.clientWidth + 2);
    if (!canMove) return;

    if (immediateGrab) {
      e.preventDefault();
      e.stopPropagation();
      setIsPanningPc(true);
      document.body.classList.add('lotus-bud-pulling-active');
    }

    panStateRef.current = {
      active: true,
      startX: e.clientX,
      lastStepX: e.clientX,
      startScrollLeft: el ? el.scrollLeft : 0,
      dragged: immediateGrab
    };

    const handleMouseMove = (moveEvent) => {
      if (!panStateRef.current.active || reorderActiveRef.current) {
        panStateRef.current.active = false;
        setIsPanningPc(false);
        document.body.classList.remove('lotus-bud-pulling-active');
        setLotusLiveTension({ stretchY: 0, rootShiftX: 0, bloomTiltDeg: 0, budSwayDeg: 0 });
        return;
      }
      const totalDx = moveEvent.clientX - panStateRef.current.startX;
      if (!panStateRef.current.dragged && Math.abs(totalDx) > MOVE_CANCEL_THRESHOLD_PX) {
        panStateRef.current.dragged = true;
        setIsPanningPc(true);
        document.body.classList.add('lotus-bud-pulling-active');
      }
      if (!panStateRef.current.dragged) return;

      if (useLeftRail) {
        let stepDx = moveEvent.clientX - panStateRef.current.lastStepX;
        const stepThreshold = 54;
        if (stepDx >= stepThreshold) {
          // Dragging Left -> Right: pull hanging button from Left Rail UP into Box 1!
          if (stepRailConveyor(-1)) {
            panStateRef.current.lastStepX = moveEvent.clientX;
            stepDx = 0;
          }
        } else if (stepDx <= -stepThreshold) {
          // Dragging Right -> Left: flow leftmost Box 1 button DOWN onto Left Rail (up to all 9)!
          if (stepRailConveyor(1)) {
            panStateRef.current.lastStepX = moveEvent.clientX;
            stepDx = 0;
          }
        }

        // Smooth real-time botanical response on all 3 lotus elements while dragging Left <-> Right
        const normX = Math.tanh(stepDx / 46);
        setLotusLiveTension({
          stretchY: -normX * 12,
          rootShiftX: normX * 5.2,
          bloomTiltDeg: normX * 6.8,
          budSwayDeg: -normX * 11
        });
        if (stepDx === 0) return;
      }

      if (el && el.scrollWidth > el.clientWidth + 2) {
        el.scrollLeft = panStateRef.current.startScrollLeft - totalDx;
      }
    };

    const detachPanListeners = () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      activeDragCleanupsRef.current.delete(detachPanListeners);
    };

    const handleMouseUp = () => {
      panStateRef.current.active = false;
      setIsPanningPc(false);
      document.body.classList.remove('lotus-bud-pulling-active');
      setLotusLiveTension({ stretchY: 0, rootShiftX: 0, bloomTiltDeg: 0, budSwayDeg: 0 });
      detachPanListeners();
      setTimeout(() => {
        panStateRef.current.dragged = false;
      }, 0);
    };

    activeDragCleanupsRef.current.add(detachPanListeners);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  // Interactive Pull-Cord Drag on Image 1 (Bottom Hanging Pink Lotus Bud):
  // - Pull DOWN -> elastically stretches lotus stem & pulls buttons out of Box 1 one by one (all the way to 9/9 empty Box 1!)
  // - Push UP -> smoothly reels buttons back into Box 1 (all the way back to 0)
  // - Short tap/click -> gently tugs 1 button down (or back up if all 9 are already out)
  const handleLotusBudPointerDown = (e) => {
    if (isMobile || !useLeftRail || e.button !== 0 || reorderActiveRef.current) return;
    e.preventDefault();
    e.stopPropagation();

    const startX = e.clientX;
    const startY = e.clientY;
    let lastStepY = e.clientY;
    let dragged = false;
    const BUD_STEP_PX = 44;

    budPullRef.current = { active: true, pointerId: e.pointerId };
    setIsPullingBud(true);
    document.body.classList.add('lotus-bud-pulling-active');

    const handlePointerMove = (moveEvent) => {
      if (!budPullRef.current.active || moveEvent.pointerId !== e.pointerId) return;
      const totalDx = moveEvent.clientX - startX;
      const totalDy = moveEvent.clientY - startY;
      if (!dragged && Math.hypot(totalDx, totalDy) > 5) {
        dragged = true;
      }

      let stepDy = moveEvent.clientY - lastStepY;

      while (stepDy >= BUD_STEP_PX) {
        if (stepRailConveyor(1)) {
          lastStepY += BUD_STEP_PX;
          stepDy = moveEvent.clientY - lastStepY;
        } else {
          break;
        }
      }

      while (stepDy <= -BUD_STEP_PX) {
        if (stepRailConveyor(-1)) {
          lastStepY -= BUD_STEP_PX;
          stepDy = moveEvent.clientY - lastStepY;
        } else {
          break;
        }
      }

      const normY = Math.tanh(stepDy / 42);
      const swayDeg = Math.max(-18, Math.min(18, -totalDx * 0.22 - normY * 5.5));
      setLotusLiveTension({
        stretchY: normY * 26,
        rootShiftX: -normY * 5.5,
        bloomTiltDeg: -normY * 6.8,
        budSwayDeg: swayDeg
      });
    };

    const detachBudListeners = () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
      activeDragCleanupsRef.current.delete(detachBudListeners);
    };

    const handlePointerEnd = (endEvent) => {
      if (endEvent.pointerId !== e.pointerId) return;
      budPullRef.current.active = false;
      setIsPullingBud(false);
      document.body.classList.remove('lotus-bud-pulling-active');
      setLotusLiveTension({ stretchY: 0, rootShiftX: 0, bloomTiltDeg: 0, budSwayDeg: 0 });
      detachBudListeners();

      // Gentle single-step tug when clicked cleanly without dragging
      if (!dragged) {
        if (railOffsetRef.current < maxRailOffsetRef.current) {
          stepRailConveyor(1);
        } else if (railOffsetRef.current > 0) {
          stepRailConveyor(-1);
        }
      }
    };

    activeDragCleanupsRef.current.add(detachBudListeners);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerEnd);
    window.addEventListener('pointercancel', handlePointerEnd);
  };

  // Interactive Slide-to-Pull Right Arrow Handle (when all 9 buttons are out on the left lotus rail — DRAG right only, NOT click!)
  const handleSwipeArrowPointerDown = (e) => {
    if (isMobile || !useLeftRail || e.button !== 0 || reorderActiveRef.current) return;
    e.preventDefault();
    e.stopPropagation();

    let lastStepX = e.clientX;
    let hasPulledAny = false;
    const SWIPE_STEP_PX = 42;

    setIsDraggingSwipeArrow(true);
    setSwipeArrowDragX(0);
    document.body.classList.add('lotus-bud-pulling-active');

    const handlePointerMove = (moveEvent) => {
      if (moveEvent.pointerId !== e.pointerId) return;
      let stepDx = moveEvent.clientX - lastStepX;

      while (stepDx >= SWIPE_STEP_PX) {
        if (stepRailConveyor(-1)) {
          hasPulledAny = true;
          lastStepX += SWIPE_STEP_PX;
          stepDx = moveEvent.clientX - lastStepX;
        } else {
          break;
        }
      }

      while (stepDx <= -SWIPE_STEP_PX) {
        if (stepRailConveyor(1)) {
          lastStepX -= SWIPE_STEP_PX;
          stepDx = moveEvent.clientX - lastStepX;
        } else {
          break;
        }
      }

      if (!hasPulledAny) {
        const slideX = Math.max(0, Math.min(54, stepDx));
        setSwipeArrowDragX(slideX);
      }

      const normX = Math.tanh(stepDx / 44);
      setLotusLiveTension({
        stretchY: -normX * 12,
        rootShiftX: normX * 5.2,
        bloomTiltDeg: normX * 6.8,
        budSwayDeg: -normX * 11
      });
    };

    const detachSwipeListeners = () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
      activeDragCleanupsRef.current.delete(detachSwipeListeners);
    };

    const handlePointerEnd = (endEvent) => {
      if (endEvent.pointerId !== e.pointerId) return;
      setIsDraggingSwipeArrow(false);
      setSwipeArrowDragX(0);
      document.body.classList.remove('lotus-bud-pulling-active');
      setLotusLiveTension({ stretchY: 0, rootShiftX: 0, bloomTiltDeg: 0, budSwayDeg: 0 });
      detachSwipeListeners();
    };

    activeDragCleanupsRef.current.add(detachSwipeListeners);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerEnd);
    window.addEventListener('pointercancel', handlePointerEnd);
  };

  // Hit-test 2D pointer (clientX, clientY) against Home Drop Target (🌸 Lotus / 🏠 Home) AND all 9 ribbons:
  // Dropping onto 🌸 Lotus (PC) or 🏠 Home (Mobile/PC) promotes that module to Cloud-Synced Homepage!
  const evaluateReorderHit = useCallback((clientX, clientY = 0) => {
    const active = reorderActiveRef.current;
    if (!active) return;

    const overHome = Boolean(
      onSetHomeMode &&
        active.id !== homeModeRef.current &&
        isPointOverHomeDropTarget(clientX, clientY)
    );
    if (overHome !== Boolean(active.overHomeDrop)) {
      active.overHomeDrop = overHome;
      setIsHoveringHomeDrop(overHome);
      if (overHome && !isMobile) {
        playLotusReorderTick();
      }
    }
    if (overHome) return;

    const currentOrder = orderRef.current;
    const currentIdx = currentOrder.indexOf(active.id);
    if (currentIdx === -1) return;

    const scrollEl = isMobile ? mobileScrollRef.current : pcScrollRef.current;
    const scrollRect = scrollEl ? scrollEl.getBoundingClientRect() : null;
    const cardRect = barCardRef.current ? barCardRef.current.getBoundingClientRect() : null;
    const draggedWidth = active.width || 110;
    const railCount = useLeftRail ? railOffsetRef.current : 0;

    let targetIdx = currentIdx;

    // Zone 1: PC Left Hanging Lotus Rail (Vertical stack — uses exact static slot math for zero transition jitter!)
    const allOnRail = useLeftRail && railCount >= currentOrder.length;
    const inLeftRailZone =
      useLeftRail &&
      railCount > 0 &&
      cardRect &&
      (allOnRail || clientX < cardRect.left + 14 || clientY > cardRect.bottom + 14);

    if (inLeftRailZone) {
      // Visual top-to-bottom order on the Left Rail is indices: railCount-1 (top) ... 0 (bottom)
      const { firstRailBtnTop: railTopOffset, railPitchY: pitchY } = railGeomRef.current;
      const railStartCenterY = cardRect.top + 1 + railTopOffset + 19;
      const rawVisualIdx = Math.round((clientY - railStartCenterY) / pitchY);
      const clampedVisualIdx = Math.max(0, Math.min(railCount - 1, rawVisualIdx));
      targetIdx = railCount - 1 - clampedVisualIdx;
    } else {
      // Zone 2: Horizontal bar (Box 1 + Pinned Right on PC, or all 9 on Mobile)
      const startHorizontalIdx = useLeftRail ? railCount : 0;
      for (let idx = startHorizontalIdx; idx < currentOrder.length; idx += 1) {
        if (idx === currentIdx) continue;
        const candId = currentOrder[idx];
        const el = buttonElsRef.current[candId];
        if (!el) continue;

        const rect = el.getBoundingClientRect();
        if (rect.width <= 0) continue;

        if (scrollRect) {
          if (rect.right < scrollRect.left + 6 || rect.left > scrollRect.right - 6) {
            continue;
          }
        }

        if (idx > currentIdx) {
          const threshold = rect.right - Math.min(rect.width * 0.65, draggedWidth * 0.92);
          if (clientX >= threshold) {
            targetIdx = idx;
          }
        } else {
          const threshold = rect.left + Math.min(rect.width * 0.65, draggedWidth * 0.92);
          if (clientX <= threshold) {
            targetIdx = idx;
            break;
          }
        }
      }
    }

    if (targetIdx !== currentIdx) {
      const nextOrder = moveOrderItem(currentOrder, currentIdx, targetIdx);
      orderRef.current = nextOrder;
      active.moved = true;
      setButtonOrder(nextOrder);
      if (!isMobile) {
        playLotusReorderTick();
      }
    }
  }, [isMobile, useLeftRail, onSetHomeMode, isPointOverHomeDropTarget]);

  // Continuous smooth auto-scrolling when dragging near left/right edge of the scroll strip
  const startAutoScrollLoop = useCallback(() => {
    const tick = () => {
      const active = reorderActiveRef.current;
      if (!active) {
        autoScrollRafRef.current = null;
        return;
      }

      const scrollEl = isMobile ? mobileScrollRef.current : pcScrollRef.current;
      if (scrollEl && scrollEl.scrollWidth > scrollEl.clientWidth + 2) {
        const rect = scrollEl.getBoundingClientRect();
        const edgeZone = 54;
        const x = active.clientX;
        const y = active.clientY;
        const withinVerticalBand = y >= rect.top - 70 && y <= rect.bottom + 70;

        if (withinVerticalBand) {
          if (x < rect.left + edgeZone && x > rect.left - 36 && scrollEl.scrollLeft > 0) {
            const ratio = Math.min(1, (rect.left + edgeZone - x) / edgeZone);
            scrollEl.scrollLeft -= Math.max(3, Math.round(ratio * 11));
            evaluateReorderHit(x, y);
          } else if (
            x > rect.right - edgeZone &&
            x < rect.right + 18 &&
            scrollEl.scrollLeft < scrollEl.scrollWidth - scrollEl.clientWidth
          ) {
            const ratio = Math.min(1, (x - (rect.right - edgeZone)) / edgeZone);
            scrollEl.scrollLeft += Math.max(3, Math.round(ratio * 11));
            evaluateReorderHit(x, y);
          }
        }
      }

      autoScrollRafRef.current = requestAnimationFrame(tick);
    };

    if (autoScrollRafRef.current) cancelAnimationFrame(autoScrollRafRef.current);
    autoScrollRafRef.current = requestAnimationFrame(tick);
  }, [isMobile, evaluateReorderHit]);

  const handleButtonPointerDown = (e, id, placement = 'top') => {
    // Only primary mouse button or touch/pen
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const isRailPlacement = placement === 'rail';

    const btnEl = e.currentTarget;
    const startX = e.clientX;
    const startY = e.clientY;

    // Clear any leftover pending press
    if (pressPendingRef.current?.timer) {
      clearTimeout(pressPendingRef.current.timer);
    }

    const pending = {
      id,
      placement,
      btnEl,
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      startX,
      startY,
      currentX: startX,
      currentY: startY,
      cancelled: false,
      timer: null
    };
    pressPendingRef.current = pending;

    const cleanupGlobalListeners = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerEnd);
      window.removeEventListener('pointercancel', onPointerEnd);
      window.removeEventListener('touchmove', onTouchMoveGuard);
      window.removeEventListener('keydown', onKeyDown);
      activeDragCleanupsRef.current.delete(cleanupGlobalListeners);
    };

    const activateReorder = () => {
      if (pending.cancelled || reorderActiveRef.current) return;
      if (pending.timer) {
        clearTimeout(pending.timer);
        pending.timer = null;
      }

      // Cancel PC horizontal pan-drag if it was armed
      panStateRef.current.active = false;
      panStateRef.current.dragged = false;
      setIsPanningPc(false);

      // Measure button rect lazily ONLY when long-press reorder actually triggers (0ms forced layout on normal clicks!)
      const rect = pending.btnEl?.getBoundingClientRect ? pending.btnEl.getBoundingClientRect() : { left: pending.startX, top: pending.startY, width: 140, height: 38 };
      const offsetX = pending.startX - rect.left;
      const offsetY = pending.startY - rect.top;

      // Gentle tactile feedback on touch devices
      if (pending.pointerType !== 'mouse' && typeof navigator !== 'undefined' && navigator.vibrate) {
        try {
          navigator.vibrate(18);
        } catch {
          // ignore
        }
      }

      const initialLeft = pending.currentX - offsetX;
      const initialTop = pending.currentY - offsetY;

      reorderActiveRef.current = {
        id: pending.id,
        pointerId: pending.pointerId,
        offsetX,
        offsetY,
        clientX: pending.currentX,
        clientY: pending.currentY,
        width: rect.width,
        height: rect.height,
        initialOrder: [...orderRef.current],
        moved: false
      };

      document.body.classList.add('module-reordering-active');
      setDraggingButton({
        id: pending.id,
        width: rect.width,
        height: rect.height,
        initialLeft,
        initialTop
      });

      startAutoScrollLoop();
    };

    const finishReorder = (restoreInitial = false) => {
      if (pending.timer) {
        clearTimeout(pending.timer);
        pending.timer = null;
      }
      pending.cancelled = true;
      pressPendingRef.current = null;
      cleanupGlobalListeners();

      if (autoScrollRafRef.current) {
        cancelAnimationFrame(autoScrollRafRef.current);
        autoScrollRafRef.current = null;
      }

      const active = reorderActiveRef.current;
      if (active) {
        setIsHoveringHomeDrop(false);
        if (restoreInitial && active.initialOrder) {
          orderRef.current = active.initialOrder;
          setButtonOrder(active.initialOrder);
        } else if (active.overHomeDrop && onSetHomeMode && active.id !== homeModeRef.current) {
          // Dropped into 🌸 Lotus Bloom or 🏠 Home Button -> swap module into Cloud-Synced Homepage!
          const newHomeId = active.id;
          const prevHomeId = homeModeRef.current;
          const swappedOrder = swapModuleIntoHomeSlot(
            active.initialOrder || orderRef.current,
            newHomeId,
            prevHomeId
          );
          prevHomeModeRef.current = newHomeId;
          homeModeRef.current = newHomeId;
          orderRef.current = swappedOrder;
          setButtonOrder(swappedOrder);
          saveModuleBarOrder(swappedOrder, newHomeId);
          onSetHomeMode(newHomeId, swappedOrder);
          showSavedOrderToast(`✨ បានដាក់ «${getModuleLabelById(newHomeId)}» ជា Homepage (Sync Cloud) ហើយ!`);
          playLotusDropConfirm();
        } else {
          saveModuleBarOrder(orderRef.current, homeModeRef.current);
          if (active.moved) {
            if (onSetModuleBarOrder) {
              onSetModuleBarOrder(orderRef.current);
            }
            showSavedOrderToast();
            if (!isMobile) {
              playLotusDropConfirm();
            }
          }
        }
        reorderActiveRef.current = null;
        setDraggingButton(null);
        document.body.classList.remove('module-reordering-active');

        // Prevent trailing synthetic click from triggering navigation right after dropping
        suppressNextClickRef.current = true;
        setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 60);
      }
    };

    const onTouchMoveGuard = (touchEvent) => {
      if (reorderActiveRef.current && touchEvent.cancelable) {
        touchEvent.preventDefault();
      }
    };

    const onKeyDown = (keyEvent) => {
      if (keyEvent.key === 'Escape' && reorderActiveRef.current) {
        finishReorder(true);
      }
    };

    const onPointerMove = (moveEvent) => {
      if (moveEvent.pointerId !== pending.pointerId) return;

      pending.currentX = moveEvent.clientX;
      pending.currentY = moveEvent.clientY;

      // Before reorder activates:
      // - On Left Lotus Rail (vertical stack): dragging > 5px IMMEDIATELY lifts & reorders (zero wait!)
      // - Inside Box 1 (horizontal strip): moving > 8px cancels 240ms hold so horizontal pan/scroll works smoothly
      if (!reorderActiveRef.current) {
        const dx = moveEvent.clientX - pending.startX;
        const dy = moveEvent.clientY - pending.startY;
        const dist = Math.hypot(dx, dy);

        if (isRailPlacement) {
          if (dist > 5) {
            activateReorder();
            evaluateReorderHit(moveEvent.clientX, moveEvent.clientY);
          }
          return;
        }

        if (dist > MOVE_CANCEL_THRESHOLD_PX) {
          if (pending.timer) {
            clearTimeout(pending.timer);
            pending.timer = null;
          }
          pending.cancelled = true;
          pressPendingRef.current = null;
          cleanupGlobalListeners();
        }
        return;
      }

      // Active reorder mode: 60fps floating ghost pill + live 2D slot swapping
      const active = reorderActiveRef.current;
      active.clientX = moveEvent.clientX;
      active.clientY = moveEvent.clientY;

      if (ghostRef.current) {
        const gx = moveEvent.clientX - active.offsetX;
        const gy = moveEvent.clientY - active.offsetY;
        const gScale = active.overHomeDrop ? 0.92 : 1.06;
        ghostRef.current.style.transform = `translate3d(${gx}px, ${gy}px, 0) scale(${gScale})`;
      }

      evaluateReorderHit(moveEvent.clientX, moveEvent.clientY);
    };

    const onPointerEnd = (endEvent) => {
      if (endEvent.pointerId !== pending.pointerId) return;
      finishReorder(false);
    };

    activeDragCleanupsRef.current.add(cleanupGlobalListeners);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerEnd);
    window.addEventListener('pointercancel', onPointerEnd);
    window.addEventListener('touchmove', onTouchMoveGuard, { passive: false });
    window.addEventListener('keydown', onKeyDown);

    // Also enter Reorder Mode when held steadily for 240ms (works on both Box 1 and Left Rail)
    pending.timer = setTimeout(() => {
      activateReorder();
    }, HOLD_TO_REORDER_MS);
  };

  const handlePcArrowClick = (direction) => {
    const el = pcScrollRef.current;
    if (useLeftRail) {
      if (direction === 'left') {
        if (el && el.scrollLeft > 4) {
          el.scrollBy({ left: -220, behavior: 'smooth' });
          return;
        }
        stepRailConveyor(-1);
        return;
      }
      // direction === 'right'
      if (stepRailConveyor(1)) return;
    }
    if (el) {
      el.scrollBy({ left: direction === 'left' ? -240 : 240, behavior: 'smooth' });
    }
  };

  // Build unified Swallowtail Ribbon config for ALL 10 modules (main + 7 extra + award_ceremony + admin_report)
  const getButtonDescriptor = (id) => {
    if (id === 'main') {
      const isActive = appMode === 'main';
      return {
        id: 'main',
        label: 'ប្រចាំថ្ងៃ',
        isActive,
        isRibbon: true,
        gradient: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
        border: '#d97706',
        shadow: '0 2px 6px rgba(217, 119, 6, 0.28)',
        activeGradient: 'linear-gradient(135deg, #b45309 0%, #92400e 100%)',
        activeBorder: '#92400e',
        activeShadow: '0 2px 8px rgba(180, 83, 9, 0.34)',
        title: isActive
          ? 'ប្រចាំថ្ងៃ (កំពុងបើក • អូសចូលផ្កាឈូក ដើម្បីដាក់ជា Homepage វិញ)'
          : 'ចូលផ្ទាំងប្រចាំថ្ងៃ (សុំច្បាប់ • ទិញ ID កាត • ចំណូល-ចំណាយ) • ចុចសង្កត់អូសដូរទីតាំង ឬទម្លាក់ចូលផ្កាឈូកជា Homepage',
        renderIcon: () =>
          isActive ? (
            <LayoutGrid size={isMobile ? 13.5 : 14.5} strokeWidth={2.5} color="#ffffff" style={{ flexShrink: 0 }} />
          ) : (
            <Home size={isMobile ? 13.5 : 14.5} strokeWidth={2.5} color="#ffffff" style={{ flexShrink: 0 }} />
          ),
        onTrigger: () => {
          if (onSelectAppMode) onSelectAppMode('main');
        }
      };
    }

    if (id === 'award_ceremony') {
      if (!onToggleAwardMode) return null;
      const isActive = appMode === 'award_ceremony';
      return {
        id,
        label: 'ចែកបណ្ណសរសើរ',
        isActive,
        isRibbon: true,
        gradient: 'linear-gradient(135deg, #d97706 0%, #b45309 100%)',
        border: '#d97706',
        shadow: '0 2px 6px rgba(217, 119, 6, 0.28)',
        activeGradient: 'linear-gradient(135deg, #92400e 0%, #78350f 100%)',
        activeBorder: '#92400e',
        activeShadow: '0 2px 6px rgba(120, 53, 15, 0.32)',
        title: isActive
          ? 'ចែកបណ្ណសរសើរ (កំពុងបើក • ចុច [ប្រចាំថ្ងៃ] ដើម្បីត្រឡប់ទំព័រដើម ឬចុចសង្កត់អូសដូរទីតាំង)'
          : 'ចូលផ្ទាំងចែកបណ្ណសរសើរ • ចុចសង្កត់ដើម្បីអូសដូរទីតាំង',
        renderIcon: () =>
          isActive ? (
            <LayoutGrid size={isMobile ? 13.5 : 14.5} strokeWidth={2.5} color="#ffffff" style={{ flexShrink: 0 }} />
          ) : (
            <Award size={isMobile ? 13.5 : 14.5} strokeWidth={2.5} color="#ffffff" style={{ flexShrink: 0 }} />
          ),
        onTrigger: onToggleAwardMode
      };
    }

    if (id === 'admin_report') {
      if (!onToggleAppMode) return null;
      const isActive = appMode === 'admin_report';
      return {
        id,
        label: 'របាយការណ៍',
        isActive,
        isRibbon: true,
        gradient: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
        border: '#0284c7',
        shadow: '0 2px 6px rgba(2, 132, 199, 0.28)',
        activeGradient: 'linear-gradient(135deg, #0369a1 0%, #0c4a6e 100%)',
        activeBorder: '#075985',
        activeShadow: '0 2px 6px rgba(7, 89, 133, 0.32)',
        title: isActive
          ? 'របាយការណ៍ (កំពុងបើក • ចុច [ប្រចាំថ្ងៃ] ដើម្បីត្រឡប់ទំព័រដើម ឬចុចសង្កត់អូសដូរទីតាំង)'
          : 'ចូលផ្ទាំងរបាយការណ៍រដ្ឋបាល • ចុចសង្កត់ដើម្បីអូសដូរទីតាំង',
        renderIcon: () =>
          isActive ? (
            <LayoutGrid size={isMobile ? 13.5 : 14.5} strokeWidth={2.5} color="#ffffff" style={{ flexShrink: 0 }} />
          ) : (
            <FileText size={isMobile ? 13.5 : 14.5} strokeWidth={2.5} color="#ffffff" style={{ flexShrink: 0 }} />
          ),
        onTrigger: onToggleAppMode
      };
    }

    const mod = EXTRA_ADMIN_MODULES.find((item) => item.id === id);
    if (!mod) return null;
    const isActive = appMode === mod.id;
    return {
      id: mod.id,
      label: mod.label,
      isActive,
      isRibbon: true,
      gradient: mod.gradient,
      border: mod.border,
      shadow: mod.shadow,
      activeGradient: mod.activeGradient,
      activeBorder: mod.activeBorder,
      activeShadow: `0 0 0 2.5px rgba(15, 23, 42, 0.16), ${mod.shadow}`,
      title: isActive
        ? `${mod.label} (កំពុងបើក • ចុច [ប្រចាំថ្ងៃ] ដើម្បីត្រឡប់ទំព័រដើម ឬចុចសង្កត់អូសដូរទីតាំង)`
        : `${mod.label} — ${mod.description} • ចុចសង្កត់ដើម្បីអូសដូរទីតាំង`,
      renderIcon: () =>
        isActive ? (
          <LayoutGrid size={isMobile ? 13.5 : 14.5} strokeWidth={2.5} color="#ffffff" style={{ flexShrink: 0 }} />
        ) : (
          renderModuleIcon(mod.iconName, isMobile ? 13.5 : 14.5, '#ffffff')
        ),
      onTrigger: () => {
        if (onSelectAppMode) onSelectAppMode(mod.id);
      }
    };
  };

  const handleButtonClick = (e, id, desc) => {
    if (suppressNextClickRef.current || reorderActiveRef.current || (!isMobile && panStateRef.current.dragged)) {
      e.preventDefault();
      return;
    }
    if (isMobile && e?.currentTarget?.scrollIntoView) {
      e.currentTarget.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest'
      });
    }
    if (desc?.onTrigger) {
      desc.onTrigger();
    }
  };

  const renderBarButton = (id, placement = 'top', prevId = null) => {
    const desc = getButtonDescriptor(id);
    if (!desc) return null;

    const isBeingDragged = draggingButton?.id === id;
    const isRailItem = placement === 'rail';
    const isChainedRibbon = Boolean(!isRailItem && prevId);

    const isAnimatingIn =
      !isRailItem && lastFlowEvent && lastFlowEvent.dir === 'in' && lastFlowEvent.id === id;
    const isAnimatingOut =
      isRailItem && lastFlowEvent && lastFlowEvent.dir === 'out' && lastFlowEvent.id === id;

    const animClass = isAnimatingIn
      ? ' pc-rail-flow-in'
      : isAnimatingOut
        ? ' pc-rail-flow-out'
        : '';

    // Horizontal Swallowtail Ribbon Clip-Path (ALL 9 buttons share this unified pennant silhouette!):
    // - On Left Flagpole (rail): sleek uniform 38px bookmark ribbon with 12px swallowtail V-cut
    // - Inside horizontal box (PC & Mobile): interlocking chained ribbons
    const notchPx = isRailItem ? 12 : (isMobile ? 9 : 10);
    const ribbonClipPath = isChainedRibbon
      ? `polygon(${notchPx}px 0, 100% 0, calc(100% - ${notchPx}px) 50%, 100% 100%, ${notchPx}px 100%, 0 50%)`
      : `polygon(0 0, 100% 0, calc(100% - ${notchPx}px) 50%, 100% 100%, 0 100%)`;

    const buttonPadding = isRailItem
      ? '0 22px 0 10px'
      : isChainedRibbon
        ? (isMobile ? '0 18px 0 18px' : '0 20px 0 20px')
        : (isMobile ? '0 18px 0 11px' : '0 20px 0 13px');

    // Parallel diagonal seam overlap (-12.5px cancels 6px flex gap -> net -6.5px overlap into 10px notch = 3.5px uniform seam!)
    const chainMarginLeft = isChainedRibbon ? (isMobile ? -11.5 : -12.5) : 0;

    return (
      <button
        key={`${id}${isAnimatingIn || isAnimatingOut ? `-${lastFlowEvent.seq}` : ''}`}
        ref={(node) => {
          if (node) {
            buttonElsRef.current[id] = node;
          } else {
            delete buttonElsRef.current[id];
          }
        }}
        type="button"
        draggable={false}
        onDragStart={(e) => e.preventDefault()}
        onContextMenu={(e) => {
          if (isMobile) e.preventDefault();
        }}
        onPointerDown={(e) => handleButtonPointerDown(e, id, placement)}
        onClick={(e) => handleButtonClick(e, id, desc)}
        className={`module-pill-btn module-pill-colored module-ribbon-btn${isBeingDragged ? ' module-pill-placeholder' : ''}${isRailItem ? ' pc-hanging-rail-pill' : ''}${animClass}`}
        data-module-id={id}
        data-active={desc.isActive ? 'true' : 'false'}
        data-ribbon="true"
        title={desc.title}
        style={{
          position: 'relative',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: isRailItem ? 'flex-start' : 'center',
          gap: isMobile ? 5 : 6,
          width: isRailItem ? uniformRailWidth : undefined,
          height: isRailItem ? 38 : (isMobile ? 33 : 34),
          marginLeft: chainMarginLeft,
          padding: buttonPadding,
          borderRadius: isRailItem ? '0 2px 2px 0' : 2,
          clipPath: ribbonClipPath,
          WebkitClipPath: ribbonClipPath,
          border: 'none',
          background: isBeingDragged
            ? 'rgba(148, 163, 184, 0.24)'
            : (desc.isActive ? desc.activeGradient : desc.gradient),
          color: isBeingDragged ? 'transparent' : '#ffffff',
          fontSize: isRailItem ? 12.6 : (isMobile ? 12 : 12.6),
          fontWeight: isRailItem ? 700 : 800,
          fontFamily: 'inherit',
          letterSpacing: isRailItem ? '0.005em' : 'normal',
          textShadow: isRailItem && !isBeingDragged ? '0 1px 1px rgba(15, 23, 42, 0.18)' : 'none',
          cursor: draggingButton ? 'grabbing' : (isPanningPc ? 'grabbing' : 'pointer'),
          whiteSpace: 'nowrap',
          flexShrink: 0,
          userSelect: 'none',
          WebkitUserSelect: 'none',
          WebkitTouchCallout: 'none',
          boxShadow: isBeingDragged
            ? 'none'
            : isRailItem
              ? desc.isActive
                ? 'inset 0 1.8px 0 rgba(255, 241, 242, 0.78), inset 0 -2px 0 rgba(15, 23, 42, 0.36), inset 3px 0 0 rgba(255, 255, 255, 0.85), inset 14px 0 16px -7px rgba(15, 23, 42, 0.5)'
                : 'inset 0 1.5px 0 rgba(255, 255, 255, 0.42), inset 0 -2px 0 rgba(15, 23, 42, 0.28), inset 13px 0 14px -7px rgba(15, 23, 42, 0.46)'
              : desc.isActive
                ? 'inset 0 2px 0 rgba(255, 255, 255, 0.52), inset 0 -2px 0 rgba(15, 23, 42, 0.24)'
                : 'inset 0 1px 0 rgba(255, 255, 255, 0.22)',
          transition: isBeingDragged ? 'none' : 'transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.15s ease'
        }}
      >
        {/* Subtle 3D Satin Silk Directional Sheen across PC Hanging Rail Ribbons */}
        {isRailItem && !isBeingDragged && (
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(180deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.03) 44%, rgba(15,23,42,0.06) 54%, rgba(15,23,42,0.2) 100%)',
              pointerEvents: 'none'
            }}
          />
        )}
        <span
          style={{
            position: 'relative',
            display: 'inline-flex',
            alignItems: 'center',
            gap: isRailItem ? 9 : (isMobile ? 5 : 6),
            minWidth: 0,
            opacity: isBeingDragged ? 0 : 1,
            pointerEvents: 'none'
          }}
        >
          {isRailItem ? (
            <span
              style={{
                width: 26,
                height: 26,
                borderRadius: 8,
                background: 'linear-gradient(145deg, rgba(255, 255, 255, 0.26) 0%, rgba(255, 241, 242, 0.1) 100%)',
                border: '1px solid rgba(255, 255, 255, 0.36)',
                boxShadow: 'inset 0 1px 1px rgba(255, 255, 255, 0.4), 0 2px 4px rgba(15, 23, 42, 0.22)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              {desc.renderIcon()}
            </span>
          ) : (
            desc.renderIcon()
          )}
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {desc.label}
          </span>
        </span>
      </button>
    );
  };

  // Dynamic Home Page Button: [🏠 {homeLabel}] — supports Drag-to-Drop ANY module here to become Cloud-Synced Homepage!
  // When all 9 buttons are pulled onto the PC left lotus rail, expands smoothly full-width & centered across Box 1!
  const homeDesc = getButtonDescriptor(safeHomeMode);
  const homeLabel = homeDesc?.label || 'ប្រចាំថ្ងៃ';
  const isHomeActive = appMode === safeHomeMode;
  const isDragInvitingHome = Boolean(draggingButton && onSetHomeMode && draggingButton.id !== safeHomeMode);
  const renderHomeButton = (expanded = false) => (
    <button
      ref={homeBtnRef}
      type="button"
      className={`module-home-btn${expanded ? ' module-home-btn-expanded' : ''}`}
      data-home-active={isHomeActive ? 'true' : 'false'}
      data-expanded={expanded ? 'true' : 'false'}
      data-drop-hover={isHoveringHomeDrop ? 'true' : 'false'}
      onMouseDown={expanded ? handlePcPanStart : undefined}
      onClick={(e) => {
        if (expanded && panStateRef.current.dragged) {
          e.preventDefault();
          return;
        }
        if (onGoHome) onGoHome();
      }}
      title={
        expanded
          ? `ទំព័រដើម (${homeLabel}) • អូសមុខងារណាមួយទម្លាក់ចូលផ្កាឈូក ឬប៊ូតុងនេះ ដើម្បីប្ដូរ Homepage`
          : `ទំព័រដើម (${homeLabel}) • អូសមុខងារណាមួយទម្លាក់ទីនេះ ដើម្បីដាក់ជា Homepage`
      }
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: expanded ? 7 : (isMobile ? 4.5 : 6),
        width: expanded ? '100%' : undefined,
        maxWidth: !expanded && isMobile ? 132 : undefined,
        flex: expanded ? 1 : undefined,
        height: expanded ? 38 : (isMobile ? 33 : 34),
        padding: expanded ? '0 20px' : (isMobile ? '0 10px' : '0 14px'),
        borderRadius: 999,
        border: isHoveringHomeDrop
          ? '2px solid #f59e0b'
          : isDragInvitingHome
            ? '2px dashed #f59e0b'
            : isHomeActive
              ? `1.5px solid ${homeDesc?.activeBorder || '#b45309'}`
              : '1.5px solid #f59e0b',
        background: isHoveringHomeDrop
          ? 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)'
          : isHomeActive
            ? (homeDesc?.gradient || 'linear-gradient(135deg, #d97706 0%, #b45309 100%)')
            : '#fffbeb',
        color: isHoveringHomeDrop || isHomeActive ? '#ffffff' : '#b45309',
        fontSize: expanded ? 13.8 : (isMobile ? 11.6 : 13),
        fontWeight: 800,
        fontFamily: 'inherit',
        cursor: expanded && isPanningPc ? 'grabbing' : 'pointer',
        whiteSpace: 'nowrap',
        flexShrink: expanded ? 1 : 0,
        transform: isHoveringHomeDrop ? 'scale(1.06)' : undefined,
        boxShadow: isHoveringHomeDrop
          ? '0 0 0 4px rgba(245, 158, 11, 0.35), 0 4px 14px rgba(217, 119, 6, 0.45)'
          : isHomeActive
            ? (homeDesc?.shadow || '0 2px 8px rgba(180, 83, 9, 0.32)')
            : '0 1px 3px rgba(217, 119, 6, 0.14)',
        transition: 'transform 0.16s ease, background-color 0.16s ease, box-shadow 0.16s ease, opacity 0.16s ease'
      }}
    >
      {isHoveringHomeDrop ? (
        <Sparkles size={expanded ? 16 : (isMobile ? 13.5 : 15)} strokeWidth={2.5} style={{ flexShrink: 0 }} />
      ) : (
        <Home size={expanded ? 16 : (isMobile ? 13.5 : 15)} strokeWidth={2.5} style={{ flexShrink: 0 }} />
      )}
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {isHoveringHomeDrop ? 'ទម្លាក់ដាក់ Home' : homeLabel}
      </span>
    </button>
  );

  // When all 9 buttons are hanging on the PC left lotus rail (isAllPulledOut):
  // - Home mode (`safeHomeMode`) shows full-width [🏠 {homeLabel}]
  // - Any other active module replaces the full center box with that module's pill!
  const renderExpandedCenterButton = () => {
    const activeDesc = appMode !== safeHomeMode ? getButtonDescriptor(appMode) : null;
    if (!activeDesc) {
      return renderHomeButton(true);
    }
    return (
      <button
        key={`center-${activeDesc.id}`}
        type="button"
        className="module-home-btn-expanded module-active-center-pill"
        data-module-id={activeDesc.id}
        data-active="true"
        onMouseDown={handlePcPanStart}
        onClick={(e) => {
          if (panStateRef.current.dragged) {
            e.preventDefault();
            return;
          }
          if (activeDesc.onTrigger) activeDesc.onTrigger();
        }}
        title={`${activeDesc.label} (កំពុងបើក • ចុចផ្កាឈូកខាងឆ្វេង ដើម្បីត្រឡប់ទំព័រដើម ${homeLabel} • ឬអូសស្ដាំដើម្បីទាញប៊ូតុងចូលប្រអប់)`}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          width: '100%',
          flex: 1,
          minWidth: 0,
          height: 38,
          padding: '0 20px',
          borderRadius: 999,
          border: `1.5px solid ${activeDesc.activeBorder || activeDesc.border}`,
          background: activeDesc.gradient,
          color: '#ffffff',
          fontSize: 13.8,
          fontWeight: 800,
          fontFamily: 'inherit',
          cursor: isPanningPc ? 'grabbing' : 'pointer',
          whiteSpace: 'nowrap',
          boxShadow: activeDesc.activeShadow || activeDesc.shadow || '0 2px 8px rgba(15, 23, 42, 0.24)',
          textShadow: '0 1px 1px rgba(15, 23, 42, 0.18)',
          transition: 'transform 0.16s ease, background-color 0.16s ease, opacity 0.16s ease'
        }}
      >
        {activeDesc.renderIcon()}
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {activeDesc.label}
        </span>
      </button>
    );
  };

  // Split unified 9-ribbon list for PC:
  // - Slots 0..activeRailOffset-1 hang horizontally off the vertical flagpole in Image 3
  // - Slots activeRailOffset..8 interlock horizontally inside Box 1
  const pcLeftRailIdsTopDown = useLeftRail
    ? [...pcAllScrollIds.slice(0, activeRailOffset)].reverse()
    : [];

  // Exact symmetrical 3D Botanical Sacred Lotus geometry inside Image 3 (left empty gutter)
  const gutterW = pcLayoutMetrics.leftGutter;
  const lotusTopWidth = gutterW > 0 ? Math.min(104, Math.max(76, Math.round(gutterW * 0.28))) : 96;
  const lotusTopHeight = Math.round(lotusTopWidth * (304 / 340));
  const minPoleForLotus = Math.ceil(lotusTopWidth * 0.44) + 10;
  const uniformRailWidth =
    gutterW > 0 ? Math.min(208, Math.max(146, gutterW - minPoleForLotus - 22)) : 198;
  const railPoleX =
    gutterW > 0
      ? Math.max(minPoleForLotus, Math.round((gutterW - uniformRailWidth) / 2))
      : 86;
  const barMidY = Math.round((pcLayoutMetrics.cardHeight || 52) / 2);
  const lotusTopImgTop = -12; // blooms serenely directly beneath the top banner
  const firstRailBtnTop = Math.max((pcLayoutMetrics.cardHeight || 52) + 36, lotusTopImgTop + lotusTopHeight + 12);
  const railPitchY = 50; // 38px 3D beveled silk ribbon + 12px clean negative space
  useEffect(() => {
    railGeomRef.current = { firstRailBtnTop, railPitchY };
  }, [firstRailBtnTop, railPitchY]);
  // Keep the 3D lotus rail, draggable bottom bud, and root fibers always active on wide PC (even at 0 buttons so user can pull down!)
  const showHangingRail = useLeftRail;
  const stemStartTop = lotusTopImgTop + lotusTopHeight - 10; // joins sub-pixel into top bloom's real 3D green stem!
  const railLineBottomY =
    pcLeftRailIdsTopDown.length > 0
      ? firstRailBtnTop + (pcLeftRailIdsTopDown.length - 1) * railPitchY + 38 + 16
      : Math.max(barMidY + 54, stemStartTop + 50);
  const lotusTopStemLeft = Math.round(railPoleX - lotusTopWidth * 0.4324);
  const budBottomWidth = 32;
  const budBottomHeight = Math.round(budBottomWidth * (220 / 108)); // 65px graceful pendant bud
  const budBottomLeft = Math.round(railPoleX - budBottomWidth * 0.4954);
  const bridgeOriginY = Math.max(barMidY + 26, stemStartTop + 8);
  const isLotusLiveDragging = isPullingBud || isPanningPc || isDraggingSwipeArrow;
  const effectiveRailBottomY = Math.max(stemStartTop + 20, railLineBottomY + lotusLiveTension.stretchY);
  const vineBowY = lotusLiveTension.stretchY * 0.22;
  const lotusPulseDir = lastFlowEvent?.dir || 'none';
  const lotusPulseParity = lastFlowEvent ? String(lastFlowEvent.seq % 2) : '0';
  // Exact dimensions for the slender 3D lotus root fiber wrap embracing Box 1 (2.2px main fiber + 0.85px wispy rootlets)
  const cardW = pcLayoutMetrics.cardWidth || 1160;
  const cardH = pcLayoutMetrics.cardHeight || 52;
  const rootForkOffsetX = 18; // fork begins 18px left of Box 1's left border
  const bridgeEndY = barMidY;
  const bridgeEndX = Math.max(railPoleX + 18, gutterW - rootForkOffsetX + 2);

  // Memoize organic SVG fiber paths so normal button clicks never rebuild 28+ bezier strings
  const fiberPaths = useMemo(() => {
    if (!showHangingRail) return null;
    const w = cardW;
    const h = cardH;
    const midY = h / 2;
    const fx = -rootForkOffsetX;
    const segs = 6;
    const xStart = 14;
    const xEnd = Math.max(xStart + 60, w - 14);
    const step = (xEnd - xStart) / segs;

    let topMain = `M ${fx} ${midY} C ${fx + 10} ${midY - 2}, -2 ${midY - 12}, 0 11 Q 0 0 14 0`;
    let botMain = `M ${fx} ${midY} C ${fx + 10} ${midY + 2}, -2 ${midY + 12}, 0 ${h - 11} Q 0 ${h} 14 ${h}`;
    let topTwin = `M ${fx + 6} ${midY - 1} C ${fx + 14} ${midY - 5}, 1 ${midY - 15}, 2 10 Q 2 1.5 14 1.2`;
    let botTwin = `M ${fx + 6} ${midY + 1} C ${fx + 14} ${midY + 5}, 1 ${midY + 15}, 2 ${h - 10} Q 2 ${h - 1.5} 14 ${h - 1.2}`;

    const rootlets = [];

    for (let i = 0; i < segs; i += 1) {
      const x0 = xStart + i * step;
      const x1 = xStart + (i + 1) * step;
      const xm = (x0 + x1) / 2;
      const waveTop = i % 2 === 0 ? -1.4 : 1.1;
      const waveBot = i % 2 === 0 ? 1.3 : -1.1;
      const twinTop = i % 2 === 0 ? 1.6 : -1.7;
      const twinBot = i % 2 === 0 ? -1.6 : 1.7;

      topMain += ` Q ${xm.toFixed(1)} ${waveTop.toFixed(1)} ${x1.toFixed(1)} 0`;
      botMain += ` Q ${xm.toFixed(1)} ${(h + waveBot).toFixed(1)} ${x1.toFixed(1)} ${h}`;
      topTwin += ` Q ${xm.toFixed(1)} ${twinTop.toFixed(1)} ${x1.toFixed(1)} ${(i % 2 === 0 ? -0.6 : 0.7).toFixed(1)}`;
      botTwin += ` Q ${xm.toFixed(1)} ${(h + twinBot).toFixed(1)} ${x1.toFixed(1)} ${(h + (i % 2 === 0 ? 0.6 : -0.7)).toFixed(1)}`;

      const rxTop = x0 + step * (i % 2 === 0 ? 0.36 : 0.64);
      const dirTop = i % 2 === 0 ? 1 : -1;
      rootlets.push(
        `M ${rxTop.toFixed(1)} 0 C ${(rxTop + dirTop * 5).toFixed(1)} -4.5, ${(rxTop + dirTop * 11).toFixed(1)} -7.5, ${(rxTop + dirTop * 16).toFixed(1)} -5.2`,
        `M ${(rxTop + dirTop * 2).toFixed(1)} 0.5 C ${(rxTop + dirTop * 6).toFixed(1)} 3.2, ${(rxTop + dirTop * 10).toFixed(1)} 4.6, ${(rxTop + dirTop * 13).toFixed(1)} 3.4`
      );

      const rxBot = x0 + step * (i % 2 === 0 ? 0.62 : 0.34);
      const dirBot = i % 2 === 0 ? -1 : 1;
      rootlets.push(
        `M ${rxBot.toFixed(1)} ${h} C ${(rxBot + dirBot * 5).toFixed(1)} ${(h + 4.8).toFixed(1)}, ${(rxBot + dirBot * 12).toFixed(1)} ${(h + 7.6).toFixed(1)}, ${(rxBot + dirBot * 17).toFixed(1)} ${(h + 5).toFixed(1)}`,
        `M ${(rxBot + dirBot * 2).toFixed(1)} ${(h - 0.5).toFixed(1)} C ${(rxBot + dirBot * 6).toFixed(1)} ${(h - 3.2).toFixed(1)}, ${(rxBot + dirBot * 10).toFixed(1)} ${(h - 4.4).toFixed(1)}, ${(rxBot + dirBot * 13).toFixed(1)} ${(h - 3.2).toFixed(1)}`
      );
    }

    topMain += ` Q ${w} 0 ${w} 12 C ${w} ${(midY - 6).toFixed(1)}, ${(w - 1).toFixed(1)} ${(midY - 3).toFixed(1)}, ${(w - 5.5).toFixed(1)} ${(midY - 6.5).toFixed(1)}`;
    botMain += ` Q ${w} ${h} ${w} ${(h - 12).toFixed(1)} C ${w} ${(midY + 6).toFixed(1)}, ${(w - 1).toFixed(1)} ${(midY + 3).toFixed(1)}, ${(w - 5.5).toFixed(1)} ${(midY + 6.5).toFixed(1)}`;
    topTwin += ` Q ${w - 1.5} 1.2 ${w - 1} 12`;
    botTwin += ` Q ${w - 1.5} ${h - 1.2} ${w - 1} ${(h - 12).toFixed(1)}`;

    rootlets.push(
      `M -4 8 C -9 2, -6 -5, 1 -6.5`,
      `M -4 ${(h - 8).toFixed(1)} C -9 ${(h - 2).toFixed(1)}, -6 ${(h + 5).toFixed(1)}, 1 ${(h + 6.5).toFixed(1)}`,
      `M ${(w - 3).toFixed(1)} 4 C ${(w + 4).toFixed(1)} 0, ${(w + 7).toFixed(1)} 6, ${(w + 4.5).toFixed(1)} 11`,
      `M ${(w - 3).toFixed(1)} ${(h - 4).toFixed(1)} C ${(w + 4).toFixed(1)} ${h}, ${(w + 7).toFixed(1)} ${(h - 6).toFixed(1)}, ${(w + 4.5).toFixed(1)} ${(h - 11).toFixed(1)}`
    );

    return { topMain, botMain, topTwin, botTwin, rootlets };
  }, [showHangingRail, cardW, cardH]);

  const draggingDesc = draggingButton ? getButtonDescriptor(draggingButton.id) : null;
  const portalHost =
    (draggingButton || reorderToastVisible) && typeof document !== 'undefined'
      ? document.querySelector('.monastic-app') || document.body
      : null;

  return (
    <>
      <div
        ref={barCardRef}
        className="no-print module-action-bar"
        style={{
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: isMobile ? 8 : 10,
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: 12,
          padding: isMobile ? '8px 10px' : '8px 12px',
          marginBottom: 16,
          boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
        }}
      >
        {/* PC-ONLY LEFT HANGING VERTICAL RAIL (Centered dead-center in empty left margin — Image 3)
            Shows 2-3 overflow buttons vertically on a sleek hanging line; dragging/scrolling Box 1 Left->Right glides them back UP into Box 1! */}
        {showHangingRail && (
          <div
            ref={leftRailRef}
            className="no-print pc-left-hanging-rail"
            style={{
              position: 'absolute',
              top: 0,
              left: -(gutterW + 1),
              width: gutterW,
              height: Math.max(railLineBottomY, effectiveRailBottomY) + budBottomHeight + 28,
              pointerEvents: 'none',
              zIndex: 18
            }}
          >
            {/* PHOTOREALISTIC 3D BOTANICAL SACRED LOTUS RAIL ASSEMBLY (PC Only /pc):
                - Top: Real 3D soft pink-ivory blooming sacred lotus + wavy green leaf (sways organically with drag)
                - Organic Curved 3D Green Lotus Vine with botanical shimmer bridging to Box 1 root fibers
                - Vertical 3D Natural Green Lotus Stem stretching elastically down to all 9 buttons
                - Bottom: Interactive draggable 3D pink lotus bud pull-cord handle (pulls 0..9 buttons!) */}

            {/* 1. Continuous 3D Natural Green Vertical Lotus Stem (ដើមឈូកបៃតង 3D — យឺតយារតាមការទាញ) */}
            <div
              aria-hidden="true"
              className="lotus-3d-stem-shaft"
              style={{
                position: 'absolute',
                top: stemStartTop,
                left: railPoleX - 2.2,
                width: 4.4,
                height: Math.max(20, effectiveRailBottomY - stemStartTop + 14),
                borderRadius: 3,
                background:
                  'linear-gradient(90deg, #35521d 0%, #5e8431 28%, #98be58 50%, #648a35 76%, #314b1a 100%)',
                WebkitMaskImage: 'linear-gradient(to bottom, #000 calc(100% - 12px), transparent 100%)',
                maskImage: 'linear-gradient(to bottom, #000 calc(100% - 12px), transparent 100%)',
                boxShadow: '2px 2px 6px rgba(15, 23, 42, 0.2)',
                transition: isLotusLiveDragging ? 'none' : 'height 0.36s cubic-bezier(0.22, 1.35, 0.36, 1)',
                pointerEvents: 'none',
                zIndex: 1
              }}
            />

            {/* 2. Organic Curved 3D Green Lotus Vine arching smoothly from vertical stem into Box 1 (Interactive Drag Handle!) */}
            <svg
              aria-hidden="true"
              className="lotus-bridge-vine-svg"
              data-hovered={isHoveringLotusRoots ? 'true' : 'false'}
              data-dragging={isLotusLiveDragging ? 'true' : 'false'}
              width={gutterW}
              height={bridgeOriginY + 28}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                overflow: 'visible',
                pointerEvents: 'none',
                zIndex: 3
              }}
            >
              <defs>
                <linearGradient
                  id="lotus-vine-3d-grad"
                  gradientUnits="userSpaceOnUse"
                  x1={railPoleX}
                  y1={bridgeOriginY}
                  x2={bridgeEndX}
                  y2={barMidY}
                >
                  <stop offset="0%" stopColor="#4b6f26" />
                  <stop offset="45%" stopColor="#7da542" />
                  <stop offset="100%" stopColor="#5e8431" />
                </linearGradient>
              </defs>
              {/* Subtle soft cast shadow beneath vine */}
              <path
                d={`M ${railPoleX} ${bridgeOriginY + 3.5} C ${railPoleX + 4} ${(bridgeEndY + 3.5 + vineBowY).toFixed(1)}, ${railPoleX + 28} ${(bridgeEndY + 1.8 + vineBowY * 0.7).toFixed(1)}, ${bridgeEndX} ${bridgeEndY + 1.8}`}
                fill="none"
                stroke="rgba(15, 23, 42, 0.13)"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              {/* Living 3D slender green lotus vine joining seamlessly into root fiber fork */}
              <path
                d={`M ${railPoleX} ${bridgeOriginY + 2} C ${railPoleX + 4} ${(bridgeEndY + 2 + vineBowY).toFixed(1)}, ${railPoleX + 28} ${(bridgeEndY + vineBowY * 0.7).toFixed(1)}, ${bridgeEndX} ${bridgeEndY}`}
                fill="none"
                stroke="url(#lotus-vine-3d-grad)"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
              {/* Delicate sunlight specular highlight along top edge of vine */}
              <path
                d={`M ${railPoleX + 2} ${bridgeOriginY + 0.5} C ${railPoleX + 6} ${(bridgeEndY + 0.2 + vineBowY).toFixed(1)}, ${railPoleX + 28} ${(bridgeEndY - 0.8 + vineBowY * 0.7).toFixed(1)}, ${bridgeEndX - 1} ${bridgeEndY - 0.8}`}
                fill="none"
                stroke="rgba(217, 249, 157, 0.55)"
                strokeWidth="0.8"
                strokeLinecap="round"
              />
              {/* Traveling sunlit-lime botanical pulse flowing across vine when buttons move Left <-> Right */}
              <path
                d={`M ${railPoleX} ${bridgeOriginY + 2} C ${railPoleX + 4} ${(bridgeEndY + 2 + vineBowY).toFixed(1)}, ${railPoleX + 28} ${(bridgeEndY + vineBowY * 0.7).toFixed(1)}, ${bridgeEndX} ${bridgeEndY}`}
                pathLength="100"
                fill="none"
                stroke="#ecfccb"
                strokeWidth="2.4"
                strokeLinecap="round"
                className="lotus-vine-energy-pulse"
                data-pulse-dir={lotusPulseDir}
                data-pulse-parity={lotusPulseParity}
              />
              {/* Interactive grab hit-stroke along curved green lotus vine (shows hand grab cursor & drags Left <-> Right!) */}
              <path
                d={`M ${railPoleX} ${bridgeOriginY + 2} C ${railPoleX + 4} ${(bridgeEndY + 2 + vineBowY).toFixed(1)}, ${railPoleX + 28} ${(bridgeEndY + vineBowY * 0.7).toFixed(1)}, ${bridgeEndX} ${bridgeEndY}`}
                fill="none"
                stroke="transparent"
                strokeWidth="16"
                strokeLinecap="round"
                onMouseEnter={() => setIsHoveringLotusRoots(true)}
                onMouseLeave={() => setIsHoveringLotusRoots(false)}
                onMouseDown={(e) => handlePcPanStart(e, { immediateGrab: true })}
                style={{
                  pointerEvents: 'stroke',
                  cursor: isPanningPc ? 'grabbing' : 'grab'
                }}
              >
                <title>ចាប់អូសឆ្វេង-ស្ដាំលើទងឈូក ដើម្បីទាញប៊ូតុងចេញ-ចូលប្រអប់</title>
              </path>
            </svg>

            {/* 4. Real 3D Blooming Sacred Pink-Ivory Lotus & Lush Green Leaf at Top (ផ្កាឈូករីក 3D — ទំព័រដើម & Drop Target ប្ដូរ Homepage!) */}
            <button
              ref={lotusHomeBtnRef}
              type="button"
              className="lotus-bloom-home-btn"
              data-home-active={isHomeActive ? 'true' : 'false'}
              data-drop-hover={isHoveringHomeDrop ? 'true' : 'false'}
              onClick={() => {
                if (onGoHome) onGoHome();
              }}
              aria-label={`ទំព័រដើម (${homeLabel})`}
              title={
                isHomeActive
                  ? `ទំព័រដើម (${homeLabel}) • អូសមុខងារណាមួយទម្លាក់ចូលផ្កាឈូក ដើម្បីប្ដូរ Homepage`
                  : `ចុចផ្កាឈូក ដើម្បីត្រឡប់ទំព័រដើម (${homeLabel}) • ឬអូសមុខងារណាមួយទម្លាក់ទីនេះជា Homepage`
              }
              style={{
                position: 'absolute',
                top: lotusTopImgTop,
                left: lotusTopStemLeft,
                width: lotusTopWidth,
                height: lotusTopHeight,
                padding: 0,
                border: 'none',
                background: 'transparent',
                outline: 'none',
                cursor: 'pointer',
                transformOrigin: '43.24% 90%',
                transform: `translate3d(0, ${(lotusLiveTension.stretchY * 0.14).toFixed(2)}px, 0) rotate(${lotusLiveTension.bloomTiltDeg.toFixed(2)}deg) scale(${isHoveringHomeDrop ? 1.24 : isDragInvitingHome ? 1.07 : 1})`,
                filter: isHoveringHomeDrop
                  ? 'drop-shadow(0 0 18px rgba(245, 158, 11, 0.95)) drop-shadow(0 0 6px rgba(254, 240, 138, 0.9))'
                  : isDragInvitingHome
                    ? 'drop-shadow(0 0 10px rgba(245, 158, 11, 0.55))'
                    : undefined,
                transition: isLotusLiveDragging
                  ? 'transform 0.06s linear'
                  : 'transform 0.28s cubic-bezier(0.22, 1.45, 0.36, 1), filter 0.2s ease',
                pointerEvents: 'auto',
                zIndex: isHoveringHomeDrop ? 20 : 6,
                willChange: 'transform'
              }}
            >
              <div
                className="lotus-bloom-impulse-wrap"
                data-pulse-dir={lotusPulseDir}
                data-pulse-parity={lotusPulseParity}
                style={{
                  width: '100%',
                  height: '100%',
                  transformOrigin: '43.24% 90%',
                  pointerEvents: 'none'
                }}
              >
                <img
                  src="/assets/lotus-3d/lotus-bloom-top-3d.png"
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="khmer-3d-ornament lotus-bloom-img"
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    display: 'block',
                    pointerEvents: 'none'
                  }}
                />
              </div>
              {isDragInvitingHome && (
                <span
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: 'calc(100% - 4px)',
                    transform: 'translateX(-50%)',
                    padding: '3px 9px',
                    borderRadius: 999,
                    background: isHoveringHomeDrop ? '#d97706' : 'rgba(15, 23, 42, 0.86)',
                    color: '#ffffff',
                    fontSize: 10.6,
                    fontWeight: 800,
                    fontFamily: 'inherit',
                    whiteSpace: 'nowrap',
                    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.32)',
                    border: isHoveringHomeDrop ? '1.5px solid #fef08a' : '1px solid rgba(255,255,255,0.2)',
                    pointerEvents: 'none',
                    zIndex: 25
                  }}
                >
                  {isHoveringHomeDrop ? '✨ ទម្លាក់ជា Homepage!' : '🌸 ដាក់ជា Homepage'}
                </span>
              )}
            </button>

            {/* 5. Botanical 3D Green Stem-Node Clasps + Uniform 3D Beveled Silk Ribbons */}
            {pcLeftRailIdsTopDown.map((id, visualIdx) => {
              const rowTop = firstRailBtnTop + visualIdx * railPitchY;
              const isThisActive = appMode === id;
              return (
                <React.Fragment key={id}>
                  {/* Organic 3D Botanical Green Stem-Sheath Node wrapping the lotus stem */}
                  <div
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      top: rowTop + 2,
                      left: railPoleX - 4,
                      width: 8,
                      height: 34,
                      borderRadius: 999,
                      background: isThisActive
                        ? 'linear-gradient(90deg, #2b4a17 0%, #7aa53e 32%, #bef264 52%, #658e33 78%, #2b4a17 100%)'
                        : 'linear-gradient(90deg, #2d4918 0%, #5f8631 30%, #9dc45c 50%, #5c822f 78%, #2a4416 100%)',
                      boxShadow:
                        'inset 0 2px 1px rgba(236, 252, 203, 0.55), inset 0 -2px 1px rgba(20, 40, 12, 0.65), 1.5px 3px 5px rgba(15, 23, 42, 0.22)',
                      pointerEvents: 'none',
                      zIndex: 3,
                      transition: 'top 0.26s cubic-bezier(0.22, 1, 0.36, 1)'
                    }}
                  />
                  {/* Uniform 3D Beveled Silk Ribbon Flag */}
                  <div
                    style={{
                      position: 'absolute',
                      top: rowTop,
                      left: railPoleX + 3.5,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'flex-start',
                      pointerEvents: 'auto',
                      zIndex: 2,
                      transition: 'top 0.26s cubic-bezier(0.22, 1, 0.36, 1)'
                    }}
                  >
                    {renderBarButton(id, 'rail', null)}
                  </div>
                </React.Fragment>
              );
            })}

            {/* 6. Interactive Draggable 3D Hanging Pink-Ivory Lotus Bud (រូបទី ១ — ដងទាញចុះក្រោម/រុញឡើងលើ រហូតអស់ទាំង ៩ ប៊ូតុង!) */}
            <div
              role="slider"
              tabIndex={0}
              aria-label="ទាញផ្កាឈូកក្រពុំចុះក្រោម ឬរុញឡើងលើ ដើម្បីទាញប៊ូតុងចេញ-ចូលប្រអប់"
              aria-valuemin={0}
              aria-valuemax={maxRailOffset}
              aria-valuenow={activeRailOffset}
              onPointerDown={handleLotusBudPointerDown}
              onKeyDown={(keyEvent) => {
                if (keyEvent.key === 'ArrowDown' || keyEvent.key === 'ArrowLeft') {
                  keyEvent.preventDefault();
                  stepRailConveyor(1);
                } else if (keyEvent.key === 'ArrowUp' || keyEvent.key === 'ArrowRight') {
                  keyEvent.preventDefault();
                  stepRailConveyor(-1);
                }
              }}
              className="lotus-bud-drag-handle"
              data-pulling={isPullingBud ? 'true' : 'false'}
              title={`ទាញផ្កាឈូកចុះក្រោម = ទាញប៊ូតុងចេញពីប្រអប់ (${fmtNum(activeRailOffset)}/${fmtNum(maxRailOffset)}) • រុញឡើងលើ = ទាញចូលប្រអប់វិញ`}
              style={{
                position: 'absolute',
                top: effectiveRailBottomY - 2,
                left: budBottomLeft - 8,
                width: budBottomWidth + 16,
                height: budBottomHeight + 8,
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'center',
                cursor: isPullingBud ? 'grabbing' : 'grab',
                pointerEvents: 'auto',
                touchAction: 'none',
                userSelect: 'none',
                WebkitUserSelect: 'none',
                outline: 'none',
                transformOrigin: '50% 4px',
                transform: `rotate(${lotusLiveTension.budSwayDeg.toFixed(2)}deg) scale(${isPullingBud ? 1.06 : 1})`,
                transition: isLotusLiveDragging
                  ? 'transform 0.06s linear'
                  : 'top 0.36s cubic-bezier(0.22, 1.35, 0.36, 1), transform 0.52s cubic-bezier(0.22, 1.48, 0.36, 1)',
                zIndex: 5,
                willChange: 'transform, top'
              }}
            >
              <div
                className="lotus-bud-impulse-wrap"
                data-pulse-dir={lotusPulseDir}
                data-pulse-parity={lotusPulseParity}
                style={{
                  width: budBottomWidth,
                  height: budBottomHeight,
                  transformOrigin: '49.54% 4px',
                  pointerEvents: 'none'
                }}
              >
                <img
                  src="/assets/lotus-3d/lotus-bud-bottom-3d.png"
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="khmer-3d-ornament lotus-bud-img"
                  style={{
                    width: budBottomWidth,
                    height: budBottomHeight,
                    objectFit: 'contain',
                    display: 'block',
                    pointerEvents: 'none'
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* PC-ONLY SLENDER 3D LOTUS ROOT FIBER EMBRACE (~2.2px main fiber + 0.85px wispy rootlets + interactive grab & glow!) */}
        {showHangingRail && fiberPaths && (
          <svg
            aria-hidden="true"
            className="no-print lotus-fiber-embrace-svg"
            data-hovered={isHoveringLotusRoots ? 'true' : 'false'}
            data-dragging={isLotusLiveDragging ? 'true' : 'false'}
            width={cardW}
            height={cardH}
            style={{
              position: 'absolute',
              top: -1,
              left: -1,
              overflow: 'visible',
              pointerEvents: 'none',
              transformOrigin: '0% 50%',
              transform: `translate3d(${lotusLiveTension.rootShiftX.toFixed(2)}px, 0, 0) scaleX(${(1 + Math.abs(lotusLiveTension.rootShiftX) * 0.0007).toFixed(4)})`,
              transition: isLotusLiveDragging
                ? 'transform 0.06s linear, filter 0.16s ease'
                : 'transform 0.44s cubic-bezier(0.22, 1.4, 0.36, 1), filter 0.2s ease',
              zIndex: 19,
              willChange: 'transform'
            }}
          >
            <defs>
              {/* Natural botanical transition: olive-green fork -> warm ivory-tan slender lotus root fibers */}
              <linearGradient
                id="lotus-fiber-main-grad"
                gradientUnits="userSpaceOnUse"
                x1={-rootForkOffsetX}
                y1={0}
                x2={cardW}
                y2={0}
              >
                <stop offset="0%" stopColor="#5d8432" />
                <stop offset="2.5%" stopColor="#8da558" />
                <stop offset="6%" stopColor="#cbb88e" />
                <stop offset="35%" stopColor="#dacaa3" />
                <stop offset="70%" stopColor="#c4b084" />
                <stop offset="100%" stopColor="#d6c49b" />
              </linearGradient>

              <linearGradient
                id="lotus-fiber-twin-grad"
                gradientUnits="userSpaceOnUse"
                x1={-rootForkOffsetX}
                y1={0}
                x2={cardW}
                y2={0}
              >
                <stop offset="0%" stopColor="#729642" stopOpacity="0.85" />
                <stop offset="7%" stopColor="#b8a176" stopOpacity="0.82" />
                <stop offset="55%" stopColor="#cfbda0" stopOpacity="0.86" />
                <stop offset="100%" stopColor="#b9a379" stopOpacity="0.72" />
              </linearGradient>

              <linearGradient
                id="lotus-fiber-pulse-grad"
                gradientUnits="userSpaceOnUse"
                x1={-rootForkOffsetX}
                y1={0}
                x2={cardW}
                y2={0}
              >
                <stop offset="0%" stopColor="#bef264" />
                <stop offset="30%" stopColor="#fef9c3" />
                <stop offset="70%" stopColor="#fde68a" />
                <stop offset="100%" stopColor="#fefce8" />
              </linearGradient>
            </defs>

            <g
              className="lotus-fiber-impulse-group"
              data-pulse-dir={lotusPulseDir}
              data-pulse-parity={lotusPulseParity}
            >
              {/* Layer 1: Subtle soft 3D contact shadow under fibers */}
              <g transform="translate(0.8, 1.8)" opacity="0.22">
                <path d={fiberPaths.topMain} fill="none" stroke="#1e293b" strokeWidth="2.5" strokeLinecap="round" />
                <path d={fiberPaths.botMain} fill="none" stroke="#1e293b" strokeWidth="2.5" strokeLinecap="round" />
              </g>

              {/* Layer 2: Delicate wispy curling rootlets (0.85px fine botanical threads with organic micro-flutter) */}
              <g
                className="lotus-rootlets-sway"
                data-pulse-dir={lotusPulseDir}
                data-pulse-parity={lotusPulseParity}
                opacity="0.82"
              >
                {fiberPaths.rootlets.map((d, idx) => (
                  <path
                    key={`rootlet-${idx}`}
                    d={d}
                    fill="none"
                    stroke="#c2ae85"
                    strokeWidth="0.9"
                    strokeLinecap="round"
                  />
                ))}
              </g>

              {/* Layer 3: Secondary braided delicate root thread (1.1px) */}
              <path
                d={fiberPaths.topTwin}
                fill="none"
                stroke="url(#lotus-fiber-twin-grad)"
                strokeWidth="1.15"
                strokeLinecap="round"
              />
              <path
                d={fiberPaths.botTwin}
                fill="none"
                stroke="url(#lotus-fiber-twin-grad)"
                strokeWidth="1.15"
                strokeLinecap="round"
              />

              {/* Layer 4: Primary slender 3D lotus root fiber (2.2px — clearly visible yet airy & refined!) */}
              <path
                d={fiberPaths.topMain}
                fill="none"
                stroke="url(#lotus-fiber-main-grad)"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={fiberPaths.botMain}
                fill="none"
                stroke="url(#lotus-fiber-main-grad)"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Layer 5: Crisp 3D cylindrical top specular gleam (0.65px ivory light) */}
              <g transform="translate(0, -0.55)" opacity="0.68">
                <path d={fiberPaths.topMain} fill="none" stroke="#fffdf5" strokeWidth="0.65" strokeLinecap="round" />
                <path d={fiberPaths.botMain} fill="none" stroke="#fffdf5" strokeWidth="0.65" strokeLinecap="round" />
              </g>

              {/* Layer 6: Traveling sunlit botanical shimmer sweeping along top & bottom root fibers on drag Left <-> Right */}
              <g
                className="lotus-root-energy-group"
                data-pulse-dir={lotusPulseDir}
                data-pulse-parity={lotusPulseParity}
              >
                <path
                  d={fiberPaths.topMain}
                  pathLength="100"
                  fill="none"
                  stroke="url(#lotus-fiber-pulse-grad)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  className="lotus-root-energy-path"
                />
                <path
                  d={fiberPaths.botMain}
                  pathLength="100"
                  fill="none"
                  stroke="url(#lotus-fiber-pulse-grad)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  className="lotus-root-energy-path"
                />
              </g>
            </g>

            {/* Layer 7: Interactive stroke-only grab zone directly on lotus roots (zero obstruction to inner buttons!) */}
            <g
              onMouseEnter={() => setIsHoveringLotusRoots(true)}
              onMouseLeave={() => setIsHoveringLotusRoots(false)}
              onMouseDown={(e) => handlePcPanStart(e, { immediateGrab: true })}
              style={{
                pointerEvents: 'stroke',
                cursor: isPanningPc ? 'grabbing' : 'grab'
              }}
            >
              <path
                d={fiberPaths.topMain}
                fill="none"
                stroke="transparent"
                strokeWidth="14"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ pointerEvents: 'stroke' }}
              >
                <title>ចាប់អូសឆ្វេង-ស្ដាំលើសរសៃឫសឈូក ដើម្បីទាញប៊ូតុងចេញ-ចូលប្រអប់</title>
              </path>
              <path
                d={fiberPaths.botMain}
                fill="none"
                stroke="transparent"
                strokeWidth="14"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ pointerEvents: 'stroke' }}
              >
                <title>ចាប់អូសឆ្វេង-ស្ដាំលើសរសៃឫសឈូក ដើម្បីទាញប៊ូតុងចេញ-ចូលប្រអប់</title>
              </path>
            </g>
          </svg>
        )}

        {/* 9-Button Reorderable Action Bar (/pm):
            - Hold any button (~240ms) -> clenched grabbing hand cursor -> drag to any slot (Left Rail <-> Box 1 <-> Pinned Right!)
            - PC: Strictly 1 row -> Optional Left Hanging Rail + Clean unclipped Box 1 strip + divider + Pinned 2-button zone on Right
            - Mobile (untouched): Single horizontal-scroll strip for all 9 buttons + pinned [📱⇄🖥️] switch on Right */}
        {isMobile ? (
          /* Mobile-Only Active Document Banner Plaque (ផ្ទាំងផ្លា):
             [☰ Menu] + Full-Width Active Module Colored Plaque (click to open 9-doc Drawer) + [🏠] Quick Home Return */
          (() => {
            const activeDesc = appMode !== safeHomeMode ? getButtonDescriptor(appMode) : homeDesc;
            const plaqueGradient =
              activeDesc?.gradient || 'linear-gradient(135deg, #d97706 0%, #b45309 100%)';
            const plaqueBorder =
              activeDesc?.activeBorder || activeDesc?.border || '#b45309';
            const plaqueShadow =
              activeDesc?.activeShadow || activeDesc?.shadow || '0 2px 8px rgba(180, 83, 9, 0.28)';
            const plaqueLabel = activeDesc?.label || homeLabel;
            const isCurrentlyHome = appMode === safeHomeMode;

            return (
              <div
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  minWidth: 0
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (onOpenMobileMenu) onOpenMobileMenu();
                  }}
                  aria-label="បើកបញ្ជីឯកសារទាំង ៩ និងឆ្នាំទិន្នន័យ"
                  title="បើកបញ្ជីឯកសារទាំង ៩"
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 999,
                    border: '1.3px solid #f59e0b',
                    background: '#fffbeb',
                    color: '#b45309',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    boxShadow: '0 2px 6px rgba(217, 119, 6, 0.16)',
                    flexShrink: 0,
                    padding: 0
                  }}
                >
                  <Menu size={17} strokeWidth={2.5} />
                </button>

                <button
                  type="button"
                  className="module-home-btn-expanded module-active-center-pill"
                  data-module-id={appMode}
                  data-active="true"
                  onClick={() => {
                    if (onOpenMobileMenu) onOpenMobileMenu();
                  }}
                  title={`${plaqueLabel} • ចុចដើម្បីប្ដូរឯកសារទាំង ៩`}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    height: 36,
                    padding: '0 14px',
                    borderRadius: 999,
                    border: `1.5px solid ${plaqueBorder}`,
                    background: plaqueGradient,
                    color: '#ffffff',
                    fontSize: 13.5,
                    fontWeight: 800,
                    fontFamily: 'inherit',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 7,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    boxShadow: plaqueShadow,
                    textShadow: '0 1px 1px rgba(15, 23, 42, 0.18)'
                  }}
                >
                  {isCurrentlyHome ? (
                    <Home size={15} strokeWidth={2.5} color="#ffffff" style={{ flexShrink: 0 }} />
                  ) : (
                    activeDesc?.renderIcon?.()
                  )}
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {plaqueLabel}
                  </span>
                  {isMultiMonthPeriod && (
                    <span
                      style={{
                        fontSize: 10.5,
                        fontWeight: 700,
                        background: 'rgba(255, 255, 255, 0.22)',
                        padding: '1px 7px',
                        borderRadius: 999,
                        flexShrink: 0
                      }}
                    >
                      {fmtNum(multiMonthCount)} ខែ
                    </span>
                  )}
                </button>

                {!isCurrentlyHome && onGoHome && (
                  <button
                    type="button"
                    onClick={onGoHome}
                    aria-label={`ត្រឡប់ទៅទំព័រដើម (${homeLabel})`}
                    title={`ត្រឡប់ទៅទំព័រដើម (${homeLabel})`}
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 999,
                      border: '1.3px solid #f59e0b',
                      background: '#fffbeb',
                      color: '#b45309',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      boxShadow: '0 2px 6px rgba(217, 119, 6, 0.16)',
                      flexShrink: 0,
                      padding: 0
                    }}
                  >
                    <Home size={16.5} strokeWidth={2.4} />
                  </button>
                )}
              </div>
            );
          })()
        ) : isAllPulledOut ? (
          /* PC-ONLY ALL-PULLED-OUT STATE (/pc):
             Zero hint text — Animated swipe-right arrow [→] on left + [🏠 ប្រចាំថ្ងៃ] smoothly expanded centered full-width! */
          <div
            onMouseDown={handlePcPanStart}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              minWidth: 0
            }}
          >
            <div
              role="slider"
              tabIndex={0}
              className="pc-rail-swipe-right-btn"
              data-dragging={isDraggingSwipeArrow ? 'true' : 'false'}
              onPointerDown={handleSwipeArrowPointerDown}
              onKeyDown={(keyEvent) => {
                if (keyEvent.key === 'ArrowRight') {
                  keyEvent.preventDefault();
                  stepRailConveyor(-1);
                }
              }}
              aria-label="ចាប់អូសព្រួញទៅស្ដាំដើម្បីទាញប៊ូតុងចូលប្រអប់វិញ"
              aria-valuemin={0}
              aria-valuemax={maxRailOffset}
              aria-valuenow={activeRailOffset}
              title="ចាប់អូសទៅស្ដាំ ដើម្បីទាញប៊ូតុងចូលប្រអប់វិញ"
              style={{
                position: 'relative',
                zIndex: 2,
                width: 40,
                height: 34,
                borderRadius: 999,
                border: '1.3px solid #f59e0b',
                background: '#fffbeb',
                color: '#b45309',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: isDraggingSwipeArrow ? 'grabbing' : 'grab',
                touchAction: 'none',
                userSelect: 'none',
                WebkitUserSelect: 'none',
                outline: 'none',
                boxShadow: isDraggingSwipeArrow
                  ? '0 4px 12px rgba(217, 119, 6, 0.34)'
                  : '0 2px 6px rgba(217, 119, 6, 0.16)',
                flexShrink: 0,
                overflow: 'hidden',
                transform: `translate3d(${swipeArrowDragX.toFixed(1)}px, 0, 0) scale(${isDraggingSwipeArrow ? 1.07 : 1})`,
                transition: isDraggingSwipeArrow
                  ? 'none'
                  : 'transform 0.34s cubic-bezier(0.22, 1.4, 0.36, 1), background 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease',
                willChange: 'transform'
              }}
            >
              <ArrowRight size={17} strokeWidth={2.6} className="pc-swipe-right-arrow-icon" />
            </div>

            <div
              style={{
                flex: 1,
                minWidth: 0,
                display: 'flex',
                alignItems: 'center'
              }}
            >
              {renderExpandedCenterButton()}
            </div>
          </div>
        ) : (
          <div
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              minWidth: 0
            }}
          >
            {/* When Left Hanging Rail has waiting buttons on wide PC: show clean inline [‹] pull-in button (zero text overlap!) */}
            {useLeftRail && canScrollLeft && (
              <button
                type="button"
                className="pc-scroll-arrow-btn pc-rail-pull-btn"
                onClick={() => handlePcArrowClick('left')}
                aria-label="ទាញប៊ូតុងពីខ្សែខាងឆ្វេងចូលវិញ"
                title={`ទាញប៊ូតុងពីខ្សែខាងឆ្វេងចូលវិញ (${fmtNum(activeRailOffset)}) • ឬអូសប្រអប់ពីឆ្វេង→ស្ដាំ`}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: '50%',
                  border: '1.2px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#334155',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  boxShadow: '0 2px 6px rgba(15, 23, 42, 0.09)',
                  flexShrink: 0,
                  transition: 'all 0.15s ease'
                }}
              >
                <ChevronLeft size={16} strokeWidth={2.5} />
              </button>
            )}

            {/* Left/Center Scrollable 1-Row Strip */}
            <div
              className="pc-module-scroll-shell"
              style={{
                position: 'relative',
                flex: 1,
                minWidth: 0,
                display: 'flex',
                alignItems: 'center'
              }}
            >
              {/* Left Soft Edge Fade + Arrow (Only on narrow PC when Left Hanging Rail is inactive) */}
              {!useLeftRail && canScrollLeft && (
                <div
                  className="pc-scroll-fade-left"
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    bottom: 0,
                    width: 44,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'flex-start',
                    background: 'linear-gradient(90deg, #ffffff 55%, rgba(255,255,255,0) 100%)',
                    zIndex: 3,
                    pointerEvents: 'none'
                  }}
                >
                  <button
                    type="button"
                    className="pc-scroll-arrow-btn"
                    onClick={() => handlePcArrowClick('left')}
                    aria-label="រំកិលទៅឆ្វេង"
                    title="រំកិលទៅឆ្វេង (ឬអូសដោយ Mouse)"
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: '50%',
                      border: '1px solid #cbd5e1',
                      background: '#ffffff',
                      color: '#334155',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      boxShadow: '0 2px 6px rgba(15, 23, 42, 0.12)',
                      pointerEvents: 'auto',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <ChevronLeft size={16} strokeWidth={2.4} />
                  </button>
                </div>
              )}

              {/* Single-Row Track (Drag Left->Right to pull Left Rail buttons in • Hold 0.25s on a button to reorder) */}
              <div
                ref={pcScrollRef}
                className="module-bar-mobile-scroll pc-module-scroll-track"
                onMouseDown={handlePcPanStart}
                style={{
                  width: '100%',
                  minHeight: 34,
                  display: 'flex',
                  alignItems: 'center',
                  flexWrap: 'nowrap',
                  gap: 6,
                  overflowX: 'auto',
                  overflowY: 'hidden',
                  padding: '2px 2px',
                  cursor: draggingButton ? 'grabbing' : (isPanningPc ? 'grabbing' : (canScrollLeft || canScrollRight ? 'grab' : 'default'))
                }}
              >
                {isMultiMonthPeriod && (
                  <span
                    style={{
                      fontSize: 11.5,
                      color: '#92400e',
                      background: '#fef3c7',
                      border: '1px solid #fde68a',
                      padding: '5px 10px',
                      borderRadius: 999,
                      fontWeight: 700,
                      whiteSpace: 'nowrap',
                      flexShrink: 0
                    }}
                  >
                    បូកសរុប {fmtNum(multiMonthCount)} ខែ
                  </span>
                )}
                {pcScrollIds.map((id, idx) => renderBarButton(id, 'top', idx > 0 ? pcScrollIds[idx - 1] : null))}
              </div>

              {/* Right Soft Edge Fade + Scroll Right Arrow */}
              {canScrollRight && (
                <div
                  className="pc-scroll-fade-right"
                  style={{
                    position: 'absolute',
                    right: 0,
                    top: 0,
                    bottom: 0,
                    width: 44,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                    background: 'linear-gradient(270deg, #ffffff 55%, rgba(255,255,255,0) 100%)',
                    zIndex: 3,
                    pointerEvents: 'none'
                  }}
                >
                  <button
                    type="button"
                    className="pc-scroll-arrow-btn"
                    onClick={() => handlePcArrowClick('right')}
                    aria-label="រំកិលទៅស្ដាំ"
                    title={
                      useLeftRail
                        ? 'រុញប៊ូតុងទៅខ្សែខាងឆ្វេង ដើម្បីបង្ហាញប៊ូតុងខាងស្ដាំ'
                        : 'រំកិលទៅស្ដាំ (ឬអូសដោយ Mouse)'
                    }
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: '50%',
                      border: '1px solid #cbd5e1',
                      background: '#ffffff',
                      color: '#334155',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      boxShadow: '0 2px 6px rgba(15, 23, 42, 0.12)',
                      pointerEvents: 'auto',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <ChevronRight size={16} strokeWidth={2.4} />
                  </button>
                </div>
              )}
            </div>

            {/* Crisp Vertical Divider */}
            <span
              aria-hidden="true"
              className="pc-module-divider"
              style={{
                width: 1,
                height: 24,
                background: '#e2e8f0',
                flexShrink: 0
              }}
            />

            {/* Pinned Right Permanent Home Button: [🏠 ប្រចាំថ្ងៃ] */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                flexShrink: 0
              }}
            >
              {renderHomeButton()}
            </div>
          </div>
        )}
      </div>

      {/* Floating Lifted Ghost Ribbon (Portaled for 60fps zero-clipping drag with grabbing hand badge) */}
      {draggingButton && draggingDesc && portalHost && createPortal(
        <div
          ref={ghostRef}
          className="no-print module-drag-ghost module-drag-ghost-ribbon"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            transform: `translate3d(${draggingButton.initialLeft}px, ${draggingButton.initialTop}px, 0) scale(1.06)`,
            height: draggingButton.height,
            minWidth: draggingButton.width,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: isMobile ? 5 : 6,
            padding: '0 22px 0 13px',
            borderRadius: 2,
            clipPath: 'polygon(0 0, 100% 0, calc(100% - 10px) 50%, 100% 100%, 0 100%)',
            WebkitClipPath: 'polygon(0 0, 100% 0, calc(100% - 10px) 50%, 100% 100%, 0 100%)',
            border: 'none',
            background: draggingDesc.isActive ? draggingDesc.activeGradient : draggingDesc.gradient,
            color: '#ffffff',
            fontSize: isMobile ? 12 : 12.6,
            fontWeight: 800,
            fontFamily: 'inherit',
            whiteSpace: 'nowrap',
            boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.35)',
            pointerEvents: 'none',
            zIndex: 2100,
            willChange: 'transform'
          }}
        >
          {isHoveringHomeDrop ? (
            <Sparkles size={14} strokeWidth={2.5} color="#fef08a" style={{ flexShrink: 0 }} />
          ) : (
            <Hand size={13.5} strokeWidth={2.5} color="#ffffff" style={{ flexShrink: 0, opacity: 0.92 }} />
          )}
          {draggingDesc.renderIcon()}
          <span>{draggingDesc.label}</span>
        </div>,
        portalHost
      )}

      {/* Subtle Saved Reorder / Homepage Swap Toast */}
      {reorderToastVisible && portalHost && createPortal(
        <div
          className="no-print"
          style={{
            position: 'fixed',
            left: '50%',
            bottom: isMobile ? 92 : 26,
            transform: 'translateX(-50%)',
            background: 'rgba(15, 23, 42, 0.92)',
            color: '#f8fafc',
            padding: '7px 15px',
            borderRadius: 999,
            fontSize: 12.5,
            fontWeight: 700,
            boxShadow: '0 8px 22px rgba(15, 23, 42, 0.28)',
            border: '1px solid rgba(148, 163, 184, 0.28)',
            pointerEvents: 'none',
            zIndex: 2050,
            whiteSpace: 'nowrap'
          }}
        >
          {reorderToastMsg || '✓ បានប្ដូរទីតាំងប៊ូតុង និងរក្សាទុករួចរាល់'}
        </div>,
        portalHost
      )}
    </>
  );
}

export default React.memo(MonthSelector);
