import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ZoomIn, X, RotateCcw, Move } from 'lucide-react';
import {
  BIRTH_CERT_TEMPLATE_BOXES,
  BIRTH_CERT_LANDSCAPE_TEMPLATE_BOXES,
  ENROLL_FORM_TEMPLATE_BOXES,
  getFieldProofMapping
} from '../utils/birthCertOcrEngine';

// Lightweight bounded image cache so switching inputs renders cropped proof strips in <1ms
const IMAGE_CACHE = new Map();
const MAX_IMAGE_CACHE = 32;

function loadCachedImage(url) {
  if (!url) return Promise.resolve(null);
  const hit = IMAGE_CACHE.get(url);
  if (hit) return hit;

  const promise = new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => {
      IMAGE_CACHE.delete(url);
      resolve(null);
    };
    img.src = url;
  });

  if (IMAGE_CACHE.size >= MAX_IMAGE_CACHE) {
    const oldestKey = IMAGE_CACHE.keys().next().value;
    if (oldestKey) IMAGE_CACHE.delete(oldestKey);
  }
  IMAGE_CACHE.set(url, promise);
  return promise;
}

const ZOOM_STEPS = [1, 1.35, 1.75];

function ProofStripCanvas({
  photoUrl,
  aiBox,
  isSingleLineField = false,
  portraitFallbackBox,
  landscapeFallbackBox,
  badgeLabel,
  badgeBg,
  badgeColor,
  showCaptionRow,
  minHeight,
  maxHeight,
  zoom,
  onOpenFull,
  onUserPanned
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const dragRef = useRef(null);
  const fitScaleRef = useRef(1);
  const [imgObj, setImgObj] = useState(null);
  const [containerW, setContainerW] = useState(356);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    let alive = true;
    loadCachedImage(photoUrl).then((loaded) => {
      if (alive) setImgObj(loaded);
    });
    return () => {
      alive = false;
    };
  }, [photoUrl]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;
    const syncW = () => {
      const w = Math.round(el.getBoundingClientRect().width);
      if (w > 40) setContainerW(w);
    };
    syncW();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(syncW);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Resolve exact box using Portrait vs Landscape detection when falling back to template zones
  const resolvedBox = useMemo(() => {
    if (aiBox) {
      // Runtime top-line guard for already-scanned cards if AI returned an overly tall strip on a single-line field
      if (isSingleLineField && aiBox[2] - aiBox[0] > 92) {
        const y0 = Math.max(0, aiBox[0] - 8);
        return [y0, aiBox[1], Math.min(1000, y0 + 76), aiBox[3]];
      }
      return aiBox;
    }
    const natW = imgObj?.naturalWidth || imgObj?.width || 0;
    const natH = imgObj?.naturalHeight || imgObj?.height || 0;
    const isLandscape = natW > 0 && natH > 0 && natW > natH * 1.05;
    if (isLandscape && landscapeFallbackBox) return landscapeFallbackBox;
    return portraitFallbackBox || landscapeFallbackBox || null;
  }, [aiBox, isSingleLineField, imgObj, portraitFallbackBox, landscapeFallbackBox]);

  // Smooth PC mouse-wheel vertical nudge over the proof canvas (prevents page scroll)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const onWheel = (e) => {
      e.preventDefault();
      const scale = fitScaleRef.current || 1;
      const dy = (e.deltaY * 0.45) / scale;
      const dx = (e.deltaX * 0.45) / scale;
      onUserPanned?.();
      setPan((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [onUserPanned]);

  // Dynamic strip height matching the real box aspect ratio so 2-line cells (e.g. Father/Mother address)
  // render large & readable without squishing horizontally or clipping bottom lines
  const dynamicHeight = useMemo(() => {
    const natW = imgObj?.naturalWidth || imgObj?.width || 1200;
    const natH = imgObj?.naturalHeight || imgObj?.height || 1600;
    if (!resolvedBox) return minHeight;
    const [y0, x0, y1, x1] = resolvedBox;
    const bw = Math.max(24, ((x1 - x0) / 1000) * natW);
    const bh = Math.max(16, ((y1 - y0) / 1000) * natH);
    const aspect = bw / bh;
    const ideal = Math.round(containerW / Math.max(1.85, aspect));
    return Math.max(minHeight, Math.min(maxHeight, ideal));
  }, [imgObj, resolvedBox, containerW, minHeight, maxHeight]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !imgObj || !resolvedBox) return;
    const natW = imgObj.naturalWidth || imgObj.width;
    const natH = imgObj.naturalHeight || imgObj.height;
    if (!natW || !natH) return;

    const cssW = Math.max(120, containerW);
    const cssH = dynamicHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const [y0, x0, y1, x1] = resolvedBox;
    const bx = (x0 / 1000) * natW;
    const by = (y0 / 1000) * natH;
    const bw = Math.max(24, ((x1 - x0) / 1000) * natW);
    const bh = Math.max(16, ((y1 - y0) / 1000) * natH);

    // Always fit the full target box without clipping top/bottom/left/right, then apply user zoom
    const baseFit = Math.min(cssW / bw, cssH / bh);
    const effScale = Math.max(0.05, baseFit * zoom);
    fitScaleRef.current = effScale;

    const viewW = Math.min(natW, cssW / effScale);
    const viewH = Math.min(natH, cssH / effScale);

    const rawCenterX = bx + bw / 2 + pan.x;
    const rawCenterY = by + bh / 2 + pan.y;
    const halfW = viewW / 2;
    const halfH = viewH / 2;
    const cx = Math.max(halfW, Math.min(natW - halfW, rawCenterX));
    const cy = Math.max(halfH, Math.min(natH - halfH, rawCenterY));

    const sx = Math.max(0, cx - halfW);
    const sy = Math.max(0, cy - halfH);

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, cssW, cssH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if ('filter' in ctx) {
      ctx.filter = 'contrast(1.12)';
    }
    ctx.drawImage(imgObj, sx, sy, viewW, viewH, 0, 0, cssW, cssH);
    if ('filter' in ctx) {
      ctx.filter = 'none';
    }

    // Soft side spotlight mask when centered (pan === 0) so neighbor columns (e.g. Mother column while
    // editing Father) stay subtly dimmed instead of distracting the eye; fades cleanly on drag-pan!
    if (pan.x === 0 && pan.y === 0) {
      const rx = ((bx - sx) / viewW) * cssW;
      const rw = (bw / viewW) * cssW;
      const leftMaskW = Math.max(0, Math.floor(rx));
      const rightEdge = Math.min(cssW, Math.ceil(rx + rw));
      const rightMaskW = Math.max(0, cssW - rightEdge);

      if (leftMaskW > 6 || rightMaskW > 6) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
        if (leftMaskW > 0) ctx.fillRect(0, 0, leftMaskW, cssH);
        if (rightMaskW > 0) ctx.fillRect(rightEdge, 0, rightMaskW, cssH);

        ctx.strokeStyle = 'rgba(2, 132, 199, 0.72)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(leftMaskW + 0.75, 0.75, Math.max(10, rightEdge - leftMaskW - 1.5), cssH - 1.5);
      }
    }

    ctx.restore();
  }, [imgObj, resolvedBox, containerW, dynamicHeight, zoom, pan.x, pan.y]);

  const handlePointerDown = (e) => {
    e.preventDefault();
    if (e.currentTarget.setPointerCapture) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
    setIsDragging(true);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origPanX: pan.x,
      origPanY: pan.y
    };
  };

  const handlePointerMove = (e) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const scale = fitScaleRef.current || 1;
    const dx = (d.startX - e.clientX) / scale;
    const dy = (d.startY - e.clientY) / scale;
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
      onUserPanned?.();
    }
    setPan({ x: d.origPanX + dx, y: d.origPanY + dy });
  };

  const handlePointerUp = (e) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
      setIsDragging(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {showCaptionRow && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, padding: '0 1px' }}>
          <span
            style={{
              padding: '0.5px 6px',
              borderRadius: 4,
              background: badgeBg,
              color: badgeColor,
              fontSize: 9.6,
              fontWeight: 800,
              lineHeight: 1.35
            }}
          >
            {badgeLabel}
          </span>
          {onOpenFull && (
            <button
              type="button"
              title="មើលសន្លឹកពេញ"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.stopPropagation();
                onOpenFull();
              }}
              style={{
                height: 18,
                padding: '0 5px',
                borderRadius: 4,
                border: '1px solid #cbd5e1',
                background: '#f8fafc',
                color: '#334155',
                fontSize: 9.6,
                fontWeight: 700,
                fontFamily: 'inherit',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3,
                cursor: 'pointer'
              }}
            >
              <ZoomIn size={10} /> ពេញ
            </button>
          )}
        </div>
      )}

      <div
        ref={containerRef}
        style={{
          position: 'relative',
          width: '100%',
          height: dynamicHeight,
          borderRadius: 7,
          overflow: 'hidden',
          border: '1px solid #cbd5e1',
          background: '#f8fafc',
          userSelect: 'none'
        }}
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{
            width: '100%',
            height: '100%',
            display: 'block',
            cursor: isDragging ? 'grabbing' : 'grab',
            touchAction: 'none'
          }}
        />
      </div>
    </div>
  );
}

/**
 * Field-Focused Source Proof Loupe (PC Floating Popover + Mobile Visual-Viewport Top Bar).
 * Supports both Portrait & Landscape sheets, dynamic unclipped height for 2-line cells,
 * column spotlight masking, unobstructed captions, and 60fps drag-pan + zoom.
 */
export default function FieldProofLoupe({
  activeProof, // { itemId, fieldKey, anchorEl } | null
  birthPhotoUrl = '',
  enrollPhotoUrl = '',
  fieldBoxes = null,
  isMobile = false,
  onClose,
  onOpenFullZoom
}) {
  const fieldKey = activeProof?.fieldKey || '';
  const itemId = activeProof?.itemId || '';
  const anchorEl = activeProof?.anchorEl || null;
  const scopeKey = `${itemId}::${fieldKey}`;
  const [viewState, setViewState] = useState({ scopeKey: '', zoomIdx: 0, resetNonce: 0, hasPanned: false });
  const [layoutPos, setLayoutPos] = useState(null);

  const zoomIdx = viewState.scopeKey === scopeKey ? viewState.zoomIdx : 0;
  const resetNonce = viewState.scopeKey === scopeKey ? viewState.resetNonce : 0;
  const hasPanned = viewState.scopeKey === scopeKey ? viewState.hasPanned : false;
  const mapping = useMemo(() => getFieldProofMapping(fieldKey), [fieldKey]);

  const strips = useMemo(() => {
    if (!mapping) return [];
    const list = [];
    if (mapping.birthZone && birthPhotoUrl) {
      const portraitFb = BIRTH_CERT_TEMPLATE_BOXES[mapping.birthZone] || null;
      const landscapeFb = BIRTH_CERT_LANDSCAPE_TEMPLATE_BOXES[mapping.birthZone] || portraitFb;
      const aiBox = fieldBoxes?.birth?.[mapping.birthZone] || null;
      if (aiBox || portraitFb) {
        list.push({
          slot: 'birth',
          photoUrl: birthPhotoUrl,
          aiBox,
          portraitFallbackBox: portraitFb,
          landscapeFallbackBox: landscapeFb,
          badgeLabel: 'សំបុត្រកំណើត',
          badgeBg: '#fef3c7',
          badgeColor: '#92400e'
        });
      }
    }
    if (mapping.enrollZone && enrollPhotoUrl) {
      const portraitFb =
        ENROLL_FORM_TEMPLATE_BOXES[mapping.enrollZone] ||
        (mapping.enrollFallbackZone ? ENROLL_FORM_TEMPLATE_BOXES[mapping.enrollFallbackZone] : null);
      const aiBox =
        fieldBoxes?.enroll?.[mapping.enrollZone] ||
        (mapping.enrollFallbackZone ? fieldBoxes?.enroll?.[mapping.enrollFallbackZone] : null) ||
        null;
      if (aiBox || portraitFb) {
        list.push({
          slot: 'enroll',
          photoUrl: enrollPhotoUrl,
          aiBox,
          isSingleLineField: mapping.enrollZone !== 'birthplace' && mapping.enrollZone !== 'phones',
          portraitFallbackBox: portraitFb,
          landscapeFallbackBox: portraitFb,
          badgeLabel: 'ពាក្យចូលរៀន',
          badgeBg: '#ccfbf1',
          badgeColor: '#115e59'
        });
      }
    }
    return list;
  }, [mapping, birthPhotoUrl, enrollPhotoUrl, fieldBoxes]);

  const isSingleStrip = strips.length === 1;
  const stripMinH = isMobile ? (isSingleStrip ? 78 : 54) : (isSingleStrip ? 88 : 62);
  const stripMaxH = isMobile ? (isSingleStrip ? 114 : 76) : (isSingleStrip ? 132 : 88);

  // Escape key dismiss
  useEffect(() => {
    if (!activeProof || strips.length === 0) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeProof, strips.length, onClose]);

  // Live anchor positioning (PC: above/below focused input; Mobile: visualViewport top bar above keyboard)
  useEffect(() => {
    if (!activeProof || strips.length === 0) {
      return undefined;
    }

    let rafId = 0;
    const computePosition = () => {
      if (isMobile) {
        const vv = window.visualViewport;
        const offsetTop = vv ? Math.max(0, Math.round(vv.offsetTop)) : 0;
        const vw = vv ? Math.round(vv.width) : window.innerWidth;
        const offsetLeft = vv ? Math.round(vv.offsetLeft) : 0;
        setLayoutPos({
          scopeKey,
          top: offsetTop + 6,
          left: offsetLeft + 8,
          width: Math.max(240, vw - 16),
          flipUp: false
        });
        return;
      }

      if (!anchorEl || !document.body.contains(anchorEl)) {
        setLayoutPos(null);
        return;
      }
      const rect = anchorEl.getBoundingClientRect();
      const vw = window.innerWidth;
      const popW = Math.min(410, Math.max(300, vw - 24));
      const estH = 38 + strips.length * (stripMaxH + 20) + 12;
      const placeAbove = rect.top >= estH + 12;
      const left = Math.max(12, Math.min(vw - popW - 12, Math.round(rect.left)));
      const top = placeAbove ? Math.round(rect.top - 7) : Math.round(rect.bottom + 7);

      setLayoutPos({
        scopeKey,
        top,
        left,
        width: popW,
        flipUp: placeAbove
      });
    };

    const schedule = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(computePosition);
    };

    schedule();
    window.addEventListener('scroll', schedule, true);
    window.addEventListener('resize', schedule);
    window.visualViewport?.addEventListener('resize', schedule);
    window.visualViewport?.addEventListener('scroll', schedule);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', schedule, true);
      window.removeEventListener('resize', schedule);
      window.visualViewport?.removeEventListener('resize', schedule);
      window.visualViewport?.removeEventListener('scroll', schedule);
    };
  }, [activeProof, anchorEl, isMobile, strips.length, stripMaxH, scopeKey]);

  const activePos = layoutPos && layoutPos.scopeKey === scopeKey ? layoutPos : null;
  if (!activeProof || !mapping || strips.length === 0 || !activePos || typeof document === 'undefined') {
    return null;
  }

  const zoom = ZOOM_STEPS[zoomIdx] || 1;
  const zoomLabel = zoom === 1 ? '1×' : `${zoom.toFixed(1)}×`;
  const singleStrip = isSingleStrip ? strips[0] : null;

  return createPortal(
    <div
      className="no-print"
      onMouseDown={(e) => {
        e.preventDefault();
      }}
      style={{
        position: 'fixed',
        top: activePos.top,
        left: activePos.left,
        width: activePos.width,
        transform: activePos.flipUp ? 'translateY(-100%)' : 'none',
        zIndex: 2650,
        background: 'rgba(255, 255, 255, 0.98)',
        border: '1.5px solid #0284c7',
        borderRadius: 11,
        boxShadow: '0 14px 36px rgba(15, 23, 42, 0.26)',
        padding: '6px 7px 7px',
        display: 'flex',
        flexDirection: 'column',
        gap: 5,
        boxSizing: 'border-box',
        fontFamily: "'Kantumruy Pro', 'Khmer OS Siemreap', sans-serif"
      }}
    >
      {/* Compact 1-row header (never covers image pixels) */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
          <span
            style={{
              fontSize: 11,
              fontWeight: 800,
              color: '#0369a1',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
          >
            {mapping.label}
          </span>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 2,
              fontSize: 9.5,
              color: '#64748b',
              whiteSpace: 'nowrap'
            }}
          >
            <Move size={9.5} /> អូស
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
          {(hasPanned || zoomIdx > 0) && (
            <button
              type="button"
              title="ត្រឡប់ទីតាំងដើម"
              onClick={() => {
                setViewState((prev) => ({
                  scopeKey,
                  zoomIdx: 0,
                  hasPanned: false,
                  resetNonce: (prev.scopeKey === scopeKey ? prev.resetNonce : 0) + 1
                }));
              }}
              style={{
                height: 21,
                padding: '0 5px',
                borderRadius: 5,
                border: '1px solid #cbd5e1',
                background: '#f8fafc',
                color: '#475569',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer'
              }}
            >
              <RotateCcw size={10.5} />
            </button>
          )}
          <button
            type="button"
            title="ពង្រីកបន្ថែម"
            onClick={() =>
              setViewState((prev) => ({
                scopeKey,
                zoomIdx: ((prev.scopeKey === scopeKey ? prev.zoomIdx : 0) + 1) % ZOOM_STEPS.length,
                resetNonce: prev.scopeKey === scopeKey ? prev.resetNonce : 0,
                hasPanned: prev.scopeKey === scopeKey ? prev.hasPanned : false
              }))
            }
            style={{
              height: 21,
              padding: '0 6px',
              borderRadius: 5,
              border: '1px solid #bae6fd',
              background: zoomIdx > 0 ? '#0284c7' : '#f0f9ff',
              color: zoomIdx > 0 ? '#ffffff' : '#0369a1',
              fontSize: 10.2,
              fontWeight: 800,
              fontFamily: 'inherit',
              cursor: 'pointer'
            }}
          >
            {zoomLabel}
          </button>
          {singleStrip && onOpenFullZoom && (
            <button
              type="button"
              title="មើលសន្លឹកពេញ"
              onClick={() => onOpenFullZoom(itemId, singleStrip.slot)}
              style={{
                width: 21,
                height: 21,
                borderRadius: 5,
                border: '1px solid #cbd5e1',
                background: '#f8fafc',
                color: '#334155',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                padding: 0
              }}
            >
              <ZoomIn size={11.5} />
            </button>
          )}
          <button
            type="button"
            title="បិទ"
            onClick={() => onClose?.()}
            style={{
              width: 21,
              height: 21,
              borderRadius: 5,
              border: '1px solid #e2e8f0',
              background: '#f8fafc',
              color: '#475569',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              padding: 0
            }}
          >
            <X size={11.5} />
          </button>
        </div>
      </div>

      {/* 1 or 2 crisp cropped strips (unobstructed photo surface) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {strips.map((strip) => (
          <ProofStripCanvas
            key={`${itemId}-${fieldKey}-${strip.slot}-${resetNonce}`}
            photoUrl={strip.photoUrl}
            aiBox={strip.aiBox}
            isSingleLineField={Boolean(strip.isSingleLineField)}
            portraitFallbackBox={strip.portraitFallbackBox}
            landscapeFallbackBox={strip.landscapeFallbackBox}
            badgeLabel={strip.badgeLabel}
            badgeBg={strip.badgeBg}
            badgeColor={strip.badgeColor}
            showCaptionRow={!isSingleStrip}
            minHeight={stripMinH}
            maxHeight={stripMaxH}
            zoom={zoom}
            onUserPanned={() =>
              setViewState((prev) => ({
                scopeKey,
                zoomIdx: prev.scopeKey === scopeKey ? prev.zoomIdx : 0,
                resetNonce: prev.scopeKey === scopeKey ? prev.resetNonce : 0,
                hasPanned: true
              }))
            }
            onOpenFull={
              !isSingleStrip && onOpenFullZoom
                ? () => onOpenFullZoom(itemId, strip.slot)
                : null
            }
          />
        ))}
      </div>
    </div>,
    document.body
  );
}
