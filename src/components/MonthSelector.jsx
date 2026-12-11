import React, { useRef, useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Smartphone, Monitor, FileText, LayoutGrid, Award, ChevronLeft, ChevronRight, Hand } from 'lucide-react';
import { toKhmerDigits } from '../utils/khmerNumerals';
import {
  EXTRA_ADMIN_MODULES,
  loadModuleBarOrder,
  saveModuleBarOrder
} from '../utils/adminModulesConfig';
import { renderModuleIcon } from './AdminModulePlaceholderView';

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

export default function MonthSelector({
  useKhmerNumerals = true,
  isMobile = false,
  mobilePreviewA4 = false,
  onToggleMobilePreviewA4,
  appMode = 'main',
  onSelectAppMode,
  onToggleAppMode,
  onToggleAwardMode,
  enableMultiPeriod = false,
  periodMode = 'month'
}) {
  const isMultiMonthPeriod =
    enableMultiPeriod && (periodMode === 'year' || periodMode === 'semester1' || periodMode === 'semester2');

  const multiMonthCount = periodMode === 'year' ? 10 : periodMode === 'semester1' ? 6 : periodMode === 'semester2' ? 4 : 1;
  const fmtNum = (n) => (useKhmerNumerals ? toKhmerDigits(n) : String(n));

  // Unified persistent order for ALL 9 buttons (slots 0..6 = PC scrollable strip, slots 7..8 = PC pinned right)
  const [buttonOrder, setButtonOrder] = useState(() => loadModuleBarOrder());
  const orderRef = useRef(buttonOrder);
  orderRef.current = buttonOrder;

  const buttonElsRef = useRef({});
  const pcScrollRef = useRef(null);
  const mobileScrollRef = useRef(null);
  const ghostRef = useRef(null);

  // PC quick drag-to-scroll state (when user clicks & immediately drags before 240ms hold)
  const panStateRef = useRef({ active: false, startX: 0, startScrollLeft: 0, dragged: false });
  const [isPanningPc, setIsPanningPc] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  // Long-press drag-to-reorder state (PC Mouse + Mobile Touch /pm)
  const pressPendingRef = useRef(null);
  const reorderActiveRef = useRef(null);
  const autoScrollRafRef = useRef(null);
  const suppressNextClickRef = useRef(false);
  const toastTimerRef = useRef(null);

  const [draggingButton, setDraggingButton] = useState(null); // { id, width, height, initialLeft, initialTop }
  const [reorderToastVisible, setReorderToastVisible] = useState(false);

  const updatePcScrollEdges = useCallback(() => {
    const el = pcScrollRef.current;
    if (!el || isMobile) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(maxScroll - el.scrollLeft > 4);
  }, [isMobile]);

  useEffect(() => {
    if (isMobile) return undefined;
    const el = pcScrollRef.current;
    if (!el) return undefined;

    updatePcScrollEdges();
    const rafId = requestAnimationFrame(updatePcScrollEdges);

    const handleScroll = () => updatePcScrollEdges();
    const handleWheel = (e) => {
      if (reorderActiveRef.current) return;
      if (el.scrollWidth <= el.clientWidth + 2) return;
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    };

    el.addEventListener('scroll', handleScroll, { passive: true });
    el.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('resize', updatePcScrollEdges);

    let ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(updatePcScrollEdges);
      ro.observe(el);
    }

    return () => {
      cancelAnimationFrame(rafId);
      el.removeEventListener('scroll', handleScroll);
      el.removeEventListener('wheel', handleWheel);
      window.removeEventListener('resize', updatePcScrollEdges);
      if (ro) ro.disconnect();
    };
  }, [isMobile, updatePcScrollEdges, isMultiMonthPeriod, buttonOrder]);

  // Cleanup any active drag state on unmount
  useEffect(() => {
    return () => {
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
      }
    };
  }, []);

  const showSavedOrderToast = useCallback(() => {
    setReorderToastVisible(true);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setReorderToastVisible(false);
    }, 1700);
  }, []);

  // PC immediate click-drag to scroll the 7-button strip left/right
  const handlePcPanStart = (e) => {
    if (isMobile || e.button !== 0 || reorderActiveRef.current) return;
    const el = pcScrollRef.current;
    if (!el || el.scrollWidth <= el.clientWidth + 2) return;

    panStateRef.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      dragged: false
    };

    const handleMouseMove = (moveEvent) => {
      if (!panStateRef.current.active || reorderActiveRef.current) {
        panStateRef.current.active = false;
        setIsPanningPc(false);
        return;
      }
      const dx = moveEvent.clientX - panStateRef.current.startX;
      if (!panStateRef.current.dragged && Math.abs(dx) > MOVE_CANCEL_THRESHOLD_PX) {
        panStateRef.current.dragged = true;
        setIsPanningPc(true);
      }
      if (panStateRef.current.dragged) {
        el.scrollLeft = panStateRef.current.startScrollLeft - dx;
      }
    };

    const handleMouseUp = () => {
      panStateRef.current.active = false;
      setIsPanningPc(false);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      setTimeout(() => {
        panStateRef.current.dragged = false;
      }, 0);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  // Hit-test pointer X against ALL 9 buttons (supports smooth crossing between scroll strip & pinned right slots without width-jitter)
  const evaluateReorderHit = useCallback((clientX) => {
    const active = reorderActiveRef.current;
    if (!active) return;

    const currentOrder = orderRef.current;
    const currentIdx = currentOrder.indexOf(active.id);
    if (currentIdx === -1) return;

    const scrollEl = isMobile ? mobileScrollRef.current : pcScrollRef.current;
    const scrollRect = scrollEl ? scrollEl.getBoundingClientRect() : null;
    const draggedWidth = active.width || 110;

    let targetIdx = currentIdx;

    for (let idx = 0; idx < currentOrder.length; idx += 1) {
      if (idx === currentIdx) continue;
      const candId = currentOrder[idx];
      const el = buttonElsRef.current[candId];
      if (!el) continue;

      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) continue;

      // For items inside the scrollable strip, skip candidates scrolled completely out of view
      const isInScrollStrip = isMobile || idx < 7;
      if (isInScrollStrip && scrollRect) {
        if (rect.right < scrollRect.left + 6 || rect.left > scrollRect.right - 6) {
          continue;
        }
      }

      if (idx > currentIdx) {
        // Dragging rightward: cross far enough past candidate so swapping never flickers back
        const threshold = rect.right - Math.min(rect.width * 0.65, draggedWidth * 0.92);
        if (clientX >= threshold) {
          targetIdx = idx;
        }
      } else {
        // Dragging leftward: symmetric anti-jitter threshold
        const threshold = rect.left + Math.min(rect.width * 0.65, draggedWidth * 0.92);
        if (clientX <= threshold) {
          targetIdx = idx;
          break;
        }
      }
    }

    if (targetIdx !== currentIdx) {
      const nextOrder = moveOrderItem(currentOrder, currentIdx, targetIdx);
      orderRef.current = nextOrder;
      active.moved = true;
      setButtonOrder(nextOrder);
    }
  }, [isMobile]);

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
            evaluateReorderHit(x);
          } else if (
            x > rect.right - edgeZone &&
            x < rect.right + 18 &&
            scrollEl.scrollLeft < scrollEl.scrollWidth - scrollEl.clientWidth
          ) {
            const ratio = Math.min(1, (x - (rect.right - edgeZone)) / edgeZone);
            scrollEl.scrollLeft += Math.max(3, Math.round(ratio * 11));
            evaluateReorderHit(x);
          }
        }
      }

      autoScrollRafRef.current = requestAnimationFrame(tick);
    };

    if (autoScrollRafRef.current) cancelAnimationFrame(autoScrollRafRef.current);
    autoScrollRafRef.current = requestAnimationFrame(tick);
  }, [isMobile, evaluateReorderHit]);

  const handleButtonPointerDown = (e, id) => {
    // Only primary mouse button or touch/pen
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const btnEl = e.currentTarget;
    const rect = btnEl.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const offsetX = startX - rect.left;
    const offsetY = startY - rect.top;

    // Clear any leftover pending press
    if (pressPendingRef.current?.timer) {
      clearTimeout(pressPendingRef.current.timer);
    }

    const pending = {
      id,
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      startX,
      startY,
      currentX: startX,
      currentY: startY,
      offsetX,
      offsetY,
      rect,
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
        if (restoreInitial && active.initialOrder) {
          orderRef.current = active.initialOrder;
          setButtonOrder(active.initialOrder);
        } else {
          saveModuleBarOrder(orderRef.current);
          if (active.moved) {
            showSavedOrderToast();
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

      // Before 240ms hold completes: moving > 8px cancels hold so normal scroll/pan works seamlessly
      if (!reorderActiveRef.current) {
        const dx = moveEvent.clientX - pending.startX;
        const dy = moveEvent.clientY - pending.startY;
        if (Math.hypot(dx, dy) > MOVE_CANCEL_THRESHOLD_PX) {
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

      // Active reorder mode: 60fps floating ghost pill + live slot swapping
      const active = reorderActiveRef.current;
      active.clientX = moveEvent.clientX;
      active.clientY = moveEvent.clientY;

      if (ghostRef.current) {
        const gx = moveEvent.clientX - active.offsetX;
        const gy = moveEvent.clientY - active.offsetY;
        ghostRef.current.style.transform = `translate3d(${gx}px, ${gy}px, 0) scale(1.06)`;
      }

      evaluateReorderHit(moveEvent.clientX);
    };

    const onPointerEnd = (endEvent) => {
      if (endEvent.pointerId !== pending.pointerId) return;
      finishReorder(false);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerEnd);
    window.addEventListener('pointercancel', onPointerEnd);
    window.addEventListener('touchmove', onTouchMoveGuard, { passive: false });
    window.addEventListener('keydown', onKeyDown);

    // Enter Reorder Mode after holding cleanly for 240ms
    pending.timer = setTimeout(() => {
      if (pending.cancelled) return;

      // Cancel PC horizontal pan-drag if it was armed
      panStateRef.current.active = false;
      panStateRef.current.dragged = false;
      setIsPanningPc(false);

      // Gentle tactile feedback on touch devices
      if (pending.pointerType !== 'mouse' && typeof navigator !== 'undefined' && navigator.vibrate) {
        try {
          navigator.vibrate(18);
        } catch {
          // ignore
        }
      }

      const initialLeft = pending.currentX - pending.offsetX;
      const initialTop = pending.currentY - pending.offsetY;

      reorderActiveRef.current = {
        id: pending.id,
        pointerId: pending.pointerId,
        offsetX: pending.offsetX,
        offsetY: pending.offsetY,
        clientX: pending.currentX,
        clientY: pending.currentY,
        width: pending.rect.width,
        height: pending.rect.height,
        initialOrder: [...orderRef.current],
        moved: false
      };

      document.body.classList.add('module-reordering-active');
      setDraggingButton({
        id: pending.id,
        width: pending.rect.width,
        height: pending.rect.height,
        initialLeft,
        initialTop
      });

      startAutoScrollLoop();
    }, HOLD_TO_REORDER_MS);
  };

  const scrollPcBy = (delta) => {
    const el = pcScrollRef.current;
    if (!el) return;
    el.scrollBy({ left: delta, behavior: 'smooth' });
  };

  // Build unified visual & action config for ALL 9 buttons (7 extra modules + award_ceremony + admin_report)
  const getButtonDescriptor = (id) => {
    if (id === 'award_ceremony') {
      if (!onToggleAwardMode) return null;
      const isActive = appMode === 'award_ceremony';
      return {
        id,
        label: isActive ? 'ត្រឡប់ដើម' : 'ចែកបណ្ណសរសើរ',
        isActive,
        isPrimary: true,
        gradient: 'linear-gradient(135deg, #d97706 0%, #b45309 100%)',
        border: '#d97706',
        shadow: '0 2px 6px rgba(217, 119, 6, 0.28)',
        activeGradient: 'linear-gradient(135deg, #92400e 0%, #78350f 100%)',
        activeBorder: '#92400e',
        activeShadow: '0 2px 6px rgba(120, 53, 15, 0.32)',
        title: isActive
          ? 'ត្រឡប់ទៅផ្ទាំងច្បាប់សមណសិស្ស និងចំណូល-ចំណាយ • ចុចសង្កត់ដើម្បីអូសដូរទីតាំង'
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
        label: isActive ? 'ត្រឡប់ដើម' : 'របាយការណ៍',
        isActive,
        isPrimary: true,
        gradient: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
        border: '#0284c7',
        shadow: '0 2px 6px rgba(2, 132, 199, 0.28)',
        activeGradient: 'linear-gradient(135deg, #b45309 0%, #92400e 100%)',
        activeBorder: '#b45309',
        activeShadow: '0 2px 6px rgba(180, 83, 9, 0.28)',
        title: isActive
          ? 'ត្រឡប់ទៅផ្ទាំងច្បាប់សមណសិស្ស និងចំណូល-ចំណាយ • ចុចសង្កត់ដើម្បីអូសដូរទីតាំង'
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
      isPrimary: false,
      gradient: mod.gradient,
      border: mod.border,
      shadow: mod.shadow,
      activeGradient: mod.activeGradient,
      activeBorder: mod.activeBorder,
      activeShadow: `0 0 0 2.5px rgba(15, 23, 42, 0.16), ${mod.shadow}`,
      title: isActive
        ? `${mod.label} (ចុចម្ដងទៀតដើម្បីត្រឡប់ដើម • ចុចសង្កត់ដើម្បីអូសដូរទីតាំង)`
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
    if (e?.currentTarget?.scrollIntoView) {
      e.currentTarget.scrollIntoView({
        behavior: 'smooth',
        inline: isMobile ? 'center' : 'nearest',
        block: 'nearest'
      });
    }
    if (desc?.onTrigger) {
      desc.onTrigger();
    }
  };

  const renderBarButton = (id) => {
    const desc = getButtonDescriptor(id);
    if (!desc) return null;

    const isBeingDragged = draggingButton?.id === id;

    return (
      <button
        key={id}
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
        onPointerDown={(e) => handleButtonPointerDown(e, id)}
        onClick={(e) => handleButtonClick(e, id, desc)}
        className={`module-pill-btn ${desc.isPrimary ? 'module-pill-primary' : 'module-pill-colored'}${isBeingDragged ? ' module-pill-placeholder' : ''}`}
        data-module-id={id}
        data-active={desc.isActive ? 'true' : 'false'}
        title={desc.title}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: isMobile ? 5 : 6,
          height: isMobile ? 33 : 34,
          padding: isMobile ? '0 12px' : '0 13.5px',
          borderRadius: 999,
          border: isBeingDragged
            ? '1.5px dashed #94a3b8'
            : `1.5px solid ${desc.isActive ? desc.activeBorder : desc.border}`,
          background: isBeingDragged
            ? 'rgba(148, 163, 184, 0.16)'
            : (desc.isActive ? desc.activeGradient : desc.gradient),
          color: isBeingDragged ? 'transparent' : '#ffffff',
          fontSize: isMobile ? 12 : 12.8,
          fontWeight: 800,
          fontFamily: 'inherit',
          cursor: draggingButton ? 'grabbing' : (isPanningPc ? 'grabbing' : 'pointer'),
          whiteSpace: 'nowrap',
          flexShrink: 0,
          userSelect: 'none',
          WebkitUserSelect: 'none',
          WebkitTouchCallout: 'none',
          boxShadow: isBeingDragged
            ? 'none'
            : (desc.isActive ? desc.activeShadow : desc.shadow),
          transition: isBeingDragged ? 'none' : 'transform 0.18s ease, box-shadow 0.2s ease, filter 0.16s ease'
        }}
      >
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: isMobile ? 5 : 6,
            opacity: isBeingDragged ? 0 : 1,
            pointerEvents: 'none'
          }}
        >
          {desc.renderIcon()}
          <span>{desc.label}</span>
        </span>
      </button>
    );
  };

  // Split unified 9-button list for PC: first 7 in scrollable track, last 2 pinned on Right
  const pcScrollIds = buttonOrder.slice(0, 7);
  const pcPinnedIds = buttonOrder.slice(7);

  const draggingDesc = draggingButton ? getButtonDescriptor(draggingButton.id) : null;
  const portalHost =
    typeof document !== 'undefined'
      ? document.querySelector('.monastic-app') || document.body
      : null;

  return (
    <>
      <div
        className="no-print module-action-bar"
        style={{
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
        {/* 9-Button Reorderable Action Bar (/pm):
            - Hold any button (~240ms) -> clenched grabbing hand cursor -> drag to any slot (including pinned right slots!)
            - PC: Strictly 1 row -> Left scrollable 7-button strip + divider + Pinned 2-button zone on Right
            - Mobile: Single horizontal-scroll strip for all 9 buttons + pinned [📱⇄🖥️] switch on Right */}
        {isMobile ? (
          <div
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              minWidth: 0
            }}
          >
            <div
              ref={mobileScrollRef}
              className="module-bar-mobile-scroll"
              style={{
                flex: 1,
                minWidth: 0,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                overflowX: 'auto',
                overflowY: 'hidden',
                WebkitOverflowScrolling: 'touch',
                padding: '2px 2px'
              }}
            >
              {buttonOrder.map(renderBarButton)}
            </div>

            {/* Mobile-Only Divider + Sliding Toggle Switch pinned on Right (📱 Mobile Card ⇄ 🖥️ PC A4 Preview) */}
            {onToggleMobilePreviewA4 && (
              <>
                <span
                  aria-hidden="true"
                  style={{
                    width: 1,
                    height: 24,
                    background: '#e2e8f0',
                    flexShrink: 0
                  }}
                />
                <button
                  type="button"
                  role="switch"
                  aria-checked={mobilePreviewA4}
                  onClick={onToggleMobilePreviewA4}
                  title={mobilePreviewA4 ? 'ប្ដូរមកទម្រង់កាតទូរសព្ទ (Mobile)' : 'ប្ដូរទៅមើលទម្រង់ក្រដាសកុំព្យូទ័រ (PC A4)'}
                  style={{
                    position: 'relative',
                    width: 58,
                    height: 33,
                    borderRadius: 999,
                    border: mobilePreviewA4 ? '1.5px solid #0284c7' : '1.5px solid #cbd5e1',
                    background: mobilePreviewA4
                      ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)'
                      : '#f1f5f9',
                    padding: 3,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                    boxShadow: mobilePreviewA4
                      ? '0 2px 6px rgba(2, 132, 199, 0.28)'
                      : 'inset 0 1px 3px rgba(15, 23, 42, 0.08)',
                    flexShrink: 0
                  }}
                >
                  <span style={{
                    width: 23,
                    height: 23,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: mobilePreviewA4 ? 'rgba(255,255,255,0.65)' : 'transparent',
                    transition: 'color 0.2s'
                  }}>
                    <Smartphone size={13} strokeWidth={2.2} />
                  </span>
                  <span style={{
                    width: 23,
                    height: 23,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: mobilePreviewA4 ? 'transparent' : '#64748b',
                    transition: 'color 0.2s'
                  }}>
                    <Monitor size={13} strokeWidth={2.2} />
                  </span>
                  <span style={{
                    position: 'absolute',
                    top: 3,
                    left: 3,
                    width: 25,
                    height: 25,
                    borderRadius: '50%',
                    background: '#ffffff',
                    color: mobilePreviewA4 ? '#0284c7' : '#b45309',
                    boxShadow: '0 2px 5px rgba(15, 23, 42, 0.22)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transform: mobilePreviewA4 ? 'translateX(25px)' : 'translateX(0px)',
                    transition: 'transform 0.25s cubic-bezier(0.4, 0, 0.2, 1), color 0.2s'
                  }}>
                    {mobilePreviewA4 ? (
                      <Monitor size={13.5} strokeWidth={2.5} />
                    ) : (
                      <Smartphone size={13.5} strokeWidth={2.5} />
                    )}
                  </span>
                </button>
              </>
            )}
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
            {/* Left/Center Scrollable 1-Row Strip (First 7 Buttons) */}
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
              {/* Left Soft Edge Fade + Scroll Left Arrow */}
              {canScrollLeft && (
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
                    onClick={() => scrollPcBy(-240)}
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

              {/* Single-Row Scroll Track (Quick-Drag/Wheel to scroll • Hold 0.25s on a button to reorder) */}
              <div
                ref={pcScrollRef}
                className="module-bar-mobile-scroll pc-module-scroll-track"
                onMouseDown={handlePcPanStart}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  flexWrap: 'nowrap',
                  gap: 6.5,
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
                {pcScrollIds.map(renderBarButton)}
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
                    onClick={() => scrollPcBy(240)}
                    aria-label="រំកិលទៅស្ដាំ"
                    title="រំកិលទៅស្ដាំ (ឬអូសដោយ Mouse)"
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

            {/* Pinned Right 2-Slot Zone (Always visible — drag any button here to pin it!) */}
            <div
              className="pc-pinned-drop-zone"
              data-dragging-active={draggingButton ? 'true' : 'false'}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 7,
                flexShrink: 0,
                padding: draggingButton ? '2px 4px' : 0,
                borderRadius: 999,
                transition: 'background 0.15s ease, padding 0.15s ease'
              }}
            >
              {pcPinnedIds.map(renderBarButton)}
            </div>
          </div>
        )}
      </div>

      {/* Floating Lifted Ghost Pill (Portaled for 60fps zero-clipping drag with grabbing hand badge) */}
      {draggingButton && draggingDesc && portalHost && createPortal(
        <div
          ref={ghostRef}
          className="no-print module-drag-ghost"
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
            padding: isMobile ? '0 12px' : '0 13.5px',
            borderRadius: 999,
            border: `1.5px solid ${draggingDesc.isActive ? draggingDesc.activeBorder : draggingDesc.border}`,
            background: draggingDesc.isActive ? draggingDesc.activeGradient : draggingDesc.gradient,
            color: '#ffffff',
            fontSize: isMobile ? 12 : 12.8,
            fontWeight: 800,
            fontFamily: 'inherit',
            whiteSpace: 'nowrap',
            boxShadow: '0 0 0 2.5px rgba(255, 255, 255, 0.9), 0 14px 30px rgba(15, 23, 42, 0.34)',
            pointerEvents: 'none',
            zIndex: 2100,
            willChange: 'transform'
          }}
        >
          <Hand size={13.5} strokeWidth={2.5} color="#ffffff" style={{ flexShrink: 0, opacity: 0.92 }} />
          {draggingDesc.renderIcon()}
          <span>{draggingDesc.label}</span>
        </div>,
        portalHost
      )}

      {/* Subtle Saved Reorder Toast */}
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
          ✓ បានប្ដូរទីតាំងប៊ូតុង និងរក្សាទុករួចរាល់
        </div>,
        portalHost
      )}
    </>
  );
}
