import React, { useEffect, useRef, useState } from 'react';
import { X, Zap, ZapOff, RefreshCw, Check, Camera } from 'lucide-react';
import { ensureFreshCloudHealthLoaded } from '../../utils/geminiKeyMonitor';
import { ensureCloudApiKeyPoolLoaded } from '../../utils/storage';

const AUTO_SCAN_STORAGE_KEY = 'ak_mob_2zone_autoscan_v1';

function readStoredAutoScan() {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(AUTO_SCAN_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function dataUrlToJpegFile(dataUrl, filename) {
  try {
    const parts = String(dataUrl || '').split(',');
    const bin = atob(parts[1] || '');
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return new File([bytes], filename, { type: 'image/jpeg' });
  } catch {
    return null;
  }
}

/**
 * Crop a single box element from a `<video>` styled with `object-fit: contain`.
 * Uses exact letterbox math so what the user sees inside the box === 100% what gets cropped!
 */
function cropBoxFromContainVideo(video, boxEl, { maxW = 920, padXRatio = 0.05, padYRatio = 0.14, quality = 0.86 } = {}) {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  const vRect = video.getBoundingClientRect();
  const bRect = boxEl.getBoundingClientRect();
  if (!vw || !vh || !vRect.width || !vRect.height || !bRect.width || !bRect.height) {
    return null;
  }

  // Exact `object-fit: contain` rendered video rectangle inside vRect
  const containScale = Math.min(vRect.width / vw, vRect.height / vh);
  const dispW = vw * containScale;
  const dispH = vh * containScale;
  const padLeft = (vRect.width - dispW) / 2;
  const padTop = (vRect.height - dispH) / 2;

  const padX = bRect.width * padXRatio;
  const padY = bRect.height * padYRatio;
  const xInDisp = (bRect.left - vRect.left - padLeft) - padX;
  const yInDisp = (bRect.top - vRect.top - padTop) - padY;
  const wInDisp = bRect.width + padX * 2;
  const hInDisp = bRect.height + padY * 2;

  const sx = Math.max(0, Math.round(xInDisp / containScale));
  const sy = Math.max(0, Math.round(yInDisp / containScale));
  const sw = Math.min(vw - sx, Math.max(60, Math.round(wInDisp / containScale)));
  const sh = Math.min(vh - sy, Math.max(30, Math.round(hInDisp / containScale)));

  let outW = sw;
  let outH = sh;
  if (outW > maxW) {
    const r = maxW / outW;
    outW = Math.max(1, Math.round(outW * r));
    outH = Math.max(1, Math.round(outH * r));
  }

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, outW, outH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, outW, outH);

  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  canvas.width = 0;
  canvas.height = 0;
  return {
    dataUrl,
    base64: dataUrl.split(',')[1] || '',
    width: outW,
    height: outH
  };
}

/**
 * Stitch the 2 cropped zones (Top: Name, Bottom: Reason) into one tidy preview image
 * for the Upload Queue review card thumbnail so the user can visually verify both strips!
 */
function buildStitchedPreviewDataUrl(nameCrop, reasonCrop) {
  return new Promise((resolve) => {
    const img1 = new Image();
    const img2 = new Image();
    let loaded = 0;
    const onDone = () => {
      loaded += 1;
      if (loaded < 2) return;
      try {
        const w = Math.max(img1.width || 600, img2.width || 600, 480);
        const h1 = Math.round((img1.height || 140) * (w / (img1.width || w)));
        const h2 = Math.round((img2.height || 140) * (w / (img2.width || w)));
        const bannerH = 26;
        const gap = 8;
        const totalH = bannerH + h1 + gap + bannerH + h2;

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = totalH;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, w, totalH);

        // Top Zone 1 label + Name strip
        ctx.fillStyle = '#065f46';
        ctx.fillRect(0, 0, w, bannerH);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 14px sans-serif';
        ctx.fillText('1. NAME', 10, 18);
        ctx.drawImage(img1, 0, bannerH, w, h1);

        // Bottom Zone 2 label + Reason strip
        const y2 = bannerH + h1 + gap;
        ctx.fillStyle = '#92400e';
        ctx.fillRect(0, y2, w, bannerH);
        ctx.fillStyle = '#ffffff';
        ctx.fillText('2. REASON', 10, y2 + 18);
        ctx.drawImage(img2, 0, y2 + bannerH, w, h2);

        const out = canvas.toDataURL('image/jpeg', 0.84);
        canvas.width = 0;
        canvas.height = 0;
        resolve(out);
      } catch {
        resolve(nameCrop.dataUrl);
      }
    };
    img1.onload = onDone;
    img1.onerror = onDone;
    img2.onload = onDone;
    img2.onerror = onDone;
    img1.src = nameCrop.dataUrl;
    img2.src = reasonCrop.dataUrl;
  });
}

/**
 * Mobile-Only 2-Zone Leave Slip Camera (/mobile — zero PC impact)
 *
 * Displays ONLY 2 crisp, transparent horizontal alignment boxes matching the physical spacing
 * between Student Name (Line 1) and Leave Reason (Line 5) on the school's leave slip:
 *  - Zone 1 (Emerald): Student Name ("១. ឈ្មោះសិស្ស") — label placed OUTSIDE top border
 *  - Zone 2 (Amber):   Leave Reason ("២. មូលហេតុ")     — label placed OUTSIDE bottom border
 *
 * Uses `object-fit: contain` + 4:3 sensor so the phone NEVER digitally zooms in or clips edges.
 * Holding the phone close (~18-22cm) makes Khmer handwriting 5-6x larger in pixels so even
 * iOS Safari's live camera stream produces crisp ~15-25 KB strips that Gemini reads in ~3s!
 */
export default function MobileTwoZoneCameraModal({
  isOpen,
  onClose,
  onCaptureZones,
  onFallbackNative
}) {
  const videoRef = useRef(null);
  const nameZoneRef = useRef(null);
  const reasonZoneRef = useRef(null);
  const streamRef = useRef(null);
  const isMountedRef = useRef(true);

  const [cameraReady, setCameraReady] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [autoScanOnSnap, setAutoScanOnSnap] = useState(readStoredAutoScan);
  const [gapPreset, setGapPreset] = useState('normal'); // 'compact' | 'normal' | 'wide'
  const [captured, setCaptured] = useState(null); // { nameCrop, reasonCrop, stitchedDataUrl, file }
  const [cameraError, setCameraError] = useState('');

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const stopCameraStream = () => {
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
    if (isMountedRef.current) {
      setCameraReady(false);
      setTorchOn(false);
      setTorchSupported(false);
    }
  };

  const startCameraStream = async () => {
    setCameraError('');
    setCameraReady(false);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      if (onFallbackNative) {
        onClose?.();
        onFallbackNative();
      } else {
        setCameraError('ឧបករណ៍ ឬតំណ HTTP នេះមិនគាំទ្រកាមេរ៉ាផ្ទាល់ទេ (ត្រូវប្រើ HTTPS)។');
      }
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1600 },
          height: { ideal: 1200 }
        },
        audio: false
      });

      if (!isMountedRef.current) {
        stream.getTracks().forEach(t => { try { t.stop(); } catch { /* ignore */ } });
        return;
      }

      streamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      if (track && typeof track.getCapabilities === 'function') {
        try {
          const caps = track.getCapabilities();
          if (caps && caps.torch) {
            setTorchSupported(true);
          }
        } catch {
          // ignore
        }
      }

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        if (isMountedRef.current) {
          setCameraReady(true);
        }
      }
    } catch {
      stopCameraStream();
      if (onFallbackNative) {
        onClose?.();
        onFallbackNative();
      } else if (isMountedRef.current) {
        setCameraError('មិនអាចបើកកាមេរ៉ាបានទេ សូមអនុញ្ញាតសិទ្ធិ Camera ក្នុង Browser។');
      }
    }
  };

  useEffect(() => {
    if (isOpen) {
      setCaptured(null);
      // Pre-warm Gemini health & key pool while user aligns the 2 boxes
      if (typeof navigator === 'undefined' || navigator.onLine !== false) {
        ensureFreshCloudHealthLoaded(1500).catch(() => {});
        ensureCloudApiKeyPoolLoaded().catch(() => {});
      }
      startCameraStream();
    } else {
      stopCameraStream();
      setCaptured(null);
    }
    return () => {
      stopCameraStream();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  const handleToggleAutoScan = () => {
    const next = !autoScanOnSnap;
    setAutoScanOnSnap(next);
    try {
      localStorage.setItem(AUTO_SCAN_STORAGE_KEY, next ? '1' : '0');
    } catch {
      // ignore
    }
  };

  const handleToggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks?.()[0];
    if (!track || !torchSupported) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({ advanced: [{ torch: next }] });
      setTorchOn(next);
    } catch {
      // ignore
    }
  };

  const handleSnap = async () => {
    const video = videoRef.current;
    const nameEl = nameZoneRef.current;
    const reasonEl = reasonZoneRef.current;
    if (!video || !nameEl || !reasonEl || !video.videoWidth || !video.videoHeight) return;

    const nameCrop = cropBoxFromContainVideo(video, nameEl, {
      maxW: 960,
      padXRatio: 0.04,
      padYRatio: 0.10,
      quality: 0.86
    });
    const reasonCrop = cropBoxFromContainVideo(video, reasonEl, {
      maxW: 960,
      padXRatio: 0.04,
      padYRatio: 0.14,
      quality: 0.86
    });
    if (!nameCrop || !reasonCrop) return;

    const stitchedDataUrl = await buildStitchedPreviewDataUrl(nameCrop, reasonCrop);
    const file = dataUrlToJpegFile(stitchedDataUrl, `leave-2zone-${Date.now()}.jpg`);
    if (!file) return;

    const payload = {
      file,
      stitchedDataUrl,
      nameZoneBase64: nameCrop.base64,
      reasonZoneBase64: reasonCrop.base64,
      namePreviewUrl: nameCrop.dataUrl,
      reasonPreviewUrl: reasonCrop.dataUrl
    };

    if (autoScanOnSnap) {
      stopCameraStream();
      setCaptured(null);
      onClose?.();
      onCaptureZones?.(payload);
      return;
    }

    stopCameraStream();
    if (isMountedRef.current) {
      setCaptured(payload);
    }
  };

  const handleRetake = () => {
    setCaptured(null);
    startCameraStream();
  };

  const handleConfirm = () => {
    if (!captured) return;
    const payload = captured;
    stopCameraStream();
    setCaptured(null);
    onClose?.();
    onCaptureZones?.(payload);
  };

  const gapHeightPx = gapPreset === 'compact' ? 68 : (gapPreset === 'wide' ? 124 : 94);

  return (
    <div
      className="no-print"
      role="dialog"
      aria-modal="true"
      aria-label="កាមេរ៉ាស្កេន ២ ប្រអប់ (ឈ្មោះ និង មូលហេតុ)"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 3000,
        background: '#050810',
        display: 'flex',
        flexDirection: 'column',
        color: '#ffffff',
        touchAction: 'none',
        userSelect: 'none'
      }}
    >
      {/* Top Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          padding: 'max(10px, env(safe-area-inset-top)) 12px 10px',
          background: 'rgba(15, 23, 42, 0.92)',
          borderBottom: '1px solid rgba(255,255,255,0.1)',
          zIndex: 10
        }}
      >
        <button
          type="button"
          onClick={() => {
            stopCameraStream();
            setCaptured(null);
            onClose?.();
          }}
          style={{
            width: 38,
            height: 38,
            borderRadius: '50%',
            background: 'rgba(255,255,255,0.14)',
            color: '#ffffff',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}
          aria-label="បិទកាមេរ៉ា"
        >
          <X size={20} />
        </button>

        <div style={{ textAlign: 'center', flex: 1 }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: '#6ee7b7' }}>
            ⚡ ស្កេន ២ ប្រអប់ (ឈ្មោះ + មូលហេតុ)
          </div>
          {!captured && (
            <div style={{ display: 'inline-flex', gap: 4, marginTop: 4 }}>
              {[
                { key: 'compact', label: 'គម្លាតជិត' },
                { key: 'normal', label: 'គម្លាតល្មម' },
                { key: 'wide', label: 'គម្លាតឆ្ងាយ' }
              ].map(opt => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setGapPreset(opt.key)}
                  style={{
                    padding: '2px 8px',
                    borderRadius: 999,
                    fontSize: 10,
                    fontWeight: 700,
                    background: gapPreset === opt.key ? '#10b981' : 'rgba(255,255,255,0.12)',
                    color: gapPreset === opt.key ? '#052e16' : '#cbd5e1'
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleToggleTorch}
          disabled={!torchSupported || Boolean(captured)}
          style={{
            width: 38,
            height: 38,
            borderRadius: '50%',
            background: torchOn ? '#f59e0b' : 'rgba(255,255,255,0.14)',
            color: torchOn ? '#451a03' : '#ffffff',
            opacity: (!torchSupported || captured) ? 0.35 : 1,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}
          aria-label="បើក/បិទភ្លើង Flash"
        >
          {torchOn ? <Zap size={18} /> : <ZapOff size={18} />}
        </button>
      </div>

      {/* Main Stage: Live 2-Zone Camera OR Cropped 2-Strip Verification Preview */}
      <div
        style={{
          position: 'relative',
          flex: 1,
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#000000'
        }}
      >
        {captured ? (
          <div
            style={{
              width: '100%',
              maxWidth: 420,
              padding: 16,
              display: 'flex',
              flexDirection: 'column',
              gap: 14
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#6ee7b7' }}>
                ១. ប្រអប់ឈ្មោះ + ថ្នាក់ទី (ពិនិត្យថាឃើញច្បាស់ និងមិនដាច់)
              </div>
              <img
                src={captured.namePreviewUrl}
                alt="ប្រអប់ឈ្មោះសិស្ស"
                style={{
                  width: '100%',
                  maxHeight: 150,
                  objectFit: 'contain',
                  borderRadius: 10,
                  border: '2px solid #10b981',
                  background: '#ffffff'
                }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#fcd34d' }}>
                ២. ប្រអប់មូលហេតុ (ពិនិត្យថាអក្សរច្បាស់ និងមិនដាច់)
              </div>
              <img
                src={captured.reasonPreviewUrl}
                alt="ប្រអប់មូលហេតុ"
                style={{
                  width: '100%',
                  maxHeight: 150,
                  objectFit: 'contain',
                  borderRadius: 10,
                  border: '2px solid #f59e0b',
                  background: '#ffffff'
                }}
              />
            </div>
          </div>
        ) : (
          <>
            {/* object-fit: contain = ZERO unwanted digital zoom-in on iOS Safari! */}
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: 'contain',
                background: '#000000'
              }}
            />

            {/* Two Crystal-Clear Bright Alignment Zones (Labels perched OUTSIDE borders — NEVER cover ink!) */}
            <div
              style={{
                position: 'relative',
                zIndex: 5,
                width: '100%',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'stretch',
                pointerEvents: 'none'
              }}
            >
              {/* Dimmed region ABOVE Zone 1 */}
              <div
                style={{
                  flex: 1,
                  background: 'rgba(0, 0, 0, 0.52)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'flex-end',
                  alignItems: 'center',
                  paddingBottom: 6
                }}
              >
                <div style={{ width: '96%', maxWidth: 440, display: 'flex', justifyContent: 'flex-start' }}>
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 800,
                      color: '#052e16',
                      background: '#34d399',
                      padding: '2px 10px',
                      borderRadius: 999
                    }}
                  >
                    ១. ដាក់ «ឈ្មោះ + ថ្នាក់ទី» ចូលប្រអប់នេះ ↓
                  </span>
                </div>
              </div>

              {/* ZONE 1 ROW — 100% Bright Transparent Glass Window for Student Name + Grade (slim to exclude Line 2!) */}
              <div style={{ display: 'flex', alignItems: 'stretch', width: '100%' }}>
                <div style={{ flex: 1, background: 'rgba(0, 0, 0, 0.52)' }} />
                <div
                  ref={nameZoneRef}
                  style={{
                    width: '96%',
                    maxWidth: 440,
                    height: 48,
                    borderRadius: 10,
                    border: '2.5px solid #10b981',
                    background: 'transparent',
                    boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.4)'
                  }}
                />
                <div style={{ flex: 1, background: 'rgba(0, 0, 0, 0.52)' }} />
              </div>

              {/* Dimmed MIDDLE GAP between Name and Reason */}
              <div
                style={{
                  height: gapHeightPx,
                  background: 'rgba(0, 0, 0, 0.44)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 600,
                    color: 'rgba(255,255,255,0.72)',
                    background: 'rgba(15,23,42,0.55)',
                    padding: '2px 10px',
                    borderRadius: 999
                  }}
                >
                  ចន្លោះកណ្ដាល (រំលងស្វ័យប្រវត្តិ)
                </span>
              </div>

              {/* ZONE 2 ROW — 100% Bright Transparent Glass Window for Leave Reason */}
              <div style={{ display: 'flex', alignItems: 'stretch', width: '100%' }}>
                <div style={{ flex: 1, background: 'rgba(0, 0, 0, 0.52)' }} />
                <div
                  ref={reasonZoneRef}
                  style={{
                    width: '96%',
                    maxWidth: 440,
                    height: 58,
                    borderRadius: 10,
                    border: '2.5px solid #f59e0b',
                    background: 'transparent',
                    boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.4)'
                  }}
                />
                <div style={{ flex: 1, background: 'rgba(0, 0, 0, 0.52)' }} />
              </div>

              {/* Dimmed region BELOW Zone 2 */}
              <div
                style={{
                  flex: 1,
                  background: 'rgba(0, 0, 0, 0.52)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'flex-start',
                  alignItems: 'center',
                  paddingTop: 6
                }}
              >
                <div style={{ width: '96%', maxWidth: 440, display: 'flex', justifyContent: 'flex-start' }}>
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 800,
                      color: '#451a03',
                      background: '#fbbf24',
                      padding: '2px 10px',
                      borderRadius: 999
                    }}
                  >
                    ២. ដាក់ «មូលហេតុ» ចូលប្រអប់នេះ ↑
                  </span>
                </div>
                {cameraError && (
                  <div
                    style={{
                      marginTop: 12,
                      padding: '6px 12px',
                      borderRadius: 999,
                      background: 'rgba(127, 29, 29, 0.9)',
                      fontSize: 12,
                      fontWeight: 600
                    }}
                  >
                    {cameraError}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Bottom Controls */}
      <div
        style={{
          padding: '12px 16px max(18px, env(safe-area-inset-bottom))',
          background: 'rgba(15, 23, 42, 0.94)',
          borderTop: '1px solid rgba(255,255,255,0.1)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 10
        }}
      >
        {captured ? (
          <div
            style={{
              width: '100%',
              maxWidth: 420,
              display: 'flex',
              alignItems: 'center',
              gap: 10
            }}
          >
            <button
              type="button"
              onClick={handleRetake}
              style={{
                flex: 1,
                padding: '12px 10px',
                borderRadius: 12,
                background: 'rgba(255,255,255,0.14)',
                color: '#ffffff',
                fontSize: 13,
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6
              }}
            >
              <RefreshCw size={16} />
              <span>ថតថ្មី</span>
            </button>

            <button
              type="button"
              onClick={handleConfirm}
              style={{
                flex: 1.6,
                padding: '12px 14px',
                borderRadius: 12,
                background: '#10b981',
                color: '#052e16',
                fontSize: 14,
                fontWeight: 800,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                boxShadow: '0 4px 14px rgba(16,185,129,0.35)'
              }}
            >
              <Check size={18} />
              <span>⚡ ស្កេន ២ ប្រអប់ភ្លាម</span>
            </button>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={handleToggleAutoScan}
              style={{
                padding: '5px 12px',
                borderRadius: 999,
                fontSize: 11,
                fontWeight: 700,
                background: autoScanOnSnap ? 'rgba(16, 185, 129, 0.25)' : 'rgba(255,255,255,0.1)',
                color: autoScanOnSnap ? '#6ee7b7' : '#cbd5e1',
                border: `1px solid ${autoScanOnSnap ? '#10b981' : 'rgba(255,255,255,0.18)'}`
              }}
            >
              {autoScanOnSnap ? '⚡ ស្កេនភ្លាមពេលចុចថត៖ បើក' : '⚡ ស្កេនភ្លាមពេលចុចថត៖ បិទ (មើលរូបសិន)'}
            </button>

            <div
              style={{
                width: '100%',
                maxWidth: 360,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-around'
              }}
            >
              <button
                type="button"
                onClick={() => {
                  stopCameraStream();
                  onClose?.();
                  onFallbackNative?.();
                }}
                style={{
                  padding: '8px 12px',
                  borderRadius: 10,
                  background: 'rgba(255,255,255,0.12)',
                  color: '#e2e8f0',
                  fontSize: 11,
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5
                }}
              >
                <Camera size={14} />
                <span>កាមេរ៉ា 12MP</span>
              </button>

              <button
                type="button"
                onClick={handleSnap}
                disabled={!cameraReady}
                aria-label="ថត ២ ប្រអប់"
                style={{
                  width: 72,
                  height: 72,
                  borderRadius: '50%',
                  background: '#ffffff',
                  border: '4px solid #10b981',
                  boxShadow: '0 0 0 4px rgba(255,255,255,0.2)',
                  opacity: cameraReady ? 1 : 0.45,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <span
                  style={{
                    width: 54,
                    height: 54,
                    borderRadius: '50%',
                    background: '#10b981',
                    display: 'block'
                  }}
                />
              </button>

              <div style={{ width: 92 }} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
