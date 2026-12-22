import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Check,
  RotateCcw,
  Sparkles,
  ZoomIn,
  Maximize2,
  Move,
  Loader2,
  AlertCircle
} from 'lucide-react';
import {
  PORTRAIT_ASPECT_RATIO,
  DEFAULT_ENROLL_PORTRAIT_BOX,
  loadCorsSafeImage,
  detectPortraitBoxFromImageElement,
  renderPortrait4x6FromImageElement,
  sanitizePortraitPhotoBox
} from '../utils/portraitCropUtils';
import { detectEnrollPortraitBoxWithAi } from '../utils/birthCertOcrEngine';

/**
 * Clamp a normalized [y0, x0, y1, x1] (0..1000) box while preserving exact 4x6 pixel ratio
 * relative to the source document's natural dimensions (`natW`, `natH`).
 */
function fitBoxToPortraitRatio(box, natW, natH) {
  if (!Array.isArray(box) || box.length !== 4 || !natW || !natH) {
    return [...DEFAULT_ENROLL_PORTRAIT_BOX];
  }
  const [y0, x0, y1, x1] = box;
  const pxW = Math.max(24, ((x1 - x0) / 1000) * natW);
  const pxH = Math.max(30, ((y1 - y0) / 1000) * natH);
  const cx = ((x0 + x1) / 2000) * natW;
  const cy = ((y0 + y1) / 2000) * natH;

  let targetPxW = pxW;
  let targetPxH = pxH;
  if (pxW / pxH > PORTRAIT_ASPECT_RATIO) {
    targetPxW = pxH * PORTRAIT_ASPECT_RATIO;
  } else {
    targetPxH = pxW / PORTRAIT_ASPECT_RATIO;
  }

  // Clamp inside image bounds
  const maxScale = Math.min(1, natW / targetPxW, natH / targetPxH);
  targetPxW *= maxScale;
  targetPxH *= maxScale;

  let sx = cx - targetPxW / 2;
  let sy = cy - targetPxH / 2;
  sx = Math.max(0, Math.min(natW - targetPxW, sx));
  sy = Math.max(0, Math.min(natH - targetPxH, sy));

  return [
    Math.round((sy / natH) * 1000),
    Math.round((sx / natW) * 1000),
    Math.round(((sy + targetPxH) / natH) * 1000),
    Math.round(((sx + targetPxW) / natW) * 1000)
  ];
}

function computeFocusWindow(box) {
  const [y0, x0, y1, x1] = Array.isArray(box) && box.length === 4 ? box : DEFAULT_ENROLL_PORTRAIT_BOX;
  const bw = Math.max(100, x1 - x0);
  const bh = Math.max(100, y1 - y0);
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const winW = Math.min(1000, Math.max(460, bw * 2.9));
  const winH = Math.min(1000, Math.max(380, bh * 2.7));
  let vx0 = Math.round(cx - winW / 2);
  let vy0 = Math.round(cy - winH / 2);
  if (vx0 < 0) vx0 = 0;
  if (vy0 < 0) vy0 = 0;
  if (vx0 + winW > 1000) vx0 = Math.max(0, Math.round(1000 - winW));
  if (vy0 + winH > 1000) vy0 = Math.max(0, Math.round(1000 - winH));
  return {
    vx0,
    vy0,
    vx1: Math.min(1000, Math.round(vx0 + winW)),
    vy1: Math.min(1000, Math.round(vy0 + winH))
  };
}

/**
 * Interactive 4x6 Portrait Cropper Modal (PC Mouse + Mobile Touch — `/mp`):
 * - Lets Admin crop or refine a student's 4x6 ID portrait directly from their Enrollment Form
 * - Supports zoomed top-right focus view vs full-page view, drag-to-move, 4-corner locked-ratio resize,
 *   fine tilt correction (-15°..+15°), live 4x6 studio preview, and 1-click Auto/AI re-detect.
 */
export default function PortraitCropModal({
  isOpen,
  sourceUrl = '',
  initialBox = null,
  studentName = '',
  isMobile = false,
  busy = false,
  onClose,
  onConfirm // ({ dataUrl, box, tiltDeg }) => void | Promise<void>
}) {
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [imgMeta, setImgMeta] = useState(null); // { width, height }
  const [box, setBox] = useState(() => [...DEFAULT_ENROLL_PORTRAIT_BOX]);
  const [tiltDeg, setTiltDeg] = useState(0);
  const [zoomedView, setZoomedView] = useState(true);
  const [focusWin, setFocusWin] = useState(() => computeFocusWindow(DEFAULT_ENROLL_PORTRAIT_BOX));
  const [previewDataUrl, setPreviewDataUrl] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [statusHint, setStatusHint] = useState('');
  const [confirming, setConfirming] = useState(false);

  const loadedRef = useRef(null);
  const stageCanvasRef = useRef(null);
  const stageWrapRef = useRef(null);
  const dragRef = useRef(null);

  const cleanupLoaded = useCallback(() => {
    if (loadedRef.current?.cleanup) {
      loadedRef.current.cleanup();
    }
    loadedRef.current = null;
  }, []);

  // Load source enrollment document CORS-safely & initialize smart crop box
  useEffect(() => {
    if (!isOpen || !sourceUrl) {
      cleanupLoaded();
      setImgMeta(null);
      setPreviewDataUrl('');
      setLoadError('');
      setStatusHint('');
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
    setLoadError('');
    setStatusHint('');
    setTiltDeg(0);
    setZoomedView(true);

    (async () => {
      const loaded = await loadCorsSafeImage(sourceUrl);
      if (cancelled) {
        loaded?.cleanup?.();
        return;
      }
      if (!loaded || !loaded.width || !loaded.height) {
        setLoadError('មិនអាចផ្ទុករូបពាក្យសុំចូលរៀនសម្រាប់កាត់បានទេ — សូមពិនិត្យអ៊ីនធឺណិត ឬសាកម្ដងទៀត!');
        setLoading(false);
        return;
      }

      cleanupLoaded();
      loadedRef.current = loaded;
      setImgMeta({ width: loaded.width, height: loaded.height });

      const cleanInit = sanitizePortraitPhotoBox(initialBox);
      let startBox = cleanInit;
      let detectedHint = '';
      if (!startBox) {
        const localHit = detectPortraitBoxFromImageElement(loaded.img, loaded.width, loaded.height);
        if (localHit?.box) {
          startBox = localHit.box;
          detectedHint = 'រកឃើញទីតាំងរូប ៤×៦ ដោយស្វ័យប្រវត្តិ ✓ (អាចអូសកែស៊ុមបន្ថែមបាន)';
        } else {
          startBox = [...DEFAULT_ENROLL_PORTRAIT_BOX];
          detectedHint = 'សូមអូសស៊ុមពណ៌បៃតងឱ្យចំរូប ៤×៦ ឬចុច «✨ AI រករូប»';
        }
      } else {
        detectedHint = 'អាចអូសស៊ុម • ពង្រីកជ្រុង • ឬតម្រង់ភាពវៀចបានតាមចិត្ត';
      }

      const fitted = fitBoxToPortraitRatio(startBox, loaded.width, loaded.height);
      setBox(fitted);
      setFocusWin(computeFocusWindow(fitted));
      setStatusHint(detectedHint);
      setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, sourceUrl, initialBox, cleanupLoaded]);

  useEffect(() => () => cleanupLoaded(), [cleanupLoaded]);

  // Active viewport bounds in normalized 0..1000 coords
  const activeView = useMemo(
    () => (zoomedView ? focusWin : { vx0: 0, vy0: 0, vx1: 1000, vy1: 1000 }),
    [zoomedView, focusWin]
  );

  // Draw the source image viewport onto the interactive stage canvas
  useEffect(() => {
    const canvas = stageCanvasRef.current;
    const loaded = loadedRef.current;
    if (!isOpen || !canvas || !loaded?.img || !imgMeta) return;

    const { img, width: natW, height: natH } = loaded;
    const sx = (activeView.vx0 / 1000) * natW;
    const sy = (activeView.vy0 / 1000) * natH;
    const sw = Math.max(10, ((activeView.vx1 - activeView.vx0) / 1000) * natW);
    const sh = Math.max(10, ((activeView.vy1 - activeView.vy0) / 1000) * natH);

    const maxDrawW = isMobile ? 640 : 880;
    const drawW = Math.min(maxDrawW, Math.max(360, Math.round(sw)));
    const drawH = Math.max(240, Math.round((sh / sw) * drawW));

    canvas.width = drawW;
    canvas.height = drawH;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, drawW, drawH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, drawW, drawH);
  }, [isOpen, imgMeta, activeView, isMobile]);

  // Update crisp live 4x6 portrait preview smoothly on every box or tilt change
  useEffect(() => {
    const loaded = loadedRef.current;
    if (!isOpen || !loaded?.img || !imgMeta) return undefined;
    const raf = requestAnimationFrame(() => {
      const url = renderPortrait4x6FromImageElement(loaded.img, loaded.width, loaded.height, box, {
        tiltDeg,
        targetWidth: 260,
        targetHeight: 320,
        quality: 0.86
      });
      setPreviewDataUrl(url);
    });
    return () => cancelAnimationFrame(raf);
  }, [isOpen, imgMeta, box, tiltDeg]);

  // Escape key closes modal on PC
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape' && !confirming && !busy) {
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, confirming, busy, onClose]);

  if (!isOpen) return null;

  // Box overlay position in percentages relative to the active viewport
  const viewSpanX = Math.max(1, activeView.vx1 - activeView.vx0);
  const viewSpanY = Math.max(1, activeView.vy1 - activeView.vy0);
  const boxLeftPct = ((box[1] - activeView.vx0) / viewSpanX) * 100;
  const boxTopPct = ((box[0] - activeView.vy0) / viewSpanY) * 100;
  const boxWidthPct = ((box[3] - box[1]) / viewSpanX) * 100;
  const boxHeightPct = ((box[2] - box[0]) / viewSpanY) * 100;

  const beginDrag = (mode, e) => {
    if (!stageWrapRef.current || !imgMeta) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = stageWrapRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = {
      mode, // 'move' | 'nw' | 'ne' | 'sw' | 'se'
      startX: e.clientX,
      startY: e.clientY,
      startBox: [...box],
      rectW: rect.width,
      rectH: rect.height
    };
  };

  const handlePointerMove = (e) => {
    const drag = dragRef.current;
    if (!drag || !imgMeta) return;
    e.preventDefault();

    const dxNorm = ((e.clientX - drag.startX) / drag.rectW) * viewSpanX;
    const dyNorm = ((e.clientY - drag.startY) / drag.rectH) * viewSpanY;
    const [sy0, sx0, sy1, sx1] = drag.startBox;
    const origW = sx1 - sx0;
    const origH = sy1 - sy0;

    if (drag.mode === 'move') {
      const nx0 = Math.max(0, Math.min(1000 - origW, sx0 + dxNorm));
      const ny0 = Math.max(0, Math.min(1000 - origH, sy0 + dyNorm));
      setBox([
        Math.round(ny0),
        Math.round(nx0),
        Math.round(ny0 + origH),
        Math.round(nx0 + origW)
      ]);
      return;
    }

    // Locked-ratio corner resize preserving exact 4x6 pixel proportions on the source document
    const normRatioWOverH = PORTRAIT_ASPECT_RATIO * (imgMeta.height / imgMeta.width);
    const minH = 52;
    const maxH = 520;

    let anchorX = sx0;
    let anchorY = sy0;
    let dirX = 1;
    let dirY = 1;
    if (drag.mode === 'nw') {
      anchorX = sx1;
      anchorY = sy1;
      dirX = -1;
      dirY = -1;
    } else if (drag.mode === 'ne') {
      anchorX = sx0;
      anchorY = sy1;
      dirX = 1;
      dirY = -1;
    } else if (drag.mode === 'sw') {
      anchorX = sx1;
      anchorY = sy0;
      dirX = -1;
      dirY = 1;
    }

    const rawW = origW + dxNorm * dirX;
    const rawH = origH + dyNorm * dirY;
    let nextH = Math.max(minH, Math.min(maxH, (rawH + rawW / normRatioWOverH) / 2));
    let nextW = nextH * normRatioWOverH;

    // Clamp cleanly inside 0..1000 document bounds from the fixed anchor corner
    const availX = dirX > 0 ? 1000 - anchorX : anchorX;
    const availY = dirY > 0 ? 1000 - anchorY : anchorY;
    if (nextW > availX) {
      nextW = availX;
      nextH = nextW / normRatioWOverH;
    }
    if (nextH > availY) {
      nextH = availY;
      nextW = nextH * normRatioWOverH;
    }
    if (nextH < minH) return;

    const nx0 = dirX > 0 ? anchorX : anchorX - nextW;
    const nx1 = dirX > 0 ? anchorX + nextW : anchorX;
    const ny0 = dirY > 0 ? anchorY : anchorY - nextH;
    const ny1 = dirY > 0 ? anchorY + nextH : anchorY;

    setBox([Math.round(ny0), Math.round(nx0), Math.round(ny1), Math.round(nx1)]);
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  const handleScaleSlider = (scaleDelta) => {
    if (!imgMeta) return;
    const [y0, x0, y1, x1] = box;
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const normRatioWOverH = PORTRAIT_ASPECT_RATIO * (imgMeta.height / imgMeta.width);
    const curH = y1 - y0;
    const nextH = Math.max(52, Math.min(480, curH * scaleDelta));
    const nextW = nextH * normRatioWOverH;
    const nx0 = Math.max(0, Math.min(1000 - nextW, cx - nextW / 2));
    const ny0 = Math.max(0, Math.min(1000 - nextH, cy - nextH / 2));
    setBox([Math.round(ny0), Math.round(nx0), Math.round(ny0 + nextH), Math.round(nx0 + nextW)]);
  };

  const handleAutoDetect = async () => {
    const loaded = loadedRef.current;
    if (!loaded?.img || aiBusy) return;
    setAiBusy(true);
    setStatusHint('កំពុងឱ្យ AI ស្វែងរកគែមរូប ៤×៦ ឱ្យចំ...');
    try {
      const aiBox = await detectEnrollPortraitBoxWithAi(sourceUrl);
      if (aiBox) {
        const fitted = fitBoxToPortraitRatio(aiBox, loaded.width, loaded.height);
        setBox(fitted);
        setFocusWin(computeFocusWindow(fitted));
        setTiltDeg(0);
        setStatusHint('AI រកឃើញទីតាំងរូប ៤×៦ ច្បាស់លាស់ ✓');
        return;
      }
      const localHit = detectPortraitBoxFromImageElement(loaded.img, loaded.width, loaded.height);
      if (localHit?.box) {
        const fitted = fitBoxToPortraitRatio(localHit.box, loaded.width, loaded.height);
        setBox(fitted);
        setFocusWin(computeFocusWindow(fitted));
        setTiltDeg(0);
        setStatusHint('រកឃើញទីតាំងរូប ៤×៦ ដោយស្វ័យប្រវត្តិ ✓');
      } else {
        setStatusHint('មិនឃើញរូប ៤×៦ លើក្រដាសទេ — បងអាចអូសស៊ុមដោយដៃបាន');
      }
    } finally {
      setAiBusy(false);
    }
  };

  const handleReset = () => {
    const loaded = loadedRef.current;
    if (!loaded?.img) return;
    const base = sanitizePortraitPhotoBox(initialBox) ||
      detectPortraitBoxFromImageElement(loaded.img, loaded.width, loaded.height)?.box ||
      DEFAULT_ENROLL_PORTRAIT_BOX;
    const fitted = fitBoxToPortraitRatio(base, loaded.width, loaded.height);
    setBox(fitted);
    setFocusWin(computeFocusWindow(fitted));
    setTiltDeg(0);
  };

  const handleConfirm = async () => {
    const loaded = loadedRef.current;
    if (!loaded?.img || confirming || busy) return;
    setConfirming(true);
    try {
      const finalDataUrl = renderPortrait4x6FromImageElement(
        loaded.img,
        loaded.width,
        loaded.height,
        box,
        { tiltDeg, quality: 0.9 }
      );
      if (!finalDataUrl) {
        setLoadError('មិនអាចកាត់រូបភាព ៤×៦ បានទេ សូមសាកម្ដងទៀត!');
        return;
      }
      await onConfirm?.({ dataUrl: finalDataUrl, box, tiltDeg });
    } finally {
      setConfirming(false);
    }
  };

  const handleSize = isMobile ? 22 : 16;

  return createPortal(
    <div
      onClick={() => !confirming && !busy && onClose?.()}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 2600,
        background: 'rgba(15, 23, 42, 0.84)',
        backdropFilter: 'blur(3px)',
        display: 'flex',
        alignItems: isMobile ? 'stretch' : 'center',
        justifyContent: 'center',
        padding: isMobile ? 0 : 16
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: isMobile ? '100%' : 860,
          maxHeight: isMobile ? '100dvh' : '92vh',
          background: '#ffffff',
          borderRadius: isMobile ? 0 : 18,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 24px 60px rgba(15, 23, 42, 0.45)'
        }}
      >
        {/* Top Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            padding: isMobile ? '11px 12px' : '12px 18px',
            background: 'linear-gradient(135deg, #0f766e 0%, #115e59 100%)',
            color: '#ffffff',
            flexShrink: 0
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: isMobile ? 14 : 15.2, fontWeight: 900, lineHeight: 1.25 }}>
              ✂️ កាត់រូប ៤×៦ ពីពាក្យសុំចូលរៀន
            </div>
            {studentName && (
              <div style={{ fontSize: 11.4, opacity: 0.9, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                សមណសិស្ស៖ {studentName}
              </div>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => {
                if (!zoomedView) setFocusWin(computeFocusWindow(box));
                setZoomedView((v) => !v);
              }}
              style={{
                height: 31,
                padding: '0 9px',
                borderRadius: 8,
                border: '1px solid rgba(255,255,255,0.3)',
                background: 'rgba(255,255,255,0.14)',
                color: '#ffffff',
                fontSize: 11.5,
                fontWeight: 700,
                fontFamily: 'inherit',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                cursor: 'pointer'
              }}
            >
              {zoomedView ? <Maximize2 size={13} /> : <ZoomIn size={13} />}
              {zoomedView ? 'ពេញទំព័រ' : 'ពង្រីករូប'}
            </button>
            <button
              type="button"
              disabled={confirming || busy}
              onClick={() => onClose?.()}
              style={{
                width: 32,
                height: 32,
                borderRadius: 9,
                border: 'none',
                background: 'rgba(255,255,255,0.16)',
                color: '#ffffff',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer'
              }}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Body: Stage + Live 4x6 Preview & Fine Controls */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            padding: isMobile ? 10 : 16,
            display: 'grid',
            gridTemplateColumns: isMobile ? '1fr' : '1.45fr 230px',
            gap: isMobile ? 10 : 16,
            alignItems: 'start',
            background: '#f8fafc'
          }}
        >
          {/* Left/Top: Interactive Crop Stage */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {statusHint && !loadError && (
              <div
                style={{
                  fontSize: 11.6,
                  fontWeight: 700,
                  color: '#0f766e',
                  background: '#f0fdfa',
                  border: '1px solid #99f6e4',
                  borderRadius: 9,
                  padding: '6px 10px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6
                }}
              >
                <Move size={13} style={{ flexShrink: 0 }} />
                <span>{statusHint}</span>
              </div>
            )}

            {loadError ? (
              <div
                style={{
                  padding: 20,
                  borderRadius: 12,
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#991b1b',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 13,
                  fontWeight: 700
                }}
              >
                <AlertCircle size={18} />
                <span>{loadError}</span>
              </div>
            ) : (
              <div
                style={{
                  position: 'relative',
                  width: '100%',
                  borderRadius: 12,
                  overflow: 'hidden',
                  background: '#0f172a',
                  border: '1.5px solid #cbd5e1',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minHeight: isMobile ? 240 : 340
                }}
              >
                {loading ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#e2e8f0', fontSize: 13, fontWeight: 700 }}>
                    <Loader2 size={18} className="animate-spin" /> កំពុងផ្ទុករូបពាក្យសុំចូលរៀន...
                  </div>
                ) : (
                  <div
                    ref={stageWrapRef}
                    onPointerMove={handlePointerMove}
                    onPointerUp={endDrag}
                    onPointerCancel={endDrag}
                    style={{
                      position: 'relative',
                      display: 'inline-block',
                      maxWidth: '100%',
                      maxHeight: isMobile ? '46dvh' : '58vh',
                      userSelect: 'none',
                      touchAction: 'none'
                    }}
                  >
                    <canvas
                      ref={stageCanvasRef}
                      style={{
                        display: 'block',
                        maxWidth: '100%',
                        maxHeight: isMobile ? '46dvh' : '58vh',
                        width: 'auto',
                        height: 'auto'
                      }}
                    />

                    {/* Interactive Draggable 4x6 Frame */}
                    <div
                      onPointerDown={(e) => beginDrag('move', e)}
                      style={{
                        position: 'absolute',
                        left: `${boxLeftPct}%`,
                        top: `${boxTopPct}%`,
                        width: `${boxWidthPct}%`,
                        height: `${boxHeightPct}%`,
                        border: '2.5px solid #10b981',
                        boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.52)',
                        cursor: 'move',
                        boxSizing: 'border-box',
                        touchAction: 'none'
                      }}
                    >
                      {/* Rule-of-thirds + head-guide lines */}
                      <div
                        style={{
                          position: 'absolute',
                          inset: 0,
                          pointerEvents: 'none',
                          borderTop: 'none',
                          backgroundImage:
                            'linear-gradient(to right, transparent 33%, rgba(255,255,255,0.35) 33.4%, transparent 33.8%, transparent 66%, rgba(255,255,255,0.35) 66.4%, transparent 66.8%), linear-gradient(to bottom, transparent 33%, rgba(255,255,255,0.35) 33.4%, transparent 33.8%, transparent 66%, rgba(255,255,255,0.35) 66.4%, transparent 66.8%)'
                        }}
                      />

                      {/* 4 Corner Resize Handles */}
                      {[
                        { key: 'nw', top: -handleSize / 2, left: -handleSize / 2, cursor: 'nwse-resize' },
                        { key: 'ne', top: -handleSize / 2, right: -handleSize / 2, cursor: 'nesw-resize' },
                        { key: 'sw', bottom: -handleSize / 2, left: -handleSize / 2, cursor: 'nesw-resize' },
                        { key: 'se', bottom: -handleSize / 2, right: -handleSize / 2, cursor: 'nwse-resize' }
                      ].map((h) => (
                        <div
                          key={h.key}
                          onPointerDown={(e) => beginDrag(h.key, e)}
                          style={{
                            position: 'absolute',
                            top: h.top,
                            bottom: h.bottom,
                            left: h.left,
                            right: h.right,
                            width: handleSize,
                            height: handleSize,
                            borderRadius: '50%',
                            background: '#ffffff',
                            border: '2.5px solid #059669',
                            boxShadow: '0 2px 6px rgba(0,0,0,0.35)',
                            cursor: h.cursor,
                            touchAction: 'none'
                          }}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Quick Action Strip under stage */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              <button
                type="button"
                disabled={loading || aiBusy || Boolean(loadError)}
                onClick={handleAutoDetect}
                style={{
                  height: 32,
                  padding: '0 10px',
                  borderRadius: 8,
                  border: '1px solid #5eead4',
                  background: '#f0fdfa',
                  color: '#0f766e',
                  fontSize: 11.8,
                  fontWeight: 800,
                  fontFamily: 'inherit',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  cursor: aiBusy ? 'wait' : 'pointer'
                }}
              >
                {aiBusy ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                AI រករូប Auto
              </button>
              <button
                type="button"
                disabled={loading || Boolean(loadError)}
                onClick={() => handleScaleSlider(0.9)}
                style={{
                  height: 32,
                  padding: '0 10px',
                  borderRadius: 8,
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#334155',
                  fontSize: 11.8,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: 'pointer'
                }}
              >
                + ពង្រីកជិត
              </button>
              <button
                type="button"
                disabled={loading || Boolean(loadError)}
                onClick={() => handleScaleSlider(1.12)}
                style={{
                  height: 32,
                  padding: '0 10px',
                  borderRadius: 8,
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#334155',
                  fontSize: 11.8,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: 'pointer'
                }}
              >
                − ថយឆ្ងាយ
              </button>
              <button
                type="button"
                disabled={loading || Boolean(loadError)}
                onClick={handleReset}
                style={{
                  height: 32,
                  padding: '0 10px',
                  borderRadius: 8,
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#475569',
                  fontSize: 11.8,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  cursor: 'pointer'
                }}
              >
                <RotateCcw size={12.5} /> ដូចដើម
              </button>
            </div>
          </div>

          {/* Right/Bottom: Live 4x6 Preview + Fine Tilt Control */}
          <div
            style={{
              background: '#ffffff',
              borderRadius: 14,
              border: '1px solid #e2e8f0',
              padding: isMobile ? 10 : 12,
              display: isMobile ? 'grid' : 'flex',
              gridTemplateColumns: isMobile ? '96px 1fr' : undefined,
              flexDirection: isMobile ? undefined : 'column',
              alignItems: 'center',
              gap: 10
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
              <div style={{ fontSize: 11.4, fontWeight: 800, color: '#0f766e' }}>
                លទ្ធផល ៤×៦ ពិត
              </div>
              <div
                style={{
                  width: isMobile ? 92 : 148,
                  height: isMobile ? 113 : 182,
                  borderRadius: 9,
                  border: '2px solid #0f766e',
                  overflow: 'hidden',
                  background: '#f1f5f9',
                  boxShadow: '0 4px 12px rgba(15, 23, 42, 0.12)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                {previewDataUrl ? (
                  <img
                    src={previewDataUrl}
                    alt="4x6 preview"
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                ) : (
                  <span style={{ fontSize: 11, color: '#94a3b8' }}>...</span>
                )}
              </div>
            </div>

            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: 11.5,
                    fontWeight: 700,
                    color: '#334155',
                    marginBottom: 3
                  }}
                >
                  <span>តម្រង់ភាពវៀច</span>
                  <span style={{ color: tiltDeg === 0 ? '#64748b' : '#0f766e', fontWeight: 800 }}>
                    {tiltDeg > 0 ? `+${tiltDeg}°` : `${tiltDeg}°`}
                  </span>
                </div>
                <input
                  type="range"
                  min={-15}
                  max={15}
                  step={0.5}
                  value={tiltDeg}
                  onChange={(e) => setTiltDeg(Number(e.target.value))}
                  style={{ width: '100%', accentColor: '#0f766e', cursor: 'pointer' }}
                />
              </div>

              <div style={{ fontSize: 10.8, color: '#64748b', lineHeight: 1.45 }}>
                អូសប្រអប់បៃតងដើម្បីរំកិល ឬអូសចំណុចមូលទាំង ៤ ជ្រុងដើម្បីពង្រីក/បង្រួមសមាមាត្រ ៤×៦ ស្ដង់ដារ។
              </div>
            </div>
          </div>
        </div>

        {/* Footer Confirm Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: 8,
            padding: isMobile ? '10px 12px 14px' : '11px 18px',
            borderTop: '1px solid #e2e8f0',
            background: '#ffffff',
            flexShrink: 0
          }}
        >
          <button
            type="button"
            disabled={confirming || busy}
            onClick={() => onClose?.()}
            style={{
              height: 38,
              padding: '0 14px',
              borderRadius: 10,
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#334155',
              fontSize: 13,
              fontWeight: 700,
              fontFamily: 'inherit',
              cursor: 'pointer'
            }}
          >
            បោះបង់
          </button>
          <button
            type="button"
            disabled={loading || Boolean(loadError) || confirming || busy}
            onClick={handleConfirm}
            style={{
              height: 38,
              padding: '0 18px',
              borderRadius: 10,
              border: 'none',
              background: confirming || busy ? '#94a3b8' : 'linear-gradient(135deg, #0f766e 0%, #059669 100%)',
              color: '#ffffff',
              fontSize: 13.2,
              fontWeight: 900,
              fontFamily: 'inherit',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              cursor: confirming || busy ? 'wait' : 'pointer',
              boxShadow: '0 4px 12px rgba(5, 150, 105, 0.28)'
            }}
          >
            {confirming || busy ? <Loader2 size={15} className="animate-spin" /> : <Check size={16} />}
            {confirming || busy ? 'កំពុងរក្សាទុក...' : 'ប្រើរូប ៤×៦ នេះ'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
