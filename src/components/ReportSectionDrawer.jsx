import React, { useEffect, useState, useRef } from 'react';
import { Check, X, ChevronLeft, ChevronRight, ArrowRightLeft, Trash2 } from 'lucide-react';

// Shared active edit-mode session registry linking ReportEditModeBar + ReportSectionDrawer
// across all 8+ document views for 1-click blank-space Cancel / Auto-Save.
const ACTIVE_EDIT_SESSION = {
  barMounted: false,
  closeEditMode: null,
  drawerOpen: false,
  save: null,
  cancel: null,
  hasUnsaved: false,
  drawerTouched: false
};

const EDIT_INTERACTIVE_SELECTOR = [
  '[data-report-section-drawer="true"]',
  '.report-edit-zone',
  '[data-edit-section]',
  '.right-paper-bookmark-rail',
  '.right-paper-bookmark-strip-mobile',
  '.report-edit-ignore-outside',
  'button',
  'a',
  'input',
  'select',
  'textarea',
  'label',
  '[contenteditable="true"]',
  '[role="button"]',
  '[role="tab"]',
  '[role="menuitem"]',
  '[role="option"]',
  '[role="dialog"]',
  '.inline-a4-cell-input'
].join(', ');

function isBlankOutsideTarget(target) {
  if (!(target instanceof Element)) return false;
  if (target.closest(EDIT_INTERACTIVE_SELECTOR)) return false;
  return true;
}

function handleBlankOutsideDismiss() {
  const s = ACTIVE_EDIT_SESSION;
  const shouldAutoSave = Boolean(s.hasUnsaved || (s.drawerOpen && s.drawerTouched));
  if (shouldAutoSave && typeof s.save === 'function') {
    s.drawerTouched = false;
    s.save();
    if (s.barMounted && typeof s.closeEditMode === 'function') {
      s.closeEditMode(true);
    }
    return;
  }
  if (s.barMounted && typeof s.closeEditMode === 'function') {
    s.closeEditMode(true);
    return;
  }
  if (s.drawerOpen && typeof s.cancel === 'function') {
    s.cancel();
  }
}

/**
 * ReportEditModeBar (Headless Edit-Mode Blank-Click Controller):
 * Yellow floating edit banner has been intentionally removed per UX design.
 * Keeps mounted views working seamlessly while providing 1-click blank-space Cancel / Auto-Save
 * and Escape-key dismissal across all documents (PC & Mobile /mp).
 */
export function ReportEditModeBar({ onCloseEditMode }) {
  const closeRef = useRef(onCloseEditMode);

  useEffect(() => {
    closeRef.current = onCloseEditMode;
  }, [onCloseEditMode]);

  useEffect(() => {
    ACTIVE_EDIT_SESSION.barMounted = true;
    ACTIVE_EDIT_SESSION.closeEditMode = (silent = true) => {
      if (typeof closeRef.current === 'function') {
        closeRef.current(silent);
      }
    };

    let downWasBlank = false;
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e) => {
      if (e.button !== undefined && e.button !== 0) {
        downWasBlank = false;
        return;
      }
      downWasBlank = isBlankOutsideTarget(e.target);
      downX = e.clientX ?? 0;
      downY = e.clientY ?? 0;
    };

    const onClick = (e) => {
      if (!downWasBlank) return;
      downWasBlank = false;
      const dist = Math.hypot((e.clientX ?? 0) - downX, (e.clientY ?? 0) - downY);
      if (dist > 8) return;
      if (!isBlankOutsideTarget(e.target)) return;
      handleBlankOutsideDismiss();
    };

    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !ACTIVE_EDIT_SESSION.drawerOpen) {
        e.preventDefault();
        handleBlankOutsideDismiss();
      }
    };

    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('click', onClick, false);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('click', onClick, false);
      window.removeEventListener('keydown', onKeyDown);
      ACTIVE_EDIT_SESSION.barMounted = false;
      ACTIVE_EDIT_SESSION.closeEditMode = null;
    };
  }, []);

  return null;
}

/**
 * ConfirmReorderModal:
 * Safety confirmation popup triggered ONLY after dropping a dragged section onto another slot,
 * preventing accidental drag-and-drop rearrangements while previewing the auto-renumbered result.
 */
export function ConfirmReorderModal({
  pendingReorder = null,
  onConfirm,
  onCancel
}) {
  useEffect(() => {
    if (!pendingReorder) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (onCancel) onCancel();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (onConfirm) onConfirm();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pendingReorder, onConfirm, onCancel]);

  if (!pendingReorder) return null;

  return (
    <div
      className="no-print"
      role="dialog"
      aria-modal="true"
      aria-label="បញ្ជាក់ការប្ដូរទីតាំង"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1200,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        background: 'rgba(15, 23, 42, 0.48)'
      }}
      onClick={onCancel}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          width: 'min(460px, 94vw)',
          background: '#ffffff',
          borderRadius: 16,
          boxShadow: '0 22px 54px rgba(15, 23, 42, 0.34)',
          border: '1.5px solid #bae6fd',
          overflow: 'hidden'
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '13px 16px',
            background: '#f0f9ff',
            borderBottom: '1px solid #bae6fd',
            color: '#0c4a6e'
          }}
        >
          <ArrowRightLeft size={17} />
          <h3 className="font-moul" style={{ margin: 0, fontSize: 14, lineHeight: 1.45 }}>
            បញ្ជាក់ការប្ដូរទីតាំងចំណុច
          </h3>
        </div>

        <div style={{ padding: '14px 16px', fontSize: 13, color: '#1e293b', lineHeight: 1.65 }}>
          <div style={{ marginBottom: 10 }}>
            តើបងប្រាកដចង់ប្ដូរទីតាំង{' '}
            <strong style={{ color: '#b45309' }}>«{pendingReorder.fromLabel}»</strong>{' '}
            ទៅដាក់ជំនួសត្រង់ទីតាំង{' '}
            <strong style={{ color: '#0369a1' }}>«{pendingReorder.toLabel}»</strong>{' '}
            មែនទេ?
          </div>

          {Array.isArray(pendingReorder.previewItems) && pendingReorder.previewItems.length > 0 && (
            <div
              style={{
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: 10,
                padding: '9px 11px',
                fontSize: 12.2,
                marginBottom: 8
              }}
            >
              <div style={{ fontWeight: 700, color: '#475569', marginBottom: 5, fontSize: 11.5 }}>
                លំដាប់ និងលេខសម្គាល់ថ្មីក្រោយប្ដូរ (រៀបលេខស្វ័យប្រវត្តិ)៖
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                {pendingReorder.previewItems.map(item => (
                  <div
                    key={item.key}
                    style={{
                      padding: '3px 7px',
                      borderRadius: 6,
                      background: item.isMoved ? '#e0f2fe' : 'transparent',
                      color: item.isMoved ? '#0369a1' : '#334155',
                      fontWeight: item.isMoved ? 700 : 500
                    }}
                  >
                    {item.isMoved ? '➜ ' : '• '}
                    {item.newLabel}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div style={{ fontSize: 11.5, color: '#64748b' }}>
            * បើបងច្រឡំអូស សូមចុច «បោះបង់» ឬក្រោយប្ដូរហើយអាចចុច <strong>Ctrl + Z</strong> ដើម្បីត្រឡប់ក្រោយវិញបានភ្លាមៗ។
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: 8,
            padding: '11px 16px',
            background: '#f8fafc',
            borderTop: '1px solid #e2e8f0'
          }}
        >
          <button
            type="button"
            onClick={onCancel}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              background: '#ffffff',
              color: '#475569',
              border: '1px solid #cbd5e1',
              padding: '7px 14px',
              borderRadius: 8,
              fontSize: 12.5,
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            <X size={14} />
            <span>បោះបង់</span>
          </button>
          <button
            type="button"
            onClick={onConfirm}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              background: '#0284c7',
              color: '#ffffff',
              border: 'none',
              padding: '7px 16px',
              borderRadius: 8,
              fontSize: 12.5,
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: '0 2px 6px rgba(2, 132, 199, 0.28)'
            }}
          >
            <Check size={15} />
            <span>បញ្ជាក់ប្ដូរ</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * ReportSectionDrawer (Focused Single-Section Editor with Real-Time Live Preview — PC & Mobile /mp):
 * - PC: Right-side dock drawer with NO dimming backdrop so the live A4 paper stays 100% bright, crisp,
 *       and scrollable side-by-side while typing! Wide tables dock on the right on >= 1280px screens too.
 * - Mobile: Split-screen Bottom Sheet (50vh default so the live document above stays bright & visible) —
 *           tap or swipe the existing top grab handle bar to expand/collapse (ZERO extra buttons!).
 */
export default function ReportSectionDrawer({
  isOpen = false,
  isMobile = false,
  sections = [],
  activeSectionId = null,
  onSelectSection,
  onSave,
  onCancel,
  theme = 'amber',
  headerHeight = 76,
  drawerWidthPx = null,
  hasUnsavedChanges = false,
  onDelete = null,
  deleteLabel = 'លុប',
  subtitle = null,
  children
}) {
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? (document.documentElement?.clientWidth || window.innerWidth) : 1440
  );
  const sheetSwipeStartYRef = useRef(null);
  const saveRef = useRef(onSave);
  const cancelRef = useRef(onCancel);

  useEffect(() => {
    saveRef.current = onSave;
    cancelRef.current = onCancel;
  }, [onSave, onCancel]);

  // Sync active drawer state into shared blank-click Auto-Save / Cancel registry
  useEffect(() => {
    ACTIVE_EDIT_SESSION.drawerOpen = Boolean(isOpen && activeSectionId);
    ACTIVE_EDIT_SESSION.hasUnsaved = Boolean(hasUnsavedChanges);
    ACTIVE_EDIT_SESSION.save = () => {
      if (typeof saveRef.current === 'function') saveRef.current();
    };
    ACTIVE_EDIT_SESSION.cancel = () => {
      if (typeof cancelRef.current === 'function') cancelRef.current();
    };
    if (!isOpen) {
      ACTIVE_EDIT_SESSION.drawerTouched = false;
    }
    return () => {
      ACTIVE_EDIT_SESSION.drawerOpen = false;
      ACTIVE_EDIT_SESSION.hasUnsaved = false;
      ACTIVE_EDIT_SESSION.drawerTouched = false;
      ACTIVE_EDIT_SESSION.save = null;
      ACTIVE_EDIT_SESSION.cancel = null;
    };
  }, [isOpen, activeSectionId, hasUnsavedChanges]);

  // Standalone drawer (when ReportEditModeBar is NOT mounted, e.g. SchoolClassroomAdminView / row modals)
  // still supports 1-click blank-space Auto-Save (if touched/edited) or Cancel (if untouched)!
  useEffect(() => {
    if (!isOpen || !activeSectionId) return undefined;

    let downWasBlank = false;
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e) => {
      if (ACTIVE_EDIT_SESSION.barMounted) return;
      if (e.button !== undefined && e.button !== 0) {
        downWasBlank = false;
        return;
      }
      downWasBlank = isBlankOutsideTarget(e.target);
      downX = e.clientX ?? 0;
      downY = e.clientY ?? 0;
    };

    const onClick = (e) => {
      if (ACTIVE_EDIT_SESSION.barMounted) return;
      if (!downWasBlank) return;
      downWasBlank = false;
      const dist = Math.hypot((e.clientX ?? 0) - downX, (e.clientY ?? 0) - downY);
      if (dist > 8) return;
      if (!isBlankOutsideTarget(e.target)) return;
      handleBlankOutsideDismiss();
    };

    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('click', onClick, false);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('click', onClick, false);
    };
  }, [isOpen, activeSectionId]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onResize = () =>
      setViewportWidth(document.documentElement?.clientWidth || window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (onCancel) onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onCancel]);

  // Mobile-only: reset expanded state when drawer closes so next open always starts in 50vh live-preview split
  useEffect(() => {
    if (!isOpen && mobileExpanded) {
      setMobileExpanded(false);
    }
  }, [isOpen, mobileExpanded]);

  // Mobile-only: add temporary scroll slack below the document while the 50vh bottom sheet is open
  // so even the bottom-most section (e.g. signatures) can scroll cleanly into the visible upper half above the drawer.
  useEffect(() => {
    if (!isMobile || !isOpen || !activeSectionId || typeof document === 'undefined') return undefined;
    const prevPaddingBottom = document.body.style.paddingBottom;
    document.body.style.paddingBottom = '58vh';
    return () => {
      document.body.style.paddingBottom = prevPaddingBottom;
    };
  }, [isMobile, isOpen, activeSectionId]);

  // Mobile-only: automatically scroll the active A4 paper section into the visible upper half above the 50vh edit drawer
  // whenever Edit Mode opens or the user navigates sections (< មុន / បន្ទាប់ > or taps a zone).
  useEffect(() => {
    if (!isMobile || !isOpen || !activeSectionId || mobileExpanded || typeof window === 'undefined' || typeof document === 'undefined') {
      return undefined;
    }

    const isVisibleInActivePanel = (el) => {
      if (!el || !el.isConnected) return false;
      if (el.closest('.agy-keepalive-hidden, .offscreen-print-container, .admin-a4-measure-probe')) return false;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return false;
      const cs = window.getComputedStyle(el);
      return cs.display !== 'none' && cs.visibility !== 'hidden';
    };

    const escapeAttrVal = (val) => {
      const str = String(val);
      if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
        return CSS.escape(str);
      }
      return str.replace(/["\\]/g, '\\$&');
    };

    const scrollTargetIntoUpperPreview = () => {
      const escapedId = escapeAttrVal(activeSectionId);
      const sectionMatches = Array.from(document.querySelectorAll(`[data-edit-section="${escapedId}"]`));
      let targetEl = sectionMatches.find(isVisibleInActivePanel) || null;

      if (!targetEl) {
        const activeZones = Array.from(document.querySelectorAll('.report-edit-zone[data-active="true"]'));
        targetEl = activeZones.find(isVisibleInActivePanel) || null;
      }

      if (!targetEl) {
        const papers = Array.from(document.querySelectorAll('.printable-document, .admin-a4-page-sheet'));
        targetEl = papers.find(isVisibleInActivePanel) || null;
      }

      if (!targetEl) return;

      const headerEl = document.querySelector('.monastic-app > header, header');
      const headerRect = headerEl && isVisibleInActivePanel(headerEl) ? headerEl.getBoundingClientRect() : null;
      const headerBottom = headerRect ? Math.max(0, headerRect.bottom) : Math.max(0, Math.round(headerHeight));

      const vh = window.innerHeight || document.documentElement?.clientHeight || 800;
      const drawerHeight = Math.min(vh * 0.5, Math.max(220, vh - headerBottom - 8));
      const visibleTop = headerBottom + 8;
      const visibleBottom = Math.max(visibleTop + 90, vh - drawerHeight - 8);
      const visibleHeight = visibleBottom - visibleTop;

      const rect = targetEl.getBoundingClientRect();
      const elTopDoc = window.scrollY + rect.top;
      const elHeight = rect.height;

      let targetScrollY;
      if (elHeight <= visibleHeight) {
        // Center the active section cleanly in the upper preview half above the drawer
        const desiredViewportTop = visibleTop + (visibleHeight - elHeight) / 2;
        targetScrollY = elTopDoc - desiredViewportTop;

        // If the section lives inside an A4 paper near the top, clamp up to the paper's top edge
        // so the upper preview shows the A4 paper cleanly instead of toolbar/chrome above it.
        const paperEl = targetEl.closest('.printable-document, .admin-a4-page-sheet');
        if (paperEl && isVisibleInActivePanel(paperEl)) {
          const paperTopDoc = window.scrollY + paperEl.getBoundingClientRect().top;
          const minPaperScrollY = paperTopDoc - (headerBottom + 6);
          const maxKeepSectionVisible = elTopDoc - visibleTop;
          if (targetScrollY < minPaperScrollY && minPaperScrollY <= maxKeepSectionVisible) {
            targetScrollY = minPaperScrollY;
          }
        }
      } else {
        // Tall section: align its top cleanly right below the sticky header
        targetScrollY = elTopDoc - (visibleTop + 4);
      }

      window.scrollTo({
        top: Math.max(0, Math.round(targetScrollY)),
        behavior: 'smooth'
      });
    };

    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(scrollTargetIntoUpperPreview);
    });
    const fallbackTimer = window.setTimeout(scrollTargetIntoUpperPreview, 140);

    return () => {
      window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
      window.clearTimeout(fallbackTimer);
    };
  }, [isMobile, isOpen, activeSectionId, mobileExpanded, headerHeight]);

  if (!isOpen || !activeSectionId) return null;

  const currentIdx = sections.findIndex(s => s.id === activeSectionId);
  const activeSec = currentIdx >= 0 ? sections[currentIdx] : null;
  if (!activeSec) return null;

  const prevSec = currentIdx > 0 ? sections[currentIdx - 1] : null;
  const nextSec = currentIdx >= 0 && currentIdx < sections.length - 1 ? sections[currentIdx + 1] : null;
  const isWide = !isMobile && Boolean(activeSec.wide);
  const useWideCenteredModal = isWide && viewportWidth < 1280;

  const isSky = theme === 'sky';
  const headerBg = isSky ? '#f0f9ff' : '#fffbeb';
  const headerBorder = isSky ? '#bae6fd' : '#fde68a';
  const headerText = isSky ? '#0c4a6e' : '#92400e';
  const safeHeaderHeight = Math.max(0, Math.round(headerHeight));

  const panelStyle = isMobile
    ? {
        position: 'fixed',
        left: 0,
        right: 0,
        bottom: 0,
        height: mobileExpanded ? `min(86vh, calc(100vh - ${safeHeaderHeight + 8}px))` : '50vh',
        maxHeight: `calc(100vh - ${safeHeaderHeight + 8}px)`,
        background: '#ffffff',
        borderRadius: '18px 18px 0 0',
        borderTop: `1.5px solid ${headerBorder}`,
        boxShadow: '0 -10px 30px rgba(15, 23, 42, 0.22)',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 95,
        overflow: 'hidden',
        transition: 'height 0.18s ease-out',
        animation: 'reportSheetSlideUp 0.18s ease-out'
      }
    : useWideCenteredModal
      ? {
          position: 'fixed',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: 'min(900px, 94vw)',
          maxHeight: '88vh',
          background: '#ffffff',
          borderRadius: 16,
          boxShadow: '0 22px 60px rgba(15, 23, 42, 0.34)',
          border: `1.5px solid ${headerBorder}`,
          display: 'flex',
          flexDirection: 'column',
          zIndex: 951,
          overflow: 'hidden'
        }
      : {
          position: 'fixed',
          top: safeHeaderHeight,
          right: 0,
          bottom: 0,
          width: drawerWidthPx || (isWide ? 'min(580px, 42vw)' : 'min(440px, 34vw)'),
          minWidth: isWide ? 440 : 340,
          background: '#ffffff',
          boxShadow: '-6px 4px 24px rgba(15, 23, 42, 0.14)',
          borderLeft: `1.5px solid ${headerBorder}`,
          display: 'flex',
          flexDirection: 'column',
          zIndex: 95,
          overflow: 'hidden',
          animation: 'reportDrawerSlideIn 0.18s ease-out'
        };

  return (
    <div
      className="no-print"
      data-report-section-drawer="true"
      role="dialog"
      aria-modal={useWideCenteredModal}
      aria-label={activeSec.label}
    >
      {/* Only show backdrop for narrow-screen centered wide modals; keep PC Side Drawer & Mobile Live Sheet backdrop-free so the paper stays 100% bright & live! */}
      {useWideCenteredModal && (
        <div
          onClick={() => {
            if ((hasUnsavedChanges || ACTIVE_EDIT_SESSION.drawerTouched) && onSave) {
              ACTIVE_EDIT_SESSION.drawerTouched = false;
              onSave();
              if (ACTIVE_EDIT_SESSION.barMounted && ACTIVE_EDIT_SESSION.closeEditMode) {
                ACTIVE_EDIT_SESSION.closeEditMode(true);
              }
            } else if (onCancel) {
              onCancel();
            }
          }}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.32)',
            zIndex: 950
          }}
        />
      )}

      {/* Focused Section Panel */}
      <form
        onInput={() => {
          ACTIVE_EDIT_SESSION.drawerTouched = true;
        }}
        onChange={() => {
          ACTIVE_EDIT_SESSION.drawerTouched = true;
        }}
        onSubmit={e => {
          e.preventDefault();
          ACTIVE_EDIT_SESSION.drawerTouched = false;
          if (onSave) onSave();
        }}
        style={panelStyle}
      >
        {/* Mobile grab handle: tap or swipe up/down to toggle 50vh Live Preview vs 86vh Full Sheet (ZERO extra buttons!) */}
        {isMobile && (
          <div
            onClick={() => setMobileExpanded(prev => !prev)}
            onTouchStart={e => {
              sheetSwipeStartYRef.current = e.touches?.[0]?.clientY ?? null;
            }}
            onTouchEnd={e => {
              const startY = sheetSwipeStartYRef.current;
              const endY = e.changedTouches?.[0]?.clientY ?? null;
              sheetSwipeStartYRef.current = null;
              if (startY !== null && endY !== null) {
                if (startY - endY > 28) setMobileExpanded(true);
                else if (endY - startY > 28) setMobileExpanded(false);
              }
            }}
            title="ប៉ះ ឬអូសឡើង/ចុះដើម្បីពង្រីក ឬបង្រួមមើលក្រដាសខាងលើ"
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 3,
              padding: '8px 0 4px',
              background: headerBg,
              cursor: 'pointer',
              userSelect: 'none'
            }}
          >
            <div style={{ width: 46, height: 4.5, borderRadius: 999, background: '#94a3b8' }} />
          </div>
        )}

        {/* Sticky Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 10,
            padding: isMobile ? '8px 14px 10px' : '14px 18px',
            background: headerBg,
            borderBottom: `1px solid ${headerBorder}`,
            flexShrink: 0
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 6,
                fontSize: 11,
                fontWeight: 700,
                color: '#64748b',
                marginBottom: 2
              }}
            >
              <span>
                {subtitle ||
                  (sections.length > 1
                    ? `កំពុងកែផ្នែកទី ${currentIdx + 1} / ${sections.length} • មើលផ្ទាល់លើក្រដាស`
                    : 'មើលផ្ទាល់លើក្រដាស')}
              </span>
              {hasUnsavedChanges && (
                <span
                  style={{
                    background: '#fef3c7',
                    color: '#b45309',
                    border: '1px solid #fcd34d',
                    borderRadius: 999,
                    padding: '0.5px 7px',
                    fontSize: 10.5,
                    fontWeight: 700
                  }}
                >
                  • មិនទាន់រក្សាទុក
                </span>
              )}
            </div>
            <h3
              className="font-moul"
              style={{
                margin: 0,
                fontSize: isMobile ? 13 : 14.5,
                color: headerText,
                lineHeight: 1.45
              }}
            >
              {activeSec.label}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="បិទ"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 32,
              height: 32,
              borderRadius: 8,
              background: '#ffffff',
              border: '1px solid #cbd5e1',
              color: '#475569',
              cursor: 'pointer',
              flexShrink: 0
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Scrollable Focused Body (flex column so single-field editors fill Drawer height cleanly) */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            padding: isMobile ? '10px 14px 14px' : '14px 16px',
            display: 'flex',
            flexDirection: 'column',
            WebkitOverflowScrolling: 'touch'
          }}
        >
          {children}
        </div>

        {/* Sticky Footer: Prev / Next Section + Cancel / Save */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
            padding: isMobile ? '9px 14px 12px' : '12px 18px',
            background: '#f8fafc',
            borderTop: '1px solid #e2e8f0',
            flexShrink: 0
          }}
        >
          {/* Left side: Prev / Next section steppers (multi-section) or optional Delete button (single-record) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {sections.length > 1 ? (
              <>
                <button
                  type="button"
                  disabled={!prevSec}
                  onClick={() => prevSec && onSelectSection(prevSec.id)}
                  title={prevSec ? `ផ្នែកមុន៖ ${prevSec.label}` : ''}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 3,
                    padding: '7px 10px',
                    borderRadius: 8,
                    fontSize: 12,
                    fontWeight: 700,
                    background: prevSec ? '#ffffff' : '#f1f5f9',
                    border: '1px solid #cbd5e1',
                    color: prevSec ? '#334155' : '#94a3b8',
                    cursor: prevSec ? 'pointer' : 'not-allowed'
                  }}
                >
                  <ChevronLeft size={14} />
                  <span>មុន</span>
                </button>
                <button
                  type="button"
                  disabled={!nextSec}
                  onClick={() => nextSec && onSelectSection(nextSec.id)}
                  title={nextSec ? `ផ្នែកបន្ទាប់៖ ${nextSec.label}` : ''}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 3,
                    padding: '7px 10px',
                    borderRadius: 8,
                    fontSize: 12,
                    fontWeight: 700,
                    background: nextSec ? '#ffffff' : '#f1f5f9',
                    border: '1px solid #cbd5e1',
                    color: nextSec ? '#334155' : '#94a3b8',
                    cursor: nextSec ? 'pointer' : 'not-allowed'
                  }}
                >
                  <span>បន្ទាប់</span>
                  <ChevronRight size={14} />
                </button>
              </>
            ) : onDelete ? (
              <button
                type="button"
                onClick={onDelete}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '7px 11px',
                  borderRadius: 8,
                  fontSize: 12.5,
                  fontWeight: 700,
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#dc2626',
                  cursor: 'pointer'
                }}
              >
                <Trash2 size={14} />
                <span>{deleteLabel}</span>
              </button>
            ) : null}
          </div>

          {/* Cancel / Save */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              onClick={onCancel}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                background: '#ffffff',
                color: '#475569',
                border: '1px solid #cbd5e1',
                padding: '7px 12px',
                borderRadius: 8,
                fontSize: 12.5,
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <X size={14} />
              <span>បោះបង់</span>
            </button>
            <button
              type="submit"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                background: '#15803d',
                color: '#ffffff',
                border: 'none',
                padding: '7px 16px',
                borderRadius: 8,
                fontSize: 12.5,
                fontWeight: 700,
                cursor: 'pointer',
                boxShadow: '0 2px 6px rgba(21, 128, 61, 0.25)'
              }}
            >
              <Check size={15} />
              <span>រក្សាទុក</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

