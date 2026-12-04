import React, { useEffect, useRef, useState } from 'react';
import { X, Zap, ZapOff, RotateCw, RefreshCw, Check, Camera } from 'lucide-react';
import { rotateImageDataUrl } from '../../utils/ocrCore';
import { ensureFreshCloudHealthLoaded } from '../../utils/geminiKeyMonitor';
import { ensureCloudApiKeyPoolLoaded } from '../../utils/storage';

const AUTO_SCAN_STORAGE_KEY = 'ak_mob_cam_autoscan_v1';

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
 * Mobile-Only Live In-App Guide-Frame Camera (/mobile — zero PC impact)
 *
 * - Default mode: "ក្រដាសសុំច្បាប់" (Leave Slip Fast Mode)
 *   Displays ONE crisp body guide frame with soft translucent zone lines
 *   (Row 1: ឈ្មោះសិស្ស + ថ្នាក់ទី, Row 2: ចំនួនថ្ងៃ + កាលបរិច្ឆេទ + មូលហេតុ)
 *   so users align in ~1 second without struggling to hit 3 rigid tiny boxes.
 * - Optional mode switch: "ប៉ុងចំណាយ" (Finance Receipt Mode) with Portrait frame.
 * - Exact `object-fit: cover` crop math + 6% safety margin + subtle contrast boost
 *   produces a single clean ~70-95 KB upright JPEG ready for 1-Call / 1-Image OCR (~1.5-3s).
 * - Pre-warms Gemini model health & API key pool while user aims the camera!
 * - Graceful automatic fallback to native `<input capture="environment">` if getUserMedia is unavailable.
 */
export default function MobileLeaveCameraModal({
  isOpen,
  initialMode = 'leave',
  onClose,
  onCaptureResult,
  onFallbackNative
}) {
  const videoRef = useRef(null);
  const frameRef = useRef(null);
  const streamRef = useRef(null);
  const isMountedRef = useRef(true);

  const [captureMode, setCaptureMode] = useState(initialMode === 'finance' ? 'finance' : 'leave');
  const [cameraReady, setCameraReady] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [autoScanOnSnap, setAutoScanOnSnap] = useState(readStoredAutoScan);
  const [capturedData, setCapturedData] = useState(null); // { file, dataUrl, docTypeHint }
  const [isRotating, setIsRotating] = useState(false);
  const [cameraError, setCameraError] = useState('');

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      setCaptureMode(initialMode === 'finance' ? 'finance' : 'leave');
    }
  }, [isOpen, initialMode]);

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

  const startCameraStream = async (activeMode = captureMode) => {
    setCameraError('');
    setCameraReady(false);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      if (onFallbackNative) {
        onClose?.();
        onFallbackNative(activeMode);
      } else {
        setCameraError('ឧបករណ៍ ឬតំណ HTTP នេះមិនគាំទ្រកាមេរ៉ាផ្ទាល់ទេ (ត្រូវប្រើ HTTPS)។');
      }
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1080 }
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
        onFallbackNative(activeMode);
      } else if (isMountedRef.current) {
        setCameraError('មិនអាចបើកកាមេរ៉ាបានទេ សូមអនុញ្ញាតសិទ្ធិ Camera ក្នុង Browser។');
      }
    }
  };

  useEffect(() => {
    if (isOpen) {
      setCapturedData(null);
      // Pre-warm Gemini health & key pool silently while the user aims the camera (0ms wait on snap!)
      if (typeof navigator === 'undefined' || navigator.onLine !== false) {
        ensureFreshCloudHealthLoaded(1500).catch(() => {});
        ensureCloudApiKeyPoolLoaded().catch(() => {});
      }
      startCameraStream(initialMode === 'finance' ? 'finance' : 'leave');
    } else {
      stopCameraStream();
      setCapturedData(null);
    }
    return () => {
      stopCameraStream();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  const isLeaveMode = captureMode === 'leave';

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
      // ignore unsupported runtime torch
    }
  };

  /**
   * Snap current video frame cropped cleanly to the visible Guide Frame
   * using exact `object-fit: cover` coordinate mapping + 6% safety margin.
   */
  const handleSnapPhoto = () => {
    const video = videoRef.current;
    const frameEl = frameRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const vw = video.videoWidth;
    const vh = video.videoHeight;
    let sx = 0;
    let sy = 0;
    let sw = vw;
    let sh = vh;

    if (frameEl) {
      const vRect = video.getBoundingClientRect();
      const fRect = frameEl.getBoundingClientRect();
      if (vRect.width > 0 && vRect.height > 0 && fRect.width > 0 && fRect.height > 0) {
        // Exact object-fit: cover mapping (displayed video rect -> natural video pixels)
        const coverScale = Math.max(vRect.width / vw, vRect.height / vh);
        const dispW = vw * coverScale;
        const dispH = vh * coverScale;
        const offsetX = (dispW - vRect.width) / 2;
        const offsetY = (dispH - vRect.height) / 2;

        // 8% safety margin around guide frame so left/right edges, grade & signature are NEVER clipped
        const padX = fRect.width * 0.08;
        const padY = fRect.height * 0.08;
        const leftInVideo = fRect.left - vRect.left - padX + offsetX;
        const topInVideo = fRect.top - vRect.top - padY + offsetY;
        const widthInVideo = fRect.width + padX * 2;
        const heightInVideo = fRect.height + padY * 2;

        sx = Math.max(0, Math.round(leftInVideo / coverScale));
        sy = Math.max(0, Math.round(topInVideo / coverScale));
        sw = Math.min(vw - sx, Math.max(120, Math.round(widthInVideo / coverScale)));
        sh = Math.min(vh - sy, Math.max(120, Math.round(heightInVideo / coverScale)));
      }
    }

    // Crisp full-sheet resolution without contrast distortion (avoids amplifying monitor moiré)
    const maxOut = 1400;
    let outW = sw;
    let outH = sh;
    if (outW > maxOut || outH > maxOut) {
      const ratio = Math.min(maxOut / outW, maxOut / outH);
      outW = Math.max(1, Math.round(outW * ratio));
      outH = Math.max(1, Math.round(outH * ratio));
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

    const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    // Free canvas backing store immediately (prevents iOS Safari memory crashes)
    canvas.width = 0;
    canvas.height = 0;

    const filename = isLeaveMode
      ? `leave-guided-${Date.now()}.jpg`
      : `finance-guided-${Date.now()}.jpg`;
    const file = dataUrlToJpegFile(dataUrl, filename);
    if (!file) return;

    const payload = {
      file,
      dataUrl,
      docTypeHint: isLeaveMode ? 'leave' : 'finance',
      fastGuidedCapture: true
    };

    if (autoScanOnSnap) {
      stopCameraStream();
      setCapturedData(null);
      onClose?.();
      onCaptureResult?.(payload);
      return;
    }

    stopCameraStream();
    setCapturedData(payload);
  };

  const handleRotateCaptured = async () => {
    if (!capturedData?.dataUrl || isRotating) return;
    setIsRotating(true);
    try {
      const rotated = await rotateImageDataUrl(capturedData.dataUrl, 90, 1400);
      if (rotated?.dataUrl) {
        const nextFile = dataUrlToJpegFile(rotated.dataUrl, capturedData.file?.name || `guided-${Date.now()}.jpg`);
        if (nextFile && isMountedRef.current) {
          setCapturedData({
            ...capturedData,
            file: nextFile,
            dataUrl: rotated.dataUrl
          });
        }
      }
    } finally {
      if (isMountedRef.current) {
        setIsRotating(false);
      }
    }
  };

  const handleRetake = () => {
    setCapturedData(null);
    startCameraStream(captureMode);
  };

  const handleConfirmScan = () => {
    if (!capturedData) return;
    const payload = capturedData;
    stopCameraStream();
    setCapturedData(null);
    onClose?.();
    onCaptureResult?.(payload);
  };

  const accentColor = isLeaveMode ? '#10b981' : '#f59e0b';

  return (
    <div
      className="no-print"
      role="dialog"
      aria-modal="true"
      aria-label="កាមេរ៉ាស្កេនលឿន"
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
          background: 'rgba(15, 23, 42, 0.88)',
          borderBottom: '1px solid rgba(255,255,255,0.1)',
          zIndex: 10
        }}
      >
        <button
          type="button"
          onClick={() => {
            stopCameraStream();
            setCapturedData(null);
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

        {/* Mode Switcher (Disabled during post-snap preview) */}
        {!capturedData ? (
          <div
            style={{
              display: 'inline-flex',
              background: 'rgba(255,255,255,0.1)',
              padding: 3,
              borderRadius: 999,
              gap: 3
            }}
          >
            <button
              type="button"
              onClick={() => setCaptureMode('leave')}
              style={{
                padding: '6px 12px',
                borderRadius: 999,
                fontSize: 12,
                fontWeight: 700,
                background: isLeaveMode ? '#10b981' : 'transparent',
                color: isLeaveMode ? '#052e16' : '#e2e8f0'
              }}
            >
              📄 សុំច្បាប់ (លឿន)
            </button>
            <button
              type="button"
              onClick={() => setCaptureMode('finance')}
              style={{
                padding: '6px 12px',
                borderRadius: 999,
                fontSize: 12,
                fontWeight: 700,
                background: !isLeaveMode ? '#f59e0b' : 'transparent',
                color: !isLeaveMode ? '#451a03' : '#e2e8f0'
              }}
            >
              🧾 ប៉ុងចំណាយ
            </button>
          </div>
        ) : (
          <div style={{ fontSize: 14, fontWeight: 700, color: '#f8fafc' }}>
            {isLeaveMode ? 'ពិនិត្យក្រដាសសុំច្បាប់' : 'ពិនិត្យវិក្កយបត្រ'}
          </div>
        )}

        {/* Torch Toggle */}
        <button
          type="button"
          onClick={handleToggleTorch}
          disabled={!torchSupported || Boolean(capturedData)}
          style={{
            width: 38,
            height: 38,
            borderRadius: '50%',
            background: torchOn ? '#f59e0b' : 'rgba(255,255,255,0.14)',
            color: torchOn ? '#451a03' : '#ffffff',
            opacity: (!torchSupported || capturedData) ? 0.35 : 1,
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

      {/* Main Stage: Live Camera OR Cropped Preview */}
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
        {capturedData ? (
          <div
            style={{
              width: '100%',
              height: '100%',
              padding: 16,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10
            }}
          >
            <img
              src={capturedData.dataUrl}
              alt="រូបភាពដែលបានថត"
              style={{
                maxWidth: '100%',
                maxHeight: '100%',
                borderRadius: 12,
                border: `2px solid ${accentColor}`,
                boxShadow: '0 8px 30px rgba(0,0,0,0.6)',
                objectFit: 'contain'
              }}
            />
          </div>
        ) : (
          <>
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
                objectFit: 'cover'
              }}
            />

            {/* Single Smart Guide Frame Overlay */}
            <div
              style={{
                position: 'relative',
                zIndex: 5,
                width: '100%',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '16px 14px',
                pointerEvents: 'none'
              }}
            >
              <div
                ref={frameRef}
                style={{
                  position: 'relative',
                  width: isLeaveMode ? '84%' : '82%',
                  maxWidth: isLeaveMode ? 360 : 350,
                  aspectRatio: isLeaveMode ? '3 / 4' : '3 / 4.2',
                  maxHeight: '78%',
                  borderRadius: 14,
                  border: `2px solid ${accentColor}`,
                  boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.52)',
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'hidden'
                }}
              >
                {/* Crisp Corner Brackets */}
                {[
                  { top: -1, left: -1, borderTop: `4px solid ${accentColor}`, borderLeft: `4px solid ${accentColor}`, borderTopLeftRadius: 12 },
                  { top: -1, right: -1, borderTop: `4px solid ${accentColor}`, borderRight: `4px solid ${accentColor}`, borderTopRightRadius: 12 },
                  { bottom: -1, left: -1, borderBottom: `4px solid ${accentColor}`, borderLeft: `4px solid ${accentColor}`, borderBottomLeftRadius: 12 },
                  { bottom: -1, right: -1, borderBottom: `4px solid ${accentColor}`, borderRight: `4px solid ${accentColor}`, borderBottomRightRadius: 12 }
                ].map((corner, i) => (
                  <div
                    key={i}
                    style={{
                      position: 'absolute',
                      width: 24,
                      height: 24,
                      ...corner
                    }}
                  />
                ))}

                {/* Full-Sheet 3:4 Leave Slip Guides (matches authentic full-page A4/A5 leave slip layout) */}
                {isLeaveMode ? (
                  <>
                    <div
                      style={{
                        flex: '0 0 18%',
                        borderBottom: '1px dashed rgba(16, 185, 129, 0.35)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 600,
                          color: 'rgba(209, 250, 229, 0.85)',
                          background: 'rgba(6, 78, 59, 0.52)',
                          padding: '2px 8px',
                          borderRadius: 999
                        }}
                      >
                        ក្បាលលិខិត (ព្រះរាជាណាចក្រ)
                      </span>
                    </div>
                    <div
                      style={{
                        flex: '0 0 30%',
                        borderBottom: '1px dashed rgba(16, 185, 129, 0.55)',
                        background: 'rgba(16, 185, 129, 0.06)',
                        display: 'flex',
                        alignItems: 'flex-start',
                        justifyContent: 'flex-start',
                        padding: '5px 8px'
                      }}
                    >
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 700,
                          color: '#d1fae5',
                          background: 'rgba(6, 78, 59, 0.78)',
                          padding: '2px 8px',
                          borderRadius: 999
                        }}
                      >
                        ១. ឈ្មោះ + ថ្នាក់ + ថ្ងៃខែ + មូលហេតុ
                      </span>
                    </div>
                    <div
                      style={{
                        flex: '0 0 22%',
                        borderBottom: '1px dashed rgba(16, 185, 129, 0.3)',
                        display: 'flex',
                        alignItems: 'flex-start',
                        justifyContent: 'flex-end',
                        padding: '5px 8px'
                      }}
                    >
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 700,
                          color: '#d1fae5',
                          background: 'rgba(6, 78, 59, 0.72)',
                          padding: '2px 8px',
                          borderRadius: 999
                        }}
                      >
                        ២. ឈ្មោះហត្ថលេខាសិស្ស ↘
                      </span>
                    </div>
                    <div style={{ flex: 1 }} />
                  </>
                ) : (
                  <div
                    style={{
                      padding: '8px 10px',
                      display: 'flex',
                      justifyContent: 'center'
                    }}
                  >
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        color: '#fef3c7',
                        background: 'rgba(120, 53, 15, 0.78)',
                        padding: '3px 10px',
                        borderRadius: 999
                      }}
                    >
                      ដាក់វិក្កយបត្រ / ប៉ុងចូលក្នុងស៊ុម
                    </span>
                  </div>
                )}
              </div>

              <div
                style={{
                  marginTop: 12,
                  padding: '6px 12px',
                  borderRadius: 999,
                  background: 'rgba(15, 23, 42, 0.78)',
                  fontSize: 12,
                  fontWeight: 600,
                  color: '#f1f5f9',
                  textAlign: 'center',
                  maxWidth: '92%'
                }}
              >
                {cameraError
                  ? cameraError
                  : isLeaveMode
                    ? 'ដាក់ក្រដាសសុំច្បាប់ «ពេញសន្លឹក» ចូលក្នុងស៊ុម (កុំឱ្យដាច់គែមឆ្វេង-ស្ដាំ)'
                    : 'ដាក់វិក្កយបត្រឈរត្រង់ក្នុងស៊ុម រួចចុចថត'}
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
        {capturedData ? (
          <div
            style={{
              width: '100%',
              maxWidth: 420,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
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
              onClick={handleRotateCaptured}
              disabled={isRotating}
              style={{
                padding: '12px 14px',
                borderRadius: 12,
                background: 'rgba(255,255,255,0.14)',
                color: '#ffffff',
                fontSize: 13,
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
                opacity: isRotating ? 0.6 : 1
              }}
            >
              <RotateCw size={16} />
              <span>៩០°</span>
            </button>

            <button
              type="button"
              onClick={handleConfirmScan}
              style={{
                flex: 1.5,
                padding: '12px 14px',
                borderRadius: 12,
                background: accentColor,
                color: isLeaveMode ? '#052e16' : '#451a03',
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
              <span>⚡ ស្កេនភ្លាម</span>
            </button>
          </div>
        ) : (
          <>
            {/* Quick 1-Tap Auto-Scan Toggle */}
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
              {/* Fallback to Native System Camera (in case user wants phone's built-in zoom/macro) */}
              <button
                type="button"
                onClick={() => {
                  stopCameraStream();
                  onClose?.();
                  onFallbackNative?.(captureMode);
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
                <span>កាមេរ៉ាទូរសព្ទ</span>
              </button>

              {/* Big Shutter Button */}
              <button
                type="button"
                onClick={handleSnapPhoto}
                disabled={!cameraReady}
                aria-label="ថតរូប"
                style={{
                  width: 72,
                  height: 72,
                  borderRadius: '50%',
                  background: '#ffffff',
                  border: `4px solid ${accentColor}`,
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
                    background: accentColor,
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
