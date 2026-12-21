import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Search,
  Printer,
  FileText,
  Image as ImageIcon,
  Link2,
  Copy,
  ExternalLink,
  Check,
  Lock,
  Unlock,
  RotateCw,
  Trash2,
  CopyPlus,
  Undo2,
  Redo2,
  Shuffle,
  Sparkles,
  Grid,
  Users,
  Settings,
  Eye,
  EyeOff,
  Save,
  RefreshCw,
  Send,
  X,
  Plus,
  Layers,
  Eraser,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Monitor,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  CheckSquare
} from 'lucide-react';
import A4SheetScaler from './A4SheetScaler';
import KhmerRoyalDivider from './KhmerRoyalDivider';
import TelegramSendMenu from './TelegramSendMenu';
import {
  SEATING_CLASSES,
  FLOOR_THEMES,
  OBJECT_COLOR_SWATCHES,
  FLOWER_VARIANTS,
  DOOR_VARIANTS,
  STUDENT_NAME_FONTS,
  STUDENT_NAME_SIZES,
  PALETTE_ITEMS,
  normalizeSeatingGradeKey,
  computeRoomCanvasMetrics,
  getWallFlushOverhang,
  getItemPositionBounds,
  snapWallFixturePosition,
  createDefaultRoomLayout,
  createPaletteItemInstance,
  createDeskSeats,
  generateDeskGridForRoom,
  analyzeDeskGrid,
  autoBalanceDesksToRoom,
  convertRoomOrientation,
  hydrateRoomWithLatestStudents,
  buildPublicSeatingUrl,
  fetchSeatingConfig,
  saveSeatingConfig,
  fetchClassroomSeatingPlan,
  saveClassroomSeatingPlan,
  subscribeToClassroomSeatingPlan,
  publishSeatingStudentRoster,
  groupStudentsByGradeKey,
  makeSeatingItemId
} from '../utils/classroomSeating';
import { filterAndRankKhmerSearch } from '../utils/khmerPhoneticSearch';
import { isValidPhotoSrc } from '../utils/photoStorageService';
import { toKhmerDigits } from '../utils/khmerNumerals';
import { getBuddhistEra } from '../utils/khmerCalendar';
import {
  triggerBlobDownload,
  isFileCaptureActive,
  recordCapturedFile,
  recordFileCaptureError,
  reportFileCaptureProgress
} from '../utils/openXmlZip';
import { DEFAULT_SUBSCRIBERS, sendTelegramHtmlMessage } from '../utils/telegramService';

const SIEMREAP_FONT = "'Khmer OS Siemreap', 'Siemreap', 'Battambang', sans-serif";
const MOUL_FONT = "'Khmer OS Muol Light', 'Khmer OS Moul Light', 'Khmer OS Muol', 'Moul', serif";
const A4_LANDSCAPE_W = 1123;
const A4_LANDSCAPE_H = 794;
const GRID_STEP = 10;
const EMPTY_STUDENTS = [];

let cachedCanvasLibsPromise = null;
function loadCanvasExportLibs() {
  if (!cachedCanvasLibsPromise) {
    cachedCanvasLibsPromise = Promise.all([import('html2canvas'), import('jspdf')]).then(
      ([h2cMod, jsPdfMod]) => ({
        html2canvas: h2cMod.default || h2cMod,
        jsPDF: jsPdfMod.jsPDF || jsPdfMod.default
      })
    );
  }
  return cachedCanvasLibsPromise;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function snapVal(v, enabled) {
  return enabled ? Math.round(v / GRID_STEP) * GRID_STEP : Math.round(v);
}

const EMPTY_ALIGN_GUIDES = { v: [], h: [] };

/**
 * Canva / PowerPoint style Smart Alignment Guides (PC Edit Only):
 * Detects pixel-exact vertical (column) & horizontal (row) alignment against all other objects
 * and the exact classroom center, returning magnetically snapped coords + active guide lines.
 */
function computeSmartAlignmentGuides(
  rawBox,
  otherItems,
  canvasW,
  canvasH,
  { mode = 'move', threshold = 6, minW = 22, minH = 18 } = {}
) {
  const xTargets = [{ pos: Math.round(canvasW / 2), isCenter: true }];
  const yTargets = [{ pos: Math.round(canvasH / 2), isCenter: true }];

  for (let i = 0; i < otherItems.length; i += 1) {
    const o = otherItems[i];
    if (!o) continue;
    xTargets.push({ pos: Math.round(o.x), isCenter: false });
    xTargets.push({ pos: Math.round(o.x + o.w / 2), isCenter: false });
    xTargets.push({ pos: Math.round(o.x + o.w), isCenter: false });
    yTargets.push({ pos: Math.round(o.y), isCenter: false });
    yTargets.push({ pos: Math.round(o.y + o.h / 2), isCenter: false });
    yTargets.push({ pos: Math.round(o.y + o.h), isCenter: false });
  }

  let x = rawBox.x;
  let y = rawBox.y;
  let w = rawBox.w;
  let h = rawBox.h;
  let snappedX = false;
  let snappedY = false;

  if (mode === 'move') {
    const xAnchors = [x, x + w / 2, x + w];
    let bestDx = 0;
    let bestDistX = threshold + 0.01;
    for (let a = 0; a < xAnchors.length; a += 1) {
      for (let t = 0; t < xTargets.length; t += 1) {
        const d = xTargets[t].pos - xAnchors[a];
        if (Math.abs(d) < bestDistX) {
          bestDistX = Math.abs(d);
          bestDx = d;
          snappedX = true;
        }
      }
    }
    if (snappedX) x = Math.round(x + bestDx);

    const yAnchors = [y, y + h / 2, y + h];
    let bestDy = 0;
    let bestDistY = threshold + 0.01;
    for (let a = 0; a < yAnchors.length; a += 1) {
      for (let t = 0; t < yTargets.length; t += 1) {
        const d = yTargets[t].pos - yAnchors[a];
        if (Math.abs(d) < bestDistY) {
          bestDistY = Math.abs(d);
          bestDy = d;
          snappedY = true;
        }
      }
    }
    if (snappedY) y = Math.round(y + bestDy);
  } else {
    if (mode !== 'resize-y') {
      const rightEdge = x + w;
      let bestDx = 0;
      let bestDistX = threshold + 0.01;
      for (let t = 0; t < xTargets.length; t += 1) {
        const d = xTargets[t].pos - rightEdge;
        if (Math.abs(d) < bestDistX && w + d >= minW) {
          bestDistX = Math.abs(d);
          bestDx = d;
          snappedX = true;
        }
      }
      if (snappedX) w = Math.round(w + bestDx);
    }
    if (mode !== 'resize-x') {
      const bottomEdge = y + h;
      let bestDy = 0;
      let bestDistY = threshold + 0.01;
      for (let t = 0; t < yTargets.length; t += 1) {
        const d = yTargets[t].pos - bottomEdge;
        if (Math.abs(d) < bestDistY && h + d >= minH) {
          bestDistY = Math.abs(d);
          bestDy = d;
          snappedY = true;
        }
      }
      if (snappedY) h = Math.round(h + bestDy);
    }
  }

  // Gather every exact matching vertical & horizontal guide line after snapping
  const vMap = new Map();
  const finalXAnchors = mode === 'move' ? [x, Math.round(x + w / 2), x + w] : mode !== 'resize-y' ? [x + w] : [];
  for (let t = 0; t < xTargets.length; t += 1) {
    const tgt = xTargets[t];
    if (finalXAnchors.some((a) => Math.abs(a - tgt.pos) <= 0.75)) {
      const prev = vMap.get(tgt.pos);
      vMap.set(tgt.pos, { pos: tgt.pos, isCenter: Boolean(prev?.isCenter || tgt.isCenter) });
    }
  }

  const hMap = new Map();
  const finalYAnchors = mode === 'move' ? [y, Math.round(y + h / 2), y + h] : mode !== 'resize-x' ? [y + h] : [];
  for (let t = 0; t < yTargets.length; t += 1) {
    const tgt = yTargets[t];
    if (finalYAnchors.some((a) => Math.abs(a - tgt.pos) <= 0.75)) {
      const prev = hMap.get(tgt.pos);
      hMap.set(tgt.pos, { pos: tgt.pos, isCenter: Boolean(prev?.isCenter || tgt.isCenter) });
    }
  }

  return {
    x,
    y,
    w,
    h,
    snappedX,
    snappedY,
    guides: {
      v: Array.from(vMap.values()),
      h: Array.from(hMap.values())
    }
  };
}

function getStudentShortLabel(name) {
  const clean = String(name || '').trim();
  if (!clean) return '';
  return clean;
}

function getStudentInitial(name) {
  const clean = String(name || '').trim();
  if (!clean) return 'ស';
  const parts = clean.split(/\s+/).filter(Boolean);
  const last = parts[parts.length - 1] || clean;
  return last.slice(0, 1);
}

// =========================================================================
// Warm 2.5D Front-Facing Illustrated Classroom Poster SVGs
// (Crisp warm-ink #473c33 outlines, light-oak wood, soft shadows — ZERO emojis!)
// =========================================================================
const INK = '#473c33';

function FlowerSvg({ variant = 'leaf', color = '#db2777' }) {
  if (variant === 'lotus') {
    // Front-facing Glazed Ceramic Pot with Upright Khmer Pink Lotus & Broad Leaves
    const petal = color && color !== '#2e7d32' ? color : '#db2777';
    return (
      <svg viewBox="0 0 72 82" width="100%" height="100%" style={{ display: 'block' }}>
        <ellipse cx="36" cy="76" rx="20" ry="4" fill="rgba(71,60,51,0.14)" />
        {/* Broad green lotus leaves rising from pot */}
        <path d="M34 48 C20 44, 10 34, 15 24 C22 22, 31 32, 35 46 Z" fill="#2e7d32" stroke={INK} strokeWidth="1.6" />
        <path d="M38 48 C52 44, 62 34, 57 24 C50 22, 41 32, 37 46 Z" fill="#388e3c" stroke={INK} strokeWidth="1.6" />
        <line x1="33" y1="45" x2="18" y2="28" stroke="#a5d6a7" strokeWidth="1.1" />
        <line x1="39" y1="45" x2="54" y2="28" stroke="#a5d6a7" strokeWidth="1.1" />
        {/* Blooming upright Khmer lotus flower */}
        <path d="M36 42 C26 38, 19 28, 22 18 C29 20, 34 29, 36 42 Z" fill="#f472b6" stroke={INK} strokeWidth="1.4" />
        <path d="M36 42 C46 38, 53 28, 50 18 C43 20, 38 29, 36 42 Z" fill="#f472b6" stroke={INK} strokeWidth="1.4" />
        <path d="M36 41 C28 32, 27 17, 36 8 C45 17, 44 32, 36 41 Z" fill={petal} stroke={INK} strokeWidth="1.5" />
        <path d="M36 39 C31 31, 31 21, 36 14 C41 21, 41 31, 36 39 Z" fill="#fbcfe8" opacity="0.72" />
        <circle cx="36" cy="30" r="4" fill="#facc15" stroke="#b45309" strokeWidth="1.1" />
        {/* Glazed ceramic pot */}
        <path d="M19 48 L53 48 L48 73 C48 75, 24 75, 24 73 Z" fill="#d98a5f" stroke={INK} strokeWidth="1.8" />
        <rect x="16" y="44" width="40" height="7" rx="3" fill="#e59d73" stroke={INK} strokeWidth="1.8" />
        <path d="M24 58 Q36 62 48 58" stroke="#b86b42" strokeWidth="1.4" fill="none" />
      </svg>
    );
  }
  if (variant === 'rose') {
    // Front-facing Terracotta Planter with Upright Lush Foliage & 3 Blooming Flowers
    const mainBloom = color && color !== '#d97706' ? color : '#e11d48';
    return (
      <svg viewBox="0 0 72 82" width="100%" height="100%" style={{ display: 'block' }}>
        <ellipse cx="36" cy="76" rx="20" ry="4" fill="rgba(71,60,51,0.14)" />
        {/* Upright green foliage stems & leaves */}
        <path d="M36 46 C22 40, 14 30, 17 20 C25 22, 32 32, 36 46 Z" fill="#2e7d32" stroke={INK} strokeWidth="1.5" />
        <path d="M36 46 C50 40, 58 30, 55 20 C47 22, 40 32, 36 46 Z" fill="#388e3c" stroke={INK} strokeWidth="1.5" />
        <path d="M36 46 C32 34, 32 22, 36 12 C40 22, 40 34, 36 46 Z" fill="#43a047" stroke={INK} strokeWidth="1.5" />
        {/* 3 Sculpted Upright Flowers */}
        {[
          { cx: 24, cy: 26, r: 8, fill: '#f59e0b', core: '#fef08a' },
          { cx: 48, cy: 26, r: 8, fill: '#ec4899', core: '#fef08a' },
          { cx: 36, cy: 17, r: 9.5, fill: mainBloom, core: '#fde047' }
        ].map((f, idx) => (
          <g key={idx}>
            {[0, 72, 144, 216, 288].map((deg) => (
              <circle
                key={deg}
                cx={f.cx}
                cy={f.cy - f.r * 0.45}
                r={f.r * 0.48}
                fill={f.fill}
                stroke={INK}
                strokeWidth="1.1"
                transform={`rotate(${deg} ${f.cx} ${f.cy})`}
              />
            ))}
            <circle cx={f.cx} cy={f.cy} r={f.r * 0.34} fill={f.core} stroke={INK} strokeWidth="1" />
          </g>
        ))}
        {/* Terracotta pot */}
        <path d="M19 48 L53 48 L48 73 C48 75, 24 75, 24 73 Z" fill="#d9825b" stroke={INK} strokeWidth="1.8" />
        <rect x="16" y="44" width="40" height="7" rx="3" fill="#e89a74" stroke={INK} strokeWidth="1.8" />
      </svg>
    );
  }
  if (variant === 'bonsai') {
    // Front-facing Classic Potted Bonsai Tree
    return (
      <svg viewBox="0 0 80 74" width="100%" height="100%" style={{ display: 'block' }}>
        <ellipse cx="40" cy="68" rx="25" ry="4" fill="rgba(71,60,51,0.14)" />
        {/* Sculpted curved wooden trunk */}
        <path d="M40 50 C34 42, 48 34, 38 23" stroke="#6d4c33" strokeWidth="6.5" strokeLinecap="round" fill="none" />
        <path d="M40 50 C34 42, 48 34, 38 23" stroke={INK} strokeWidth="1.4" strokeLinecap="round" fill="none" opacity="0.4" />
        <path d="M40 38 C32 36, 26 32, 23 28" stroke="#6d4c33" strokeWidth="4.2" strokeLinecap="round" fill="none" />
        <path d="M41 32 C49 30, 55 26, 58 23" stroke="#6d4c33" strokeWidth="4" strokeLinecap="round" fill="none" />
        {/* 3 Layered Emerald Foliage Clouds */}
        <ellipse cx="22" cy="25" rx="14" ry="8.5" fill="#2e7d32" stroke={INK} strokeWidth="1.6" />
        <ellipse cx="21" cy="23" rx="9" ry="4.5" fill="#66bb6a" opacity="0.55" />
        <ellipse cx="58" cy="22" rx="14" ry="8.5" fill="#2e7d32" stroke={INK} strokeWidth="1.6" />
        <ellipse cx="57" cy="20" rx="9" ry="4.5" fill="#66bb6a" opacity="0.55" />
        <ellipse cx="39" cy="15" rx="17" ry="10" fill="#388e3c" stroke={INK} strokeWidth="1.6" />
        <ellipse cx="38" cy="12" rx="11" ry="5" fill="#81c784" opacity="0.55" />
        {/* Shallow ceramic bonsai dish */}
        <path d="M16 52 L64 52 L59 65 L21 65 Z" fill="#9c7a5b" stroke={INK} strokeWidth="1.8" />
        <rect x="13" y="48" width="54" height="5.5" rx="2.5" fill="#b89472" stroke={INK} strokeWidth="1.8" />
      </svg>
    );
  }
  // Default (`leaf`): Classic Front-Facing Terracotta Potted Plant (exact Image 2 style!)
  return (
    <svg viewBox="0 0 72 82" width="100%" height="100%" style={{ display: 'block' }}>
      <ellipse cx="36" cy="76" rx="19" ry="4" fill="rgba(71,60,51,0.14)" />
      {/* Upright Botanical Pointed Leaves */}
      <path d="M35 47 C20 42, 11 28, 17 16 C25 19, 32 32, 35 47 Z" fill="#4f9460" stroke={INK} strokeWidth="1.6" />
      <path d="M37 47 C52 42, 61 28, 55 16 C47 19, 40 32, 37 47 Z" fill="#3e8050" stroke={INK} strokeWidth="1.6" />
      <path d="M36 47 C27 36, 23 18, 30 9 C36 16, 38 30, 36 47 Z" fill="#5aa86c" stroke={INK} strokeWidth="1.6" />
      <path d="M36 47 C43 34, 49 19, 43 10 C37 18, 35 32, 36 47 Z" fill="#479059" stroke={INK} strokeWidth="1.6" />
      <path d="M36 47 C32 35, 33 20, 36 7 C39 20, 40 35, 36 47 Z" fill="#6cc07d" stroke={INK} strokeWidth="1.6" />
      {/* Warm Terracotta Pot with Crisp Rim */}
      <path d="M20 49 L52 49 L47 73 C47 75, 25 75, 25 73 Z" fill="#d9825b" stroke={INK} strokeWidth="1.8" />
      <rect x="17" y="45" width="38" height="6.5" rx="2.8" fill="#e69771" stroke={INK} strokeWidth="1.8" />
      <path d="M26 53 L28 70" stroke="#f2b89b" strokeWidth="1.8" strokeLinecap="round" opacity="0.6" />
    </svg>
  );
}

// Compact crisp 16×16 Front-Facing 2.5D icon for Left Object Palette buttons
function PaletteMiniIcon({ item }) {
  if (item.type === 'desk') {
    const sc = item.seatCount || 2;
    return (
      <svg viewBox="0 0 22 22" width="16" height="16" style={{ flexShrink: 0 }}>
        <rect x="2" y="3" width="18" height="7" rx="1.8" fill="#e6c28f" stroke={INK} strokeWidth="1.3" />
        <line x1="5" y1="10" x2="5" y2="12.5" stroke={INK} strokeWidth="1.5" />
        <line x1="17" y1="10" x2="17" y2="12.5" stroke={INK} strokeWidth="1.5" />
        {Array.from({ length: sc }).map((_, i) => {
          const segW = 18 / sc;
          return (
            <rect
              key={i}
              x={2.5 + i * segW}
              y="13.5"
              width={Math.max(3, segW - 1.5)}
              height="6"
              rx="1.5"
              fill="#ffffff"
              stroke="#94a3b8"
              strokeWidth="1.1"
            />
          );
        })}
      </svg>
    );
  }
  if (item.type === 'teacher_desk') {
    return (
      <svg viewBox="0 0 22 22" width="16" height="16" style={{ flexShrink: 0 }}>
        <rect x="7" y="2" width="8" height="6" rx="2" fill="#55677a" stroke={INK} strokeWidth="1.2" />
        <rect x="2" y="8" width="18" height="9" rx="1.5" fill="#e6c28f" stroke={INK} strokeWidth="1.3" />
        <line x1="4.5" y1="17" x2="4.5" y2="20" stroke={INK} strokeWidth="1.6" />
        <line x1="17.5" y1="17" x2="17.5" y2="20" stroke={INK} strokeWidth="1.6" />
      </svg>
    );
  }
  if (item.type === 'whiteboard') {
    return (
      <svg viewBox="0 0 22 22" width="16" height="16" style={{ flexShrink: 0 }}>
        <rect x="2" y="4" width="18" height="12" rx="1.5" fill="#2d5a43" stroke="#b98952" strokeWidth="1.8" />
        <line x1="1.5" y1="17" x2="20.5" y2="17" stroke={INK} strokeWidth="1.6" />
      </svg>
    );
  }
  if (item.type === 'altar') {
    return (
      <svg viewBox="0 0 22 22" width="16" height="16" style={{ flexShrink: 0 }}>
        <rect x="3" y="10" width="16" height="8" rx="1.5" fill="#fde68a" stroke={INK} strokeWidth="1.3" />
        <path d="M11 3 L14.5 10 L7.5 10 Z" fill="#d97706" stroke={INK} strokeWidth="1.1" />
      </svg>
    );
  }
  if (item.type === 'flower') {
    return (
      <svg viewBox="0 0 22 22" width="16" height="16" style={{ flexShrink: 0 }}>
        <path d="M11 12 C7 8, 7 3, 11 2 C15 3, 15 8, 11 12 Z" fill={item.variant === 'lotus' ? '#db2777' : item.variant === 'rose' ? '#e11d48' : '#3e8050'} stroke={INK} strokeWidth="1.1" />
        <path d="M6 12 L16 12 L14.5 19.5 L7.5 19.5 Z" fill="#d9825b" stroke={INK} strokeWidth="1.2" />
      </svg>
    );
  }
  if (item.type === 'door') {
    return (
      <svg viewBox="0 0 22 22" width="16" height="16" style={{ flexShrink: 0 }}>
        <rect x="4" y="2" width="14" height="18" rx="1.2" fill="#e2be8d" stroke={INK} strokeWidth="1.3" />
        <rect x="11.5" y="5" width="4" height="5.5" rx="0.6" fill="#bae6fd" stroke={INK} strokeWidth="0.9" />
        <circle cx="14.5" cy="13" r="1.1" fill={INK} />
      </svg>
    );
  }
  if (item.type === 'window') {
    return (
      <svg viewBox="0 0 22 22" width="16" height="16" style={{ flexShrink: 0 }}>
        <rect x="4" y="3" width="14" height="16" rx="1.2" fill="#bae6fd" stroke={INK} strokeWidth="1.3" />
        <line x1="11" y1="3" x2="11" y2="19" stroke={INK} strokeWidth="1.1" />
        <line x1="4" y1="11" x2="18" y2="11" stroke={INK} strokeWidth="1.1" />
      </svg>
    );
  }
  if (item.type === 'trash') {
    return (
      <svg viewBox="0 0 22 22" width="16" height="16" style={{ flexShrink: 0 }}>
        <path d="M6 7 L16 7 L14.8 19 L7.2 19 Z" fill="#b8c2cc" stroke={INK} strokeWidth="1.3" />
        <path d="M5 7 C6 3.5, 16 3.5, 17 7 Z" fill="#cbd5e1" stroke={INK} strokeWidth="1.3" />
      </svg>
    );
  }
  if (item.type === 'bookshelf') {
    return (
      <svg viewBox="0 0 22 22" width="16" height="16" style={{ flexShrink: 0 }}>
        <rect x="3" y="3" width="16" height="16" rx="1.5" fill="#e5c290" stroke={INK} strokeWidth="1.3" />
        <line x1="3" y1="11" x2="19" y2="11" stroke={INK} strokeWidth="1.2" />
        <rect x="5" y="5" width="2.5" height="5.5" fill="#dc2626" />
        <rect x="8.5" y="5" width="2.5" height="5.5" fill="#0d9488" />
        <rect x="12" y="5" width="2.5" height="5.5" fill="#2563eb" />
      </svg>
    );
  }
  if (item.type === 'fan') {
    return (
      <svg viewBox="0 0 22 22" width="16" height="16" style={{ flexShrink: 0 }}>
        <circle cx="11" cy="9" r="6.5" fill="#e0f2fe" stroke={INK} strokeWidth="1.3" />
        <path d="M11 9 L11 4 M11 9 L15.5 11 M11 9 L6.5 11" stroke="#0284c7" strokeWidth="1.8" strokeLinecap="round" />
        <line x1="11" y1="15.5" x2="11" y2="19.5" stroke={INK} strokeWidth="1.6" />
        <line x1="7" y1="19.5" x2="15" y2="19.5" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (item.type === 'ac') {
    return (
      <svg viewBox="0 0 22 22" width="16" height="16" style={{ flexShrink: 0 }}>
        <rect x="2" y="5" width="18" height="8" rx="2" fill="#ffffff" stroke={INK} strokeWidth="1.3" />
        <line x1="5" y1="10.5" x2="17" y2="10.5" stroke="#0284c7" strokeWidth="1.3" />
        <line x1="7" y1="15.5" x2="8.5" y2="18" stroke="#38bdf8" strokeWidth="1.3" strokeLinecap="round" />
        <line x1="13.5" y1="15.5" x2="15" y2="18" stroke="#38bdf8" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
    );
  }
  if (item.type === 'pillar') {
    return (
      <svg viewBox="0 0 22 22" width="16" height="16" style={{ flexShrink: 0 }}>
        <rect x="6" y="4" width="10" height="14" rx="1" fill="#d6d3d1" stroke={INK} strokeWidth="1.3" />
        <rect x="4" y="2.5" width="14" height="2.5" rx="0.8" fill="#a8a29e" stroke={INK} strokeWidth="1.1" />
        <rect x="4" y="17" width="14" height="2.5" rx="0.8" fill="#a8a29e" stroke={INK} strokeWidth="1.1" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 22 22" width="16" height="16" style={{ flexShrink: 0 }}>
      <rect x="2" y="5" width="18" height="12" rx="6" fill="#ffffff" stroke={INK} strokeWidth="1.3" />
      <line x1="6" y1="11" x2="16" y2="11" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function ClassroomObjectVisual({
  item,
  room,
  isSelected,
  activeSeatIdx = -1,
  canEdit,
  highlightStudentIds,
  onSelectSeat,
  onSeatDropStudent,
  onSeatDragStart
}) {
  const accent = item.color || '#d8ae78';
  const rot = Number(item.rotation) || 0;

  if (item.type === 'desk') {
    // Exact Reference Image 1 Style:
    // Rounded cream card -> Illustrated light-oak wooden bench with legs + bold `តុទី ១` on top,
    // and individual rounded white student seat boxes neatly underneath!
    const seats = Array.isArray(item.seats) ? item.seats : createDeskSeats(item.seatCount || 2);
    const showPhotos = room.showPhotos !== false;
    const showStudentIds = room.showStudentIds !== false;
    const showSeatNumbers = room.showSeatNumbers !== false;
    const nameFontSpec =
      STUDENT_NAME_FONTS.find((f) => f.id === (room.studentNameFont || 'kantumruy')) ||
      STUDENT_NAME_FONTS[0];
    const nameSizeSpec =
      STUDENT_NAME_SIZES.find((s) => s.id === (room.studentNameSize || 'large')) ||
      STUDENT_NAME_SIZES[1];
    const deskHeaderH = item.h >= 108 ? 32 : 27;
    const slotW = Math.max(44, (item.w - 10 - (seats.length - 1) * 4) / Math.max(1, seats.length));
    const slotH = Math.max(28, item.h - deskHeaderH - 12);
    const isVerticalSeatCard = showPhotos && slotH >= 74 && slotW <= 145;
    const isCompactDesk = slotH < 44 || slotW < 82;
    const photoH = isVerticalSeatCard
      ? clamp(Math.round(slotH * (showStudentIds ? 0.48 : 0.54)), 34, 68)
      : clamp(Math.round(Math.min(slotH - 8, slotW * 0.48)), 26, 66);
    const photoW = Math.round(photoH * 0.8);
    const avatarSize = isVerticalSeatCard
      ? clamp(Math.round(slotH * 0.36), 26, 46)
      : clamp(Math.round(slotH - 12), 22, 42);
    const rawBaseNameSize = isVerticalSeatCard
      ? clamp(Number((slotW * 0.118).toFixed(1)), 10.2, 13.8)
      : showPhotos
        ? clamp(Number(Math.min(slotH * 0.235, Math.max(46, slotW - photoW) * 0.145).toFixed(1)), 9.6, 15.2)
        : clamp(Number(Math.min(slotH * 0.27, slotW * 0.13).toFixed(1)), 10.5, 16);
    const baseNameFontSize = clamp(
      Number((rawBaseNameSize * nameFontSpec.scaleFactor * nameSizeSpec.mult).toFixed(1)),
      9.4,
      isVerticalSeatCard ? 16.5 : 19
    );
    const idFontSize = clamp(Number((baseNameFontSize * 0.64).toFixed(1)), 8.2, 11.4);
    const deskTitleFontSize = clamp(Number((item.h * 0.098).toFixed(1)), 8.6, 11.4);
    const useCustomWood = item.color && item.color !== '#d97706' && item.color !== '#d8ae78';
    const woodBg = useCustomWood
      ? `linear-gradient(180deg, ${accent}dd 0%, ${accent} 100%)`
      : 'linear-gradient(180deg, #efd4a8 0%, #dfb680 65%, #d2a367 100%)';
    const deskTextColor = useCustomWood && ['#1e293b', '#475569', '#4f46e5', '#2563eb', '#15803d', '#0f766e', '#92400e', '#be185d'].includes(accent)
      ? '#ffffff'
      : '#3b2612';

    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          background: '#fffdf8',
          border: isSelected ? '2px solid #2563eb' : '1.4px solid #c9bfae',
          borderRadius: 10,
          boxShadow: isSelected
            ? '0 0 0 3px rgba(37, 99, 235, 0.25), 0 4px 12px rgba(71, 60, 51, 0.14)'
            : '0 2px 5px rgba(71, 60, 51, 0.08)',
          padding: '4px 5px 5px',
          display: 'flex',
          flexDirection: 'column',
          gap: 3,
          boxSizing: 'border-box',
          overflow: 'hidden'
        }}
      >
        {/* Illustrated Wooden School Desk Plank with Visible Front Legs */}
        <div style={{ position: 'relative', flexShrink: 0, paddingBottom: 4 }}>
          {/* Left & Right Wooden Desk Legs peeking right underneath */}
          <div
            style={{
              position: 'absolute',
              left: 14,
              bottom: 0,
              width: 9,
              height: 6,
              background: '#b68952',
              border: `1.2px solid ${INK}`,
              borderTop: 'none',
              borderRadius: '0 0 2px 2px'
            }}
          />
          <div
            style={{
              position: 'absolute',
              right: 14,
              bottom: 0,
              width: 9,
              height: 6,
              background: '#b68952',
              border: `1.2px solid ${INK}`,
              borderTop: 'none',
              borderRadius: '0 0 2px 2px'
            }}
          />
          {/* Main Wooden Desk Surface */}
          <div
            style={{
              position: 'relative',
              background: woodBg,
              border: `1.5px solid ${INK}`,
              borderBottomWidth: 2.4,
              borderRadius: 5,
              padding: isCompactDesk ? '1px 22px' : '1.5px 24px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.45)'
            }}
          >
            <span
              style={{
                fontFamily: MOUL_FONT,
                fontSize: deskTitleFontSize,
                color: deskTextColor,
                whiteSpace: 'nowrap',
                lineHeight: 1.72,
                padding: '0.5px 0'
              }}
            >
              {item.label || 'តុសិស្ស'}
            </span>
            <span
              style={{
                position: 'absolute',
                right: 5,
                fontFamily: SIEMREAP_FONT,
                fontSize: 7.4,
                fontWeight: 800,
                color: deskTextColor,
                opacity: 0.72,
                lineHeight: 1.5
              }}
            >
              {toKhmerDigits(seats.filter((s) => s?.studentName).length)}/{toKhmerDigits(seats.length)}
            </span>
          </div>
        </div>

        {/* Student Seat Cards Underneath Wooden Desk */}
        <div
          style={{
            flex: '1 1 auto',
            display: 'grid',
            gridTemplateColumns: `repeat(${seats.length}, minmax(0, 1fr))`,
            gap: 4,
            minHeight: 0,
            alignItems: 'stretch'
          }}
        >
          {seats.map((seat, seatIdx) => {
            const hasStudent = Boolean(String(seat?.studentName || '').trim());
            const isSeatTargeted = canEdit && activeSeatIdx === seatIdx;
            const isHighlighted =
              hasStudent &&
              highlightStudentIds &&
              ((seat.studentId && highlightStudentIds.has(String(seat.studentId))) ||
                highlightStudentIds.has(`name:${String(seat.studentName).trim()}`));
            const hasPhoto = showPhotos && isValidPhotoSrc(seat?.photoUrl);
            const studentLabel = getStudentShortLabel(seat.studentName);
            const studentCode = String(seat?.studentCode || '').trim();
            const nameFontSize =
              studentLabel.length > 15
                ? Math.max(9.2, Number((baseNameFontSize * 0.86).toFixed(1)))
                : studentLabel.length > 12
                  ? Math.max(9.6, Number((baseNameFontSize * 0.92).toFixed(1)))
                  : baseNameFontSize;

            return (
              <div
                key={seatIdx}
                draggable={Boolean(canEdit && hasStudent)}
                onDragStart={(e) => {
                  if (!canEdit || !hasStudent) return;
                  e.stopPropagation();
                  onSeatDragStart?.(e, {
                    source: 'seat',
                    deskId: item.id,
                    seatIdx,
                    studentId: seat.studentId,
                    studentCode,
                    studentName: seat.studentName,
                    photoUrl: seat.photoUrl || ''
                  });
                }}
                onDragOver={(e) => {
                  if (!canEdit) return;
                  e.preventDefault();
                  e.stopPropagation();
                }}
                onDrop={(e) => {
                  if (!canEdit) return;
                  e.preventDefault();
                  e.stopPropagation();
                  onSeatDropStudent?.(e, item.id, seatIdx);
                }}
                onClick={(e) => {
                  if (!canEdit) return;
                  e.stopPropagation();
                  onSelectSeat?.(item.id, seatIdx, e.currentTarget);
                }}
                title={
                  hasStudent
                    ? `${seat.studentName}${canEdit ? ' (ចុចដើម្បីជ្រើស/ប្ដូរ ឬអូសប្ដូរកៅអី)' : ''}`
                    : canEdit
                      ? 'កៅអីទំនេរ — ចុច ឬអូសឈ្មោះសិស្សមកទម្លាក់'
                      : 'កៅអីទំនេរ'
                }
                style={{
                  position: 'relative',
                  display: 'flex',
                  flexDirection: isVerticalSeatCard ? 'column' : 'row',
                  alignItems: 'center',
                  justifyContent: isVerticalSeatCard ? 'center' : (hasPhoto ? 'flex-start' : 'center'),
                  gap: isVerticalSeatCard ? 2 : (isCompactDesk ? 3.5 : 5.5),
                  padding: isVerticalSeatCard ? '3px 4px 2px' : (isCompactDesk ? '2px 4px' : '2px 6px'),
                  borderRadius: 6,
                  border: isHighlighted
                    ? '2px solid #dc2626'
                    : isSeatTargeted
                      ? '2px solid #2563eb'
                      : hasStudent
                        ? '1.2px solid #b8ae9e'
                        : '1.2px dashed #cbc3b6',
                  background: isHighlighted
                    ? '#fef2f2'
                    : isSeatTargeted
                      ? '#eff6ff'
                      : hasStudent
                        ? '#ffffff'
                        : '#f9f6f0',
                  boxShadow: isHighlighted
                    ? '0 0 0 3px rgba(220,38,38,0.22)'
                    : isSeatTargeted
                      ? '0 0 0 2.5px rgba(37,99,235,0.22)'
                      : 'none',
                  cursor: canEdit ? 'pointer' : 'default',
                  minWidth: 0,
                  overflow: 'visible'
                }}
              >
                {showSeatNumbers && (
                  <span
                    style={{
                      position: 'absolute',
                      top: 1.5,
                      right: 3.5,
                      fontSize: isVerticalSeatCard ? 8.2 : 7.5,
                      fontWeight: 800,
                      color: isHighlighted ? '#dc2626' : isSeatTargeted ? '#2563eb' : '#9c9284',
                      lineHeight: 1.25
                    }}
                  >
                    {toKhmerDigits(seat.seatNo || seatIdx + 1)}
                  </span>
                )}

                {hasStudent ? (
                  <>
                    {showPhotos && (
                      hasPhoto ? (
                        <img
                          src={seat.photoUrl}
                          alt={seat.studentName}
                          crossOrigin="anonymous"
                          style={{
                            width: photoW,
                            height: photoH,
                            borderRadius: 5,
                            objectFit: 'cover',
                            objectPosition: 'top center',
                            border: '1.2px solid #d6cfc2',
                            flexShrink: 0,
                            background: '#f1f5f9'
                          }}
                        />
                      ) : (
                        <div
                          style={{
                            width: avatarSize,
                            height: avatarSize,
                            borderRadius: '50%',
                            background: '#fef3c7',
                            color: '#92400e',
                            border: '1.2px solid #e5b869',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontFamily: SIEMREAP_FONT,
                            fontSize: Math.max(9.5, Math.round(avatarSize * 0.42)),
                            fontWeight: 700,
                            flexShrink: 0
                          }}
                        >
                          {getStudentInitial(seat.studentName)}
                        </div>
                      )
                    )}
                    <div
                      style={{
                        flex: '1 1 auto',
                        minWidth: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'center',
                        alignItems: isVerticalSeatCard || !showPhotos ? 'center' : 'flex-start'
                      }}
                    >
                      <div
                        style={{
                          fontFamily: nameFontSpec.family,
                          fontSize: nameFontSize,
                          fontWeight: nameFontSpec.weight,
                          color: isHighlighted ? '#991b1b' : '#0f172a',
                          lineHeight:
                            showStudentIds && studentCode
                              ? Math.max(1.38, Number((nameFontSpec.lineHeight - 0.08).toFixed(2)))
                              : nameFontSpec.lineHeight,
                          padding: showStudentIds && studentCode ? '0' : '1px 0',
                          textAlign: isVerticalSeatCard || !showPhotos ? 'center' : 'left',
                          overflow: 'visible',
                          overflowWrap: 'break-word',
                          maxWidth: '100%'
                        }}
                      >
                        {studentLabel}
                      </div>
                      {showStudentIds && studentCode ? (
                        <div
                          style={{
                            fontFamily: "'Plus Jakarta Sans', 'Kantumruy Pro', sans-serif",
                            fontSize: idFontSize,
                            fontWeight: 700,
                            color: isHighlighted ? '#b91c1c' : '#475569',
                            background: isHighlighted ? '#fee2e2' : '#f1f5f9',
                            border: `1px solid ${isHighlighted ? '#fca5a5' : '#e2e8f0'}`,
                            borderRadius: 4,
                            padding: '0px 5px',
                            lineHeight: 1.28,
                            marginTop: 1,
                            letterSpacing: 0.25,
                            whiteSpace: 'nowrap'
                          }}
                        >
                          ID: {studentCode}
                        </div>
                      ) : null}
                    </div>
                  </>
                ) : (
                  <span
                    style={{
                      fontFamily: SIEMREAP_FONT,
                      fontSize: Math.max(9, Math.round(baseNameFontSize * 0.78)),
                      color: isSeatTargeted ? '#1d4ed8' : '#9c9284',
                      fontWeight: isSeatTargeted ? 700 : 500,
                      lineHeight: 1.65
                    }}
                  >
                    {canEdit ? '+ ដាក់សិស្ស' : 'ទំនេរ'}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (item.type === 'teacher_desk') {
    // Exact Reference Image 1 & 2 Front-Facing Illustrated Teacher Desk + Slate Chair + Potted Plant & Books!
    const useCustomWood = item.color && !['#92400e', '#d5a86e', '#d97706'].includes(item.color);
    const deskFrontFill = useCustomWood ? accent : '#dfba88';
    const deskTopFill = useCustomWood ? accent : '#edd0a5';
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          filter: isSelected ? 'drop-shadow(0 0 4px rgba(37,99,235,0.55))' : 'drop-shadow(0 2px 3px rgba(71,60,51,0.14))'
        }}
      >
        <svg viewBox="0 0 180 104" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
          {/* Teacher's Chair Behind Desk (Slate-Blue Ergonomic Chair like Image 1 & 2) */}
          <rect x="65" y="10" width="50" height="36" rx="11" fill="#5d7285" stroke={INK} strokeWidth="2.2" />
          <rect x="71" y="15" width="38" height="24" rx="7" fill="#70879c" opacity="0.55" />
          {/* Chair armrests */}
          <rect x="57" y="26" width="8" height="16" rx="3.5" fill="#465768" stroke={INK} strokeWidth="1.8" />
          <rect x="115" y="26" width="8" height="16" rx="3.5" fill="#465768" stroke={INK} strokeWidth="1.8" />
          {/* Chair bottom legs peeking below desk */}
          <line x1="72" y1="84" x2="70" y2="96" stroke="#465768" strokeWidth="4" strokeLinecap="round" />
          <line x1="108" y1="84" x2="110" y2="96" stroke="#465768" strokeWidth="4" strokeLinecap="round" />

          {/* Small Cute Terracotta Potted Plant on Left of Desk (exact Image 2 detail!) */}
          <path d="M29 36 C21 31, 20 21, 26 16 C30 20, 31 28, 30 36 Z" fill="#4f9460" stroke={INK} strokeWidth="1.5" />
          <path d="M31 36 C36 28, 41 20, 36 14 C31 19, 30 28, 31 36 Z" fill="#63ad75" stroke={INK} strokeWidth="1.5" />
          <path d="M23 36 L39 36 L36.5 47 L25.5 47 Z" fill="#d9825b" stroke={INK} strokeWidth="1.6" />
          <rect x="21" y="34" width="20" height="3.5" rx="1.5" fill="#e69771" stroke={INK} strokeWidth="1.4" />

          {/* Neat Stack of Books on Right of Desk (exact Image 2 detail!) */}
          <rect x="128" y="39" width="29" height="7" rx="1.5" fill="#4f7c8a" stroke={INK} strokeWidth="1.5" />
          <rect x="131" y="32" width="25" height="7" rx="1.5" fill="#c97b58" stroke={INK} strokeWidth="1.5" />
          <line x1="134" y1="42.5" x2="153" y2="42.5" stroke="#ffffff" strokeWidth="1.3" opacity="0.8" />
          <line x1="136" y1="35.5" x2="152" y2="35.5" stroke="#fef3c7" strokeWidth="1.3" opacity="0.8" />

          {/* Wooden Desk Legs (Left & Right) */}
          <rect x="18" y="84" width="11" height="16" rx="2" fill="#ba8c56" stroke={INK} strokeWidth="2" />
          <rect x="151" y="84" width="11" height="16" rx="2" fill="#ba8c56" stroke={INK} strokeWidth="2" />

          {/* Wooden Desk Front Panel */}
          <rect x="14" y="51" width="152" height="36" rx="2.5" fill={deskFrontFill} stroke={INK} strokeWidth="2.2" />
          {/* Subtle wood grain lines */}
          <line x1="22" y1="62" x2="62" y2="62" stroke="#c39560" strokeWidth="1.1" opacity="0.55" />
          <line x1="122" y1="77" x2="158" y2="77" stroke="#c39560" strokeWidth="1.1" opacity="0.55" />

          {/* Beveled Wooden Desk Top Surface Ledge */}
          <rect x="8" y="44" width="164" height="9" rx="3" fill={deskTopFill} stroke={INK} strokeWidth="2.2" />
        </svg>

        {/* Crisp Khmer Label Centered on Wooden Front Panel */}
        <div
          style={{
            position: 'absolute',
            left: '10%',
            right: '10%',
            top: '50%',
            textAlign: 'center',
            pointerEvents: 'none',
            lineHeight: 1.65
          }}
        >
          <div style={{ fontFamily: MOUL_FONT, fontSize: 9.8, color: '#3b2612', lineHeight: 1.68 }}>
            {item.label || 'តុគ្រូ'}
          </div>
          {room.teacherName ? (
            <div
              style={{
                fontFamily: SIEMREAP_FONT,
                fontSize: 8.6,
                fontWeight: 700,
                color: '#473c33',
                whiteSpace: 'nowrap',
                lineHeight: 1.55
              }}
            >
              {room.teacherName}
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  if (item.type === 'whiteboard') {
    // Exact Reference Image 1 & 2 Green Chalkboard with Light-Oak Wooden Frame, Chalk Tray & Eraser!
    const boardFill = item.color && item.color !== '#15803d' ? accent : '#2c5942';
    const isTall = item.h >= 44;
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          boxSizing: 'border-box',
          filter: isSelected ? 'drop-shadow(0 0 4px rgba(37,99,235,0.55))' : 'drop-shadow(0 2px 4px rgba(71,60,51,0.16))'
        }}
      >
        {/* Main Wooden-Framed Chalkboard (html2canvas-safe real nested borders + solid/linear green fill) */}
        <div
          style={{
            flex: '1 1 auto',
            minHeight: 0,
            backgroundColor: '#d5a770',
            border: `1.8px solid ${INK}`,
            borderRadius: 4,
            padding: isTall ? 4 : 3,
            display: 'flex',
            boxSizing: 'border-box'
          }}
        >
        <div
          style={{
            flex: '1 1 auto',
            minHeight: 0,
            backgroundColor: '#23513a',
            backgroundImage: `linear-gradient(180deg, ${boardFill} 0%, #1d4230 100%)`,
            border: `1.3px solid ${INK}`,
            borderRadius: 2,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffffff',
            fontFamily: MOUL_FONT,
            fontSize: isTall ? 15.5 : 10.5,
            letterSpacing: 0.6,
            textShadow: '0 1px 2px rgba(0,0,0,0.32)',
            position: 'relative',
            boxSizing: 'border-box'
          }}
        >
          <span>{item.label || 'ក្ដារខៀន'}</span>
          {/* Chalk sticks + 2-tone wooden felt eraser sitting on ledge */}
          <span
            style={{
              position: 'absolute',
              bottom: 1,
              left: '26%',
              width: isTall ? 18 : 13,
              height: 3.5,
              borderRadius: 1.5,
              background: '#ffffff',
              border: `0.7px solid ${INK}`
            }}
          />
          <span
            style={{
              position: 'absolute',
              bottom: 1,
              right: '24%',
              width: isTall ? 16 : 12,
              height: 3.5,
              borderRadius: 1.5,
              background: '#ffffff',
              border: `0.7px solid ${INK}`,
              transform: 'rotate(-8deg)'
            }}
          />
          <span
            style={{
              position: 'absolute',
              bottom: 0.5,
              right: '11%',
              width: isTall ? 28 : 20,
              height: isTall ? 9 : 6,
              borderRadius: 2,
              background: 'linear-gradient(180deg, #e2b884 0%, #e2b884 55%, #4b3d33 55%, #4b3d33 100%)',
              border: `1.2px solid ${INK}`
            }}
          />
        </div>
        </div>
        {/* Prominent Bottom Wooden Chalk Tray */}
        <div
          style={{
            height: isTall ? 7 : 5,
            margin: '0 -4px',
            background: 'linear-gradient(180deg, #e5be8c 0%, #c6965d 100%)',
            border: `1.6px solid ${INK}`,
            borderRadius: 2.5,
            flexShrink: 0
          }}
        />
      </div>
    );
  }

  if (item.type === 'altar') {
    // Front-Facing Warm Illustrated Khmer Golden Shrine Altar
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          filter: isSelected ? 'drop-shadow(0 0 4px rgba(37,99,235,0.55))' : 'drop-shadow(0 2px 3px rgba(71,60,51,0.14))'
        }}
      >
        <svg viewBox="0 0 120 74" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
          {/* Radiant golden halo behind shrine */}
          <circle cx="60" cy="22" r="14" fill="#fef08a" stroke="#d97706" strokeWidth="1.2" strokeDasharray="2.5 2" />
          {/* Serene stylized golden lotus-throne Buddha silhouette */}
          <path d="M60 11 C63 14, 63.5 18, 60 20 C56.5 18, 57 14, 60 11 Z" fill="#b45309" />
          <path d="M51 31 C52 24, 56 20, 60 20 C64 20, 68 24, 69 31 Z" fill="#d97706" stroke={INK} strokeWidth="1.3" />
          <path d="M44 35 C49 30, 71 30, 76 35 L72 39 L48 39 Z" fill="#f59e0b" stroke={INK} strokeWidth="1.4" />
          {/* Twin Left & Right Pink Lotus Offering Vases */}
          <path d="M23 39 L31 39 L29 31 L25 31 Z" fill="#d97706" stroke={INK} strokeWidth="1.2" />
          <circle cx="27" cy="28" r="4" fill="#ec4899" stroke={INK} strokeWidth="1" />
          <path d="M89 39 L97 39 L95 31 L91 31 Z" fill="#d97706" stroke={INK} strokeWidth="1.2" />
          <circle cx="93" cy="28" r="4" fill="#ec4899" stroke={INK} strokeWidth="1" />
          {/* Carved Golden-Wood Shrine Table & Legs */}
          <rect x="18" y="61" width="8" height="10" rx="1.5" fill="#92400e" stroke={INK} strokeWidth="1.6" />
          <rect x="94" y="61" width="8" height="10" rx="1.5" fill="#92400e" stroke={INK} strokeWidth="1.6" />
          <rect x="14" y="42" width="92" height="21" rx="2.5" fill="#fde68a" stroke={INK} strokeWidth="1.8" />
          <rect x="10" y="38" width="100" height="6" rx="2" fill="#f59e0b" stroke={INK} strokeWidth="1.8" />
        </svg>
        <span
          style={{
            position: 'absolute',
            bottom: '16%',
            left: '50%',
            transform: 'translateX(-50%)',
            fontFamily: MOUL_FONT,
            fontSize: 8.6,
            color: '#78350f',
            whiteSpace: 'nowrap',
            pointerEvents: 'none'
          }}
        >
          {item.label || 'អាសនៈព្រះ'}
        </span>
      </div>
    );
  }

  if (item.type === 'flower') {
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
          filter: isSelected ? 'drop-shadow(0 0 4px rgba(37,99,235,0.55))' : undefined
        }}
      >
        <FlowerSvg variant={item.variant || 'leaf'} color={accent} />
      </div>
    );
  }

  if (item.type === 'door') {
    // 2 Clean Selectable Door Modes:
    // 1) 'swing' (Reference Image 1 wall swing door — hugs top/left/right/bottom walls naturally when rotated!)
    // 2) 'front' (Reference Image 2 tall front-wall wooden classroom door with glass pane & lever handle!)
    const doorWood = item.color && !['#92400e', '#d9b07c'].includes(item.color) ? accent : '#e4c190';
    const doorVariant = item.variant || 'swing';

    if (doorVariant === 'swing') {
      return (
        <div
          style={{
            width: '100%',
            height: '100%',
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'visible',
            filter: isSelected ? 'drop-shadow(0 0 4px rgba(37,99,235,0.55))' : undefined
          }}
        >
          <svg viewBox="0 0 80 68" width="100%" height="100%" preserveAspectRatio="none" style={{ overflow: 'visible' }}>
            {/* Clean wall-opening threshold line */}
            <rect x="8" y="2" width="60" height="7" fill="#faf7f0" />
            <line x1="8" y1="5.5" x2="68" y2="5.5" stroke="#c9bfae" strokeWidth="1.6" strokeDasharray="4 3" />
            {/* Soft warm quarter-circle door swing arc */}
            <path
              d="M 12 7 L 12 61 A 54 54 0 0 0 66 7 Z"
              fill="rgba(216,174,120,0.16)"
              stroke={INK}
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            {/* Solid light-oak open door panel + metallic handle */}
            <rect x="9" y="6" width="7.5" height="55" rx="2" fill={doorWood} stroke={INK} strokeWidth="1.8" />
            <circle cx="19" cy="51" r="2.2" fill="#cbd5e1" stroke={INK} strokeWidth="1.1" />
            {/* Crisp wall jamb posts left & right */}
            <rect x="6" y="2" width="6" height="8" rx="1" fill="#595043" />
            <rect x="64" y="2" width="6" height="8" rx="1" fill="#595043" />
          </svg>
          <span
            style={{
              position: 'absolute',
              left: '55%',
              top: '54%',
              transform: `translate(-50%, -50%) rotate(${-rot}deg)`,
              fontFamily: SIEMREAP_FONT,
              fontSize: 8.2,
              fontWeight: 700,
              color: '#3b2612',
              background: 'rgba(255,255,255,0.96)',
              border: `1.2px solid ${INK}`,
              padding: '1.5px 7px',
              borderRadius: 999,
              whiteSpace: 'nowrap',
              lineHeight: 1.7,
              boxShadow: '0 1px 2px rgba(71,60,51,0.1)'
            }}
          >
            {item.label || 'ទ្វារចេញ-ចូល'}
          </span>
        </div>
      );
    }

    // Tall Proportioned Front-Wall Wooden Classroom Door (exact Reference Image 2 style!)
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'visible',
          filter: isSelected ? 'drop-shadow(0 0 4px rgba(37,99,235,0.55))' : undefined
        }}
      >
        <svg viewBox="0 0 58 86" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
          {/* Outer mitered wooden door casing */}
          <rect x="5" y="3" width="48" height="72" rx="2" fill="#c79b64" stroke={INK} strokeWidth="2" />
          {/* Main tall light-oak door leaf */}
          <rect x="10" y="8" width="38" height="67" rx="1" fill={doorWood} stroke={INK} strokeWidth="1.8" />
          {/* Subtle lower recessed wood panel detail */}
          <rect x="14.5" y="47" width="29" height="22" rx="1.2" fill="#d9b27e" stroke="#b0844e" strokeWidth="1.1" opacity="0.7" />
          {/* Tall sky-blue observation glass window with sheen */}
          <rect x="30" y="14" width="12.5" height="23" rx="1.2" fill="#d8f0fc" stroke={INK} strokeWidth="1.6" />
          <line x1="32.5" y1="33" x2="40" y2="18" stroke="#ffffff" strokeWidth="2" opacity="0.9" />
          {/* Metallic lever handle + escutcheon */}
          <rect x="34.5" y="42" width="9" height="3.2" rx="1.5" fill="#e2e8f0" stroke={INK} strokeWidth="1.2" />
          <circle cx="41.5" cy="43.6" r="2" fill="#cbd5e1" stroke={INK} strokeWidth="1.1" />
          {/* Floor threshold sill line */}
          <line x1="2" y1="75" x2="56" y2="75" stroke={INK} strokeWidth="2" strokeLinecap="round" />
        </svg>
        <span
          style={{
            position: 'absolute',
            bottom: -6,
            left: '50%',
            transform: `translateX(-50%) rotate(${-rot}deg)`,
            fontFamily: SIEMREAP_FONT,
            fontSize: 8.2,
            fontWeight: 700,
            color: '#3b2612',
            background: 'rgba(255,255,255,0.96)',
            border: `1.2px solid ${INK}`,
            padding: '1.5px 7px',
            borderRadius: 999,
            whiteSpace: 'nowrap',
            lineHeight: 1.7
          }}
        >
          {item.label || 'ទ្វារចេញ-ចូល'}
        </span>
      </div>
    );
  }

  if (item.type === 'window') {
    // Crisp Architectural Multi-Pane Sky-Glass Window with ALWAYS-HORIZONTAL Upright `បង្អួច` Pill (zero vertical Khmer distortion!)
    const isVert = item.h > item.w * 1.4;
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'visible',
          filter: isSelected ? 'drop-shadow(0 0 4px rgba(37,99,235,0.55))' : undefined
        }}
      >
        {/* Crisp Architectural Framed Glass Window SVG */}
        {isVert ? (
          <svg viewBox="0 0 28 116" width="100%" height="100%" preserveAspectRatio="none">
            {/* Outer wood/slate window sill casing */}
            <rect x="1.5" y="1.5" width="25" height="113" rx="2.5" fill="#ffffff" stroke={INK} strokeWidth="2.2" />
            {/* Sky-blue glass panes */}
            <rect x="5" y="5" width="18" height="106" rx="1" fill="#cfeefc" stroke={INK} strokeWidth="1.2" />
            {/* Crisp diagonal bright white glass highlights */}
            <line x1="7" y1="24" x2="21" y2="11" stroke="#ffffff" strokeWidth="2.2" opacity="0.85" />
            <line x1="7" y1="32" x2="17" y2="23" stroke="#ffffff" strokeWidth="1.3" opacity="0.7" />
            <line x1="7" y1="88" x2="21" y2="75" stroke="#ffffff" strokeWidth="2.2" opacity="0.85" />
            <line x1="7" y1="96" x2="17" y2="87" stroke="#ffffff" strokeWidth="1.3" opacity="0.7" />
            {/* Horizontal sliding sash mullions */}
            <line x1="4" y1="39" x2="24" y2="39" stroke={INK} strokeWidth="1.8" />
            <line x1="4" y1="77" x2="24" y2="77" stroke={INK} strokeWidth="1.8" />
            <line x1="14" y1="5" x2="14" y2="111" stroke="#7dd3fc" strokeWidth="1.1" />
          </svg>
        ) : (
          <svg viewBox="0 0 116 28" width="100%" height="100%" preserveAspectRatio="none">
            <rect x="1.5" y="1.5" width="113" height="25" rx="2.5" fill="#ffffff" stroke={INK} strokeWidth="2.2" />
            <rect x="5" y="5" width="106" height="18" rx="1" fill="#cfeefc" stroke={INK} strokeWidth="1.2" />
            <line x1="14" y1="21" x2="27" y2="7" stroke="#ffffff" strokeWidth="2.2" opacity="0.85" />
            <line x1="78" y1="21" x2="91" y2="7" stroke="#ffffff" strokeWidth="2.2" opacity="0.85" />
            <line x1="39" y1="4" x2="39" y2="24" stroke={INK} strokeWidth="1.8" />
            <line x1="77" y1="4" x2="77" y2="24" stroke={INK} strokeWidth="1.8" />
            <line x1="5" y1="14" x2="111" y2="14" stroke="#7dd3fc" strokeWidth="1.1" />
          </svg>
        )}

        {/* ALWAYS-HORIZONTAL Upright Pill Label (`បង្អួច` — never clips even when wall expands to A4 paper edge!) */}
        <span
          style={{
            position: 'absolute',
            ...(isVert && item.x <= 2
              ? { left: -1, top: '50%', transform: `translateY(-50%) rotate(${-rot}deg)` }
              : isVert && item.x > 200
                ? { right: -1, top: '50%', transform: `translateY(-50%) rotate(${-rot}deg)` }
                : { left: '50%', top: '50%', transform: `translate(-50%, -50%) rotate(${-rot}deg)` }),
            fontFamily: SIEMREAP_FONT,
            fontSize: 8.5,
            fontWeight: 700,
            color: '#1e3a5f',
            background: '#ffffff',
            border: `1.3px solid ${INK}`,
            padding: '2px 7px',
            borderRadius: 999,
            whiteSpace: 'nowrap',
            lineHeight: 1.72,
            boxShadow: '0 1px 3px rgba(71,60,51,0.14)',
            pointerEvents: 'none'
          }}
        >
          {item.label || 'បង្អួច'}
        </span>
      </div>
    );
  }

  if (item.type === 'trash') {
    // Exact Reference Image 1 & 2 Front-Facing Tapered Gray Classroom Trash Bin!
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          filter: isSelected ? 'drop-shadow(0 0 4px rgba(37,99,235,0.55))' : undefined
        }}
        title={item.label || 'ធុងសំរាម'}
      >
        <svg viewBox="0 0 56 66" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
          <ellipse cx="28" cy="59" rx="15" ry="3.2" fill="rgba(71,60,51,0.14)" />
          {/* Curved swing-top bin lid */}
          <path d="M12 18 C14 7, 42 7, 44 18 Z" fill="#cbd5e1" stroke={INK} strokeWidth="2" />
          <rect x="20" y="10" width="16" height="4.5" rx="2" fill="#94a3b8" stroke={INK} strokeWidth="1.2" />
          {/* Tapered cylindrical gray body */}
          <path d="M11 20 L45 20 L40 57 C39.6 59.2, 16.4 59.2, 16 57 Z" fill="#b8c2cc" stroke={INK} strokeWidth="2" />
          {/* Top rim band */}
          <rect x="9" y="17" width="38" height="5" rx="2.5" fill="#d3dce4" stroke={INK} strokeWidth="2" />
          {/* Subtle vertical shading highlight */}
          <path d="M18 25 L20 53" stroke="#e2e8f0" strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
          <path d="M37 25 L35 53" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
        </svg>
        <span
          style={{
            position: 'absolute',
            bottom: -5,
            left: '50%',
            transform: `translateX(-50%) rotate(${-rot}deg)`,
            fontFamily: SIEMREAP_FONT,
            fontSize: 7.8,
            fontWeight: 700,
            color: '#3b2612',
            background: 'rgba(255,255,255,0.94)',
            border: '1px solid #cbd5e1',
            padding: '1px 5px',
            borderRadius: 4,
            whiteSpace: 'nowrap',
            lineHeight: 1.68
          }}
        >
          {item.label || 'ធុងសំរាម'}
        </span>
      </div>
    );
  }

  if (item.type === 'bookshelf') {
    // Front-Facing Illustrated Light-Oak Classroom Bookcase with 2 Shelves of Colorful Books!
    const shelfWood = item.color && !['#78350f', '#c9975b'].includes(item.color) ? accent : '#dfb680';
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          filter: isSelected ? 'drop-shadow(0 0 4px rgba(37,99,235,0.55))' : 'drop-shadow(0 2px 3px rgba(71,60,51,0.14))'
        }}
      >
        <svg viewBox="0 0 118 68" width="100%" height="100%" preserveAspectRatio="none">
          {/* Outer wooden cabinet */}
          <rect x="3" y="3" width="112" height="60" rx="3" fill={shelfWood} stroke={INK} strokeWidth="2.2" />
          {/* Top Shelf Recess + Upright Books */}
          <rect x="9" y="9" width="100" height="22" rx="1.5" fill="#f7eedd" stroke={INK} strokeWidth="1.4" />
          <rect x="13" y="13" width="8" height="17" rx="1" fill="#dc2626" stroke={INK} strokeWidth="1.1" />
          <rect x="22" y="11" width="9" height="19" rx="1" fill="#0d9488" stroke={INK} strokeWidth="1.1" />
          <rect x="32" y="14" width="7" height="16" rx="1" fill="#2563eb" stroke={INK} strokeWidth="1.1" />
          <rect x="40" y="12" width="8" height="18" rx="1" fill="#f59e0b" stroke={INK} strokeWidth="1.1" />
          <rect x="49" y="14" width="7" height="16" rx="1" fill="#7c3aed" stroke={INK} strokeWidth="1.1" />
          <rect x="66" y="12" width="8" height="18" rx="1" fill="#15803d" stroke={INK} strokeWidth="1.1" />
          <rect x="75" y="14" width="9" height="16" rx="1" fill="#e11d48" stroke={INK} strokeWidth="1.1" />
          <rect x="85" y="11" width="8" height="19" rx="1" fill="#0284c7" stroke={INK} strokeWidth="1.1" />
          <rect x="94" y="14" width="8" height="16" rx="1" fill="#b45309" stroke={INK} strokeWidth="1.1" />
          {/* Bottom Shelf Recess + Upright Books */}
          <rect x="9" y="36" width="100" height="21" rx="1.5" fill="#f7eedd" stroke={INK} strokeWidth="1.4" />
          <rect x="13" y="39" width="9" height="17" rx="1" fill="#0284c7" stroke={INK} strokeWidth="1.1" />
          <rect x="23" y="41" width="8" height="15" rx="1" fill="#d97706" stroke={INK} strokeWidth="1.1" />
          <rect x="32" y="38" width="9" height="18" rx="1" fill="#16a34a" stroke={INK} strokeWidth="1.1" />
          <rect x="42" y="40" width="8" height="16" rx="1" fill="#be185d" stroke={INK} strokeWidth="1.1" />
          <rect x="78" y="39" width="8" height="17" rx="1" fill="#4f46e5" stroke={INK} strokeWidth="1.1" />
          <rect x="87" y="41" width="8" height="15" rx="1" fill="#0f766e" stroke={INK} strokeWidth="1.1" />
          <rect x="96" y="38" width="8" height="18" rx="1" fill="#dc2626" stroke={INK} strokeWidth="1.1" />
        </svg>
        <span
          style={{
            position: 'absolute',
            bottom: -4,
            left: '50%',
            transform: `translateX(-50%) rotate(${-rot}deg)`,
            fontFamily: SIEMREAP_FONT,
            fontSize: 8.2,
            fontWeight: 700,
            color: '#3b2612',
            background: 'rgba(255,255,255,0.95)',
            border: '1px solid #c9bfae',
            padding: '1px 6px',
            borderRadius: 4,
            whiteSpace: 'nowrap',
            lineHeight: 1.68
          }}
        >
          {item.label || 'ទូសៀវភៅ'}
        </span>
      </div>
    );
  }

  if (item.type === 'fan') {
    // Front-Facing Illustrated Classroom Stand/Wall Fan
    const bladeColor = item.color && item.color !== '#0f766e' ? accent : '#0284c7';
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          filter: isSelected ? 'drop-shadow(0 0 4px rgba(37,99,235,0.55))' : undefined
        }}
        title={item.label || 'កង្ហារ'}
      >
        <svg viewBox="0 0 64 74" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
          {/* Base stand */}
          <rect x="28" y="48" width="8" height="16" rx="2" fill="#94a3b8" stroke={INK} strokeWidth="1.8" />
          <ellipse cx="32" cy="65" rx="18" ry="5" fill="#cbd5e1" stroke={INK} strokeWidth="1.8" />
          {/* Protective fan cage */}
          <circle cx="32" cy="28" r="22" fill="#f0f9ff" stroke={INK} strokeWidth="2.2" />
          <circle cx="32" cy="28" r="16" fill="none" stroke="#94a3b8" strokeWidth="1" strokeDasharray="3 2" />
          {/* 4 Curved Fan Blades */}
          {[0, 90, 180, 270].map((deg) => (
            <path
              key={deg}
              d="M32 28 C27 21, 25 13, 31 10 C37 9, 40 16, 36 23 Z"
              fill={bladeColor}
              opacity="0.82"
              stroke={INK}
              strokeWidth="1.1"
              transform={`rotate(${deg} 32 28)`}
            />
          ))}
          <circle cx="32" cy="28" r="5" fill="#ffffff" stroke={INK} strokeWidth="1.8" />
        </svg>
      </div>
    );
  }

  if (item.type === 'ac') {
    // Front-Facing Illustrated Modern Split-Unit Air Conditioner
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          filter: isSelected ? 'drop-shadow(0 0 4px rgba(37,99,235,0.55))' : undefined
        }}
      >
        <svg viewBox="0 0 124 48" width="100%" height="100%" preserveAspectRatio="none">
          <rect x="3" y="3" width="118" height="29" rx="6" fill="#ffffff" stroke={INK} strokeWidth="2" />
          <rect x="8" y="21" width="108" height="6.5" rx="2" fill="#e2e8f0" stroke={INK} strokeWidth="1.1" />
          <line x1="13" y1="24.2" x2="111" y2="24.2" stroke="#64748b" strokeWidth="1.2" />
          <circle cx="109" cy="11" r="2.6" fill="#10b981" stroke={INK} strokeWidth="0.9" />
          {/* Gentle sky-blue cool breeze waves */}
          <path d="M26 37 Q33 43 40 37" stroke="#38bdf8" strokeWidth="2" fill="none" strokeLinecap="round" />
          <path d="M55 37 Q62 43 69 37" stroke="#0284c7" strokeWidth="2" fill="none" strokeLinecap="round" />
          <path d="M84 37 Q91 43 98 37" stroke="#38bdf8" strokeWidth="2" fill="none" strokeLinecap="round" />
        </svg>
        <span
          style={{
            position: 'absolute',
            top: 4,
            left: '50%',
            transform: 'translateX(-50%)',
            fontFamily: SIEMREAP_FONT,
            fontSize: 8,
            fontWeight: 700,
            color: '#334155',
            whiteSpace: 'nowrap'
          }}
        >
          {item.label || 'ម៉ាស៊ីនត្រជាក់'}
        </span>
      </div>
    );
  }

  if (item.type === 'pillar') {
    // Front-Facing Warm Architectural Illustrated Pillar
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}
        title={item.label || 'សសរ'}
      >
        <svg viewBox="0 0 44 54" width="100%" height="100%" preserveAspectRatio="none">
          <rect x="8" y="7" width="28" height="40" rx="1.5" fill="#e7e1d6" stroke={INK} strokeWidth="2" />
          <line x1="15" y1="10" x2="15" y2="44" stroke="#cfc6b6" strokeWidth="2" />
          <line x1="29" y1="10" x2="29" y2="44" stroke="#cfc6b6" strokeWidth="2" />
          <rect x="4" y="3" width="36" height="6" rx="1.8" fill="#d5cbb8" stroke={INK} strokeWidth="2" />
          <rect x="4" y="45" width="36" height="6" rx="1.8" fill="#d5cbb8" stroke={INK} strokeWidth="2" />
        </svg>
      </div>
    );
  }

  // Custom Label / Pill Sign (matching Image 1 rounded pill style e.g. `ផ្លូវដើរ`)
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        background: '#ffffff',
        border: `1.6px solid ${INK}`,
        borderRadius: 999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '2px 10px',
        boxSizing: 'border-box',
        fontFamily: SIEMREAP_FONT,
        fontSize: 10,
        fontWeight: 700,
        color: accent || INK,
        textAlign: 'center',
        boxShadow: '0 1px 3px rgba(71,60,51,0.1)'
      }}
    >
      {item.label || 'ផ្លូវដើរ'}
    </div>
  );
}

// =========================================================================
// Main Component: ClassroomSeatingPlanner
// =========================================================================
export default function ClassroomSeatingPlanner({
  students = [],
  activeYear = '2026',
  isMobile = false,
  canEdit = true,
  initialGradeKey = 'k',
  showLinkManager = true,
  hideInlineLinkButton = false,
  externalLinkPanelOpen = null,
  onLinkPanelOpenChange = null,
  onConfigSaved = null,
  showTelegramExport = true,
  updatedBy = 'admin',
  compactHeader = false
}) {
  // STRICT DEVICE RULE (User Answer A1):
  // PC can edit (when canEdit=true); Mobile is ALWAYS view + download + print ONLY!
  const canActuallyEdit = Boolean(!isMobile && canEdit);

  const [selectedGradeKey, setSelectedGradeKey] = useState(() =>
    normalizeSeatingGradeKey(initialGradeKey)
  );
  const [planState, setPlanState] = useState(null);
  const [loadedPlanYear, setLoadedPlanYear] = useState('');
  const loadingPlan = loadedPlanYear !== String(activeYear);
  const [saveStatus, setSaveStatus] = useState('saved'); // 'saved' | 'saving' | 'dirty' | 'error'
  const [statusToast, setStatusToast] = useState(null);

  // Selection, search, view & editor tools (Unified single + marquee multi-select!)
  const [selectedIds, setSelectedIds] = useState([]);
  const [marqueeBox, setMarqueeBox] = useState(null); // { x, y, w, h } in room canvas coords
  const [alignGuides, setAlignGuides] = useState(EMPTY_ALIGN_GUIDES); // PC live row/col snap guide lines
  const [activeWallDragEdge, setActiveWallDragEdge] = useState(null); // 'left' | 'right' | 'top' | 'bottom' | null
  const floorCanvasRef = useRef(null);
  const justFinishedMarqueeRef = useRef(false);
  const groupSliderUndoRef = useRef(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [localPhotoOverride, setLocalPhotoOverride] = useState(null); // null = follow room.showPhotos; boolean = mobile local toggle
  const [seatPicker, setSeatPicker] = useState(null); // { deskId, seatIdx } | null
  const [seatPickerFilter, setSeatPickerFilter] = useState('unassigned'); // 'unassigned' | 'all'
  const [seatPickerQuery, setSeatPickerQuery] = useState('');
  const [customGuestName, setCustomGuestName] = useState('');
  const [showAutoGridModal, setShowAutoGridModal] = useState(false);
  const [autoGridOpts, setAutoGridOpts] = useState({ cols: 3, rows: 4, seatCount: 2, autoFill: true });

  // Undo / Redo stacks (PC editing)
  const [undoStack, setUndoStack] = useState([]);
  const [redoStack, setRedoStack] = useState([]);

  // PC Stage fit-to-container scaling + optional manual zoom + collapsible edge toolbars
  const stageContainerRef = useRef(null);
  const sheetRef = useRef(null);
  const [stageFitScale, setStageFitScale] = useState(0.85);
  const [manualZoom, setManualZoom] = useState('fit'); // 'fit' | number
  const [leftDockCollapsed, setLeftDockCollapsed] = useState(false);
  const [rightDockCollapsed, setRightDockCollapsed] = useState(false);

  // Export busy state
  const [exportBusy, setExportBusy] = useState(''); // '' | 'png' | 'pdf' | 'print'

  // Admin Public Link Manager state (PC Admin only)
  const [internalLinkPanelOpen, setInternalLinkPanelOpen] = useState(false);
  const linkPanelOpen =
    externalLinkPanelOpen !== null ? Boolean(externalLinkPanelOpen) : internalLinkPanelOpen;
  const setLinkPanelOpen = useCallback(
    (updater) => {
      const next = typeof updater === 'function' ? updater(linkPanelOpen) : Boolean(updater);
      setInternalLinkPanelOpen(next);
      onLinkPanelOpenChange?.(next);
    },
    [linkPanelOpen, onLinkPanelOpenChange]
  );
  const [linkScopeClassOnly, setLinkScopeClassOnly] = useState(false);
  const [linkCfg, setLinkCfg] = useState({
    isOpen: true,
    allowPublicEdit: false,
    pinCode: '',
    pinScope: 'edit'
  });
  const [linkCfgSaving, setLinkCfgSaving] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [sendingLinkTg, setSendingLinkTg] = useState(false);

  // Refs for Cloud save debounce & anti-echo
  const saveTimerRef = useRef(null);
  const lastSavedIsoRef = useRef('');
  const latestPlanRef = useRef(null);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((msg, type = 'success') => {
    setStatusToast({ msg, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setStatusToast(null), 3200);
  }, []);

  // Group provided students cleanly by gradeKey ('k', 'g1', 'g2', 'g3')
  const studentsByGrade = useMemo(() => groupStudentsByGradeKey(students), [students]);
  const studentsByGradeRef = useRef(studentsByGrade);
  useEffect(() => {
    studentsByGradeRef.current = studentsByGrade;
  }, [studentsByGrade]);

  // Publish student roster snapshot to isolated Cloud directory when Admin opens Seating tab inside main App
  useEffect(() => {
    if (!showLinkManager || !students || students.length === 0) return;
    publishSeatingStudentRoster(activeYear, students).catch(() => {});
  }, [activeYear, students, showLinkManager]);

  // Load initial seating plan + subscribe to live updates
  useEffect(() => {
    let alive = true;
    const yearStr = String(activeYear);

    fetchClassroomSeatingPlan(activeYear)
      .then((remote) => {
        if (!alive) return;
        const grouped = studentsByGradeRef.current;
        const rooms = {};
        SEATING_CLASSES.forEach((cls) => {
          const savedRoom = remote?.rooms?.[cls.gradeKey];
          const clsStudents = grouped[cls.gradeKey] || EMPTY_STUDENTS;
          rooms[cls.gradeKey] = savedRoom
            ? hydrateRoomWithLatestStudents(savedRoom, clsStudents)
            : createDefaultRoomLayout(cls.gradeKey, clsStudents);
        });
        const nextPlan = {
          year: activeYear,
          rooms,
          updatedAt: remote?.updatedAt || null
        };
        latestPlanRef.current = nextPlan;
        setPlanState(nextPlan);
        setLoadedPlanYear(yearStr);
      })
      .catch(() => {
        if (!alive) return;
        const grouped = studentsByGradeRef.current;
        const rooms = {};
        SEATING_CLASSES.forEach((cls) => {
          rooms[cls.gradeKey] = createDefaultRoomLayout(cls.gradeKey, grouped[cls.gradeKey] || EMPTY_STUDENTS);
        });
        const nextPlan = { year: activeYear, rooms, updatedAt: null };
        latestPlanRef.current = nextPlan;
        setPlanState(nextPlan);
        setLoadedPlanYear(yearStr);
      });

    const unsub = subscribeToClassroomSeatingPlan(activeYear, (incoming) => {
      if (!alive || !incoming?.rooms) return;
      if (incoming.updatedAt && incoming.updatedAt === lastSavedIsoRef.current) return;
      const grouped = studentsByGradeRef.current;
      setPlanState((prev) => {
        const rooms = {};
        SEATING_CLASSES.forEach((cls) => {
          const r = incoming.rooms[cls.gradeKey] || prev?.rooms?.[cls.gradeKey];
          rooms[cls.gradeKey] = r
            ? hydrateRoomWithLatestStudents(r, grouped[cls.gradeKey] || EMPTY_STUDENTS)
            : createDefaultRoomLayout(cls.gradeKey, grouped[cls.gradeKey] || EMPTY_STUDENTS);
        });
        const merged = { ...incoming, rooms };
        latestPlanRef.current = merged;
        return merged;
      });
    });

    return () => {
      alive = false;
      unsub?.();
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [activeYear]);

  // Keep photos & names fresh whenever students prop changes without resetting user's layout
  useEffect(() => {
    setPlanState((prev) => {
      if (!prev?.rooms) return prev;
      let anyChanged = false;
      const nextRooms = { ...prev.rooms };
      SEATING_CLASSES.forEach((cls) => {
        const r = prev.rooms[cls.gradeKey];
        if (!r) return;
        const hydrated = hydrateRoomWithLatestStudents(r, studentsByGrade[cls.gradeKey] || []);
        if (hydrated !== r) {
          nextRooms[cls.gradeKey] = hydrated;
          anyChanged = true;
        }
      });
      if (!anyChanged) return prev;
      const nextPlan = { ...prev, rooms: nextRooms };
      latestPlanRef.current = nextPlan;
      return nextPlan;
    });
  }, [studentsByGrade]);

  // Load Admin Link Config when Link Manager is enabled
  useEffect(() => {
    if (!showLinkManager) return undefined;
    let alive = true;
    fetchSeatingConfig(activeYear).then((cfg) => {
      if (!alive || !cfg) return;
      setLinkCfg({
        isOpen: cfg.isOpen !== false,
        allowPublicEdit: Boolean(cfg.allowPublicEdit),
        pinCode: String(cfg.pinCode || '').trim(),
        pinScope: cfg.pinScope === 'all' ? 'all' : 'edit'
      });
    });
    return () => {
      alive = false;
    };
  }, [activeYear, showLinkManager]);

  // Current active room & class students (evaluated before stage measurement so Landscape/Portrait switches auto-fit cleanly)
  const activeClassMeta =
    SEATING_CLASSES.find((c) => c.gradeKey === selectedGradeKey) || SEATING_CLASSES[0];
  const classStudents = useMemo(
    () => studentsByGrade[selectedGradeKey] || EMPTY_STUDENTS,
    [studentsByGrade, selectedGradeKey]
  );
  const activeRoom = useMemo(() => {
    const raw = planState?.rooms?.[selectedGradeKey];
    if (raw) return raw;
    return createDefaultRoomLayout(selectedGradeKey, classStudents);
  }, [planState, selectedGradeKey, classStudents]);

  const effectiveRoomForRender = useMemo(() => {
    if (localPhotoOverride === null) return activeRoom;
    return { ...activeRoom, showPhotos: localPhotoOverride };
  }, [activeRoom, localPhotoOverride]);

  const roomOrientation = activeRoom.paperOrientation === 'portrait' ? 'portrait' : 'landscape';
  const roomMetrics = useMemo(
    () => computeRoomCanvasMetrics(roomOrientation, activeRoom.wallInsets),
    [roomOrientation, activeRoom.wallInsets]
  );
  const sheetW = roomMetrics.sheetW || A4_LANDSCAPE_W;
  const sheetH = roomMetrics.sheetH || A4_LANDSCAPE_H;
  const isPortraitSheet = roomOrientation === 'portrait';

  // Measure PC stage container so the entire A4 sheet (Landscape OR Portrait) fits cleanly without clipping
  useEffect(() => {
    if (isMobile) return undefined;
    const el = stageContainerRef.current;
    if (!el) return undefined;
    const recalc = () => {
      const w = el.clientWidth - 24;
      const h = canActuallyEdit
        ? el.clientHeight - 24
        : Math.max(420, (typeof window !== 'undefined' ? window.innerHeight : 900) - 185);
      if (w > 120) {
        const scaleByW = w / sheetW;
        const scaleByH = h > 220 ? h / sheetH : scaleByW;
        setStageFitScale(clamp(Math.min(scaleByW, scaleByH), 0.42, 1.15));
      }
    };
    recalc();
    const rafId = requestAnimationFrame(recalc);
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(recalc);
      ro.observe(el);
      window.addEventListener('resize', recalc);
      return () => {
        cancelAnimationFrame(rafId);
        ro.disconnect();
        window.removeEventListener('resize', recalc);
      };
    }
    window.addEventListener('resize', recalc);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', recalc);
    };
  }, [isMobile, canActuallyEdit, loadingPlan, linkPanelOpen, leftDockCollapsed, rightDockCollapsed, sheetW, sheetH]);

  const isFitZoom =
    manualZoom === 'fit' ||
    !manualZoom ||
    (typeof manualZoom === 'object' && manualZoom.forEdit !== canActuallyEdit);
  const activeScale = isFitZoom
    ? stageFitScale
    : Number(typeof manualZoom === 'object' ? manualZoom.value : manualZoom) || stageFitScale;

  const activeFloorTheme =
    FLOOR_THEMES.find((t) => t.id === activeRoom.floorTheme) || FLOOR_THEMES[0];

  // Smart Singleton Palette Filter: hide unique room fixtures (តុគ្រូ, ក្ដារខៀន, អាសនៈព្រះ) if already placed in this room
  const availablePaletteItems = useMemo(() => {
    const presentSingletons = new Set();
    (activeRoom.items || []).forEach((it) => {
      if (it?.type === 'teacher_desk' || it?.type === 'whiteboard' || it?.type === 'altar') {
        presentSingletons.add(it.type);
      }
    });
    return PALETTE_ITEMS.filter((tpl) => !tpl.singleton || !presentSingletons.has(tpl.type));
  }, [activeRoom.items]);

  // Calculate seated vs unassigned students for the active class
  const seatingStats = useMemo(() => {
    const seatedIds = new Set();
    const seatedNames = new Set();
    let totalSeats = 0;
    let occupiedSeats = 0;
    (activeRoom.items || []).forEach((it) => {
      if (it?.type !== 'desk' || !Array.isArray(it.seats)) return;
      it.seats.forEach((seat) => {
        totalSeats += 1;
        const nm = String(seat?.studentName || '').trim();
        if (nm) {
          occupiedSeats += 1;
          if (seat.studentId) seatedIds.add(String(seat.studentId));
          seatedNames.add(nm.replace(/\s+/g, ''));
        }
      });
    });

    const unassigned = classStudents.filter((s) => {
      if (s.id && seatedIds.has(String(s.id))) return false;
      const nk = String(s.name || '').trim().replace(/\s+/g, '');
      return !seatedNames.has(nk);
    });

    return {
      totalStudents: classStudents.length,
      totalSeats,
      occupiedSeats,
      unassigned
    };
  }, [activeRoom.items, classStudents]);

  // Search highlight match across current room's seats
  const searchMatchInfo = useMemo(() => {
    const q = String(searchTerm || '').trim();
    if (!q) return { ids: null, summary: '' };

    const seatedEntries = [];
    (activeRoom.items || []).forEach((it) => {
      if (it?.type !== 'desk' || !Array.isArray(it.seats)) return;
      it.seats.forEach((seat, idx) => {
        if (!seat?.studentName) return;
        seatedEntries.push({
          studentId: seat.studentId,
          studentCode: seat.studentCode || '',
          name: seat.studentName,
          deskLabel: it.label || 'តុ',
          seatNo: seat.seatNo || idx + 1
        });
      });
    });

    const matches = filterAndRankKhmerSearch(seatedEntries, q, (e) => [e.name, e.studentCode, e.deskLabel]);
    const ids = new Set();
    matches.forEach((m) => {
      if (m.studentId) ids.add(String(m.studentId));
      ids.add(`name:${String(m.name).trim()}`);
    });
    const first = matches[0];
    const summary =
      matches.length === 0
        ? `មិនឃើញ «${q}» ក្នុងប្លង់ ${activeClassMeta.label} ទេ`
        : matches.length === 1
          ? `ឃើញ «${first.name}» នៅ ${first.deskLabel} (កៅអីទី ${toKhmerDigits(first.seatNo)})`
          : `ឃើញ ${toKhmerDigits(matches.length)} អង្គ ក្នុងប្លង់ ${activeClassMeta.label}`;
    return { ids, summary, count: matches.length };
  }, [searchTerm, activeRoom.items, activeClassMeta.label]);

  // =========================================================================
  // Central Room Mutator with Undo Stack & Debounced Cloud Auto-Save (PC Only)
  // =========================================================================
  const persistPlanToCloud = useCallback(
    async (planToSave, { silent = true } = {}) => {
      if (!planToSave) return;
      setSaveStatus('saving');
      try {
        const saved = await saveClassroomSeatingPlan(activeYear, planToSave, { updatedBy });
        lastSavedIsoRef.current = saved.updatedAt || '';
        setSaveStatus('saved');
        if (!silent) showToast('បានរក្សាទុកប្លង់អង្គុយទៅ Cloud រួចរាល់!');
      } catch (err) {
        console.error(err);
        setSaveStatus('error');
        if (!silent) showToast(err.message || 'មិនអាចរក្សាទុកទៅ Cloud បានទេ', 'error');
      }
    },
    [activeYear, updatedBy, showToast]
  );

  const mutateActiveRoom = useCallback(
    (updaterFn, { pushUndo = true, immediateSave = false } = {}) => {
      if (!canActuallyEdit) return;
      setPlanState((prev) => {
        if (!prev?.rooms) return prev;
        const currRoom = prev.rooms[selectedGradeKey] || createDefaultRoomLayout(selectedGradeKey, classStudents);
        const nextRoom = typeof updaterFn === 'function' ? updaterFn(currRoom) : updaterFn;
        if (!nextRoom || nextRoom === currRoom) return prev;

        if (pushUndo) {
          setUndoStack((u) => [...u.slice(-28), { gradeKey: selectedGradeKey, room: currRoom }]);
          setRedoStack([]);
        }

        const nextPlan = {
          ...prev,
          rooms: {
            ...prev.rooms,
            [selectedGradeKey]: nextRoom
          }
        };
        latestPlanRef.current = nextPlan;
        setSaveStatus('dirty');

        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        if (immediateSave) {
          persistPlanToCloud(nextPlan, { silent: true });
        } else {
          saveTimerRef.current = setTimeout(() => {
            persistPlanToCloud(latestPlanRef.current, { silent: true });
          }, 850);
        }
        return nextPlan;
      });
    },
    [canActuallyEdit, selectedGradeKey, classStudents, persistPlanToCloud]
  );

  const handleUndo = useCallback(() => {
    if (!canActuallyEdit || undoStack.length === 0) return;
    const last = undoStack[undoStack.length - 1];
    const currRoom = planState?.rooms?.[last.gradeKey];
    setUndoStack((u) => u.slice(0, -1));
    if (currRoom) {
      setRedoStack((r) => [...r.slice(-28), { gradeKey: last.gradeKey, room: currRoom }]);
    }
    setSelectedGradeKey(last.gradeKey);
    setPlanState((prev) => {
      if (!prev) return prev;
      const nextPlan = {
        ...prev,
        rooms: { ...prev.rooms, [last.gradeKey]: last.room }
      };
      latestPlanRef.current = nextPlan;
      persistPlanToCloud(nextPlan, { silent: true });
      return nextPlan;
    });
  }, [canActuallyEdit, undoStack, planState, persistPlanToCloud]);

  const handleRedo = useCallback(() => {
    if (!canActuallyEdit || redoStack.length === 0) return;
    const nextSnap = redoStack[redoStack.length - 1];
    const currRoom = planState?.rooms?.[nextSnap.gradeKey];
    setRedoStack((r) => r.slice(0, -1));
    if (currRoom) {
      setUndoStack((u) => [...u.slice(-28), { gradeKey: nextSnap.gradeKey, room: currRoom }]);
    }
    setSelectedGradeKey(nextSnap.gradeKey);
    setPlanState((prev) => {
      if (!prev) return prev;
      const nextPlan = {
        ...prev,
        rooms: { ...prev.rooms, [nextSnap.gradeKey]: nextSnap.room }
      };
      latestPlanRef.current = nextPlan;
      persistPlanToCloud(nextPlan, { silent: true });
      return nextPlan;
    });
  }, [canActuallyEdit, redoStack, planState, persistPlanToCloud]);

  // Unified Selection Lookups (Single item, Marquee Multi-Select Group & All-Desks Grid)
  const deskGroupInfo = useMemo(() => analyzeDeskGrid(activeRoom), [activeRoom]);
  const allDeskIds = useMemo(
    () => (activeRoom.items || []).filter((it) => it && it.type === 'desk').map((it) => it.id),
    [activeRoom.items]
  );
  const validSelectedItems = useMemo(() => {
    if (!canActuallyEdit || selectedIds.length === 0) return EMPTY_STUDENTS;
    const idSet = new Set(selectedIds);
    return (activeRoom.items || []).filter((it) => it && idSet.has(it.id));
  }, [canActuallyEdit, selectedIds, activeRoom.items]);
  const validSelectedIdSet = useMemo(
    () => new Set(validSelectedItems.map((it) => it.id)),
    [validSelectedItems]
  );
  const selectedItem = validSelectedItems.length === 1 ? validSelectedItems[0] : null;
  const selectedItemId = selectedItem?.id || null;
  const isGroupActive = Boolean(canActuallyEdit && validSelectedItems.length >= 2);
  const isAllDesksSelected = Boolean(
    canActuallyEdit &&
      allDeskIds.length >= 2 &&
      validSelectedItems.length === allDeskIds.length &&
      allDeskIds.every((id) => validSelectedIdSet.has(id))
  );

  // Bounding box & detected grid for ANY multi-selected group (1 row, 1 column, arbitrary items, or all desks)
  const selectionGroupInfo = useMemo(() => {
    if (validSelectedItems.length < 2) {
      return {
        count: validSelectedItems.length,
        bounds: null,
        allAreDesks: false,
        hasDuplicatable: false,
        grid: null
      };
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let allAreDesks = true;
    let hasDuplicatable = false;
    validSelectedItems.forEach((it) => {
      if (it.x < minX) minX = it.x;
      if (it.y < minY) minY = it.y;
      if (it.x + it.w > maxX) maxX = it.x + it.w;
      if (it.y + it.h > maxY) maxY = it.y + it.h;
      if (it.type !== 'desk') allAreDesks = false;
      if (it.type !== 'teacher_desk' && it.type !== 'whiteboard' && it.type !== 'altar') {
        hasDuplicatable = true;
      }
    });
    return {
      count: validSelectedItems.length,
      bounds: {
        x: Math.round(minX),
        y: Math.round(minY),
        w: Math.max(40, Math.round(maxX - minX)),
        h: Math.max(40, Math.round(maxY - minY))
      },
      allAreDesks,
      hasDuplicatable,
      grid: allAreDesks ? analyzeDeskGrid({ items: validSelectedItems }) : null
    };
  }, [validSelectedItems]);

  // Live preview highlight while dragging the blue mouse marquee rectangle
  const marqueePreviewIdSet = useMemo(() => {
    if (!marqueeBox) return null;
    const matched = new Set();
    (activeRoom.items || []).forEach((it) => {
      if (!it) return;
      if (
        it.x < marqueeBox.x + marqueeBox.w &&
        it.x + it.w > marqueeBox.x &&
        it.y < marqueeBox.y + marqueeBox.h &&
        it.y + it.h > marqueeBox.y
      ) {
        matched.add(it.id);
      }
    });
    return matched;
  }, [marqueeBox, activeRoom.items]);

  const handleDeleteSelectedGroup = useCallback(() => {
    if (!canActuallyEdit || validSelectedItems.length === 0) return;
    const count = validSelectedItems.length;
    const removeSet = new Set(validSelectedItems.map((it) => it.id));
    mutateActiveRoom((room) => ({
      ...room,
      items: (room.items || []).filter((it) => !removeSet.has(it.id))
    }));
    setSelectedIds([]);
    setSeatPicker(null);
    showToast(`បានលុប ${toKhmerDigits(count)} វត្ថុដែលបានជ្រើសរួចរាល់ (អាចចុច «ត្រឡប់» ដើម្បីយកវិញ)!`);
  }, [canActuallyEdit, validSelectedItems, mutateActiveRoom, showToast]);

  // PC Keyboard Shortcuts (Undo/Redo/Ctrl+A Group/Escape/Delete single or group/Arrow nudge)
  useEffect(() => {
    if (!canActuallyEdit) return undefined;
    const onKeyDown = (e) => {
      const tag = String(e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        if (allDeskIds.length > 0) {
          e.preventDefault();
          setSeatPicker(null);
          setSelectedIds(allDeskIds);
        }
        return;
      }
      if (e.key === 'Escape') {
        if (selectedIds.length > 0 || seatPicker) {
          setSelectedIds([]);
          setSeatPicker(null);
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && validSelectedItems.length > 0) {
        e.preventDefault();
        if (validSelectedItems.length >= 2) {
          handleDeleteSelectedGroup();
        } else {
          const singleId = validSelectedItems[0].id;
          mutateActiveRoom((room) => ({
            ...room,
            items: (room.items || []).filter((it) => it.id !== singleId)
          }));
          setSelectedIds([]);
        }
        return;
      }
      if (isGroupActive && selectionGroupInfo.bounds && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const step = e.shiftKey ? 12 : 4;
        const rawDx = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0;
        const rawDy = e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0;
        const b = selectionGroupInfo.bounds;
        const clampedDx = clamp(rawDx, -b.x, Math.max(0, roomMetrics.canvasW - (b.x + b.w)));
        const clampedDy = clamp(rawDy, -b.y, Math.max(0, roomMetrics.canvasH - (b.y + b.h)));
        if (clampedDx === 0 && clampedDy === 0) return;
        mutateActiveRoom((room) => ({
          ...room,
          items: (room.items || []).map((it) =>
            validSelectedIdSet.has(it.id)
              ? {
                  ...it,
                  x: clamp(it.x + clampedDx, 0, Math.max(0, roomMetrics.canvasW - it.w)),
                  y: clamp(it.y + clampedDy, 0, Math.max(0, roomMetrics.canvasH - it.h))
                }
              : it
          )
        }));
        return;
      }
      if (selectedItemId && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const step = e.shiftKey ? 12 : 4;
        const dx = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0;
        const dy = e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0;
        mutateActiveRoom((room) => ({
          ...room,
          items: (room.items || []).map((it) => {
            if (it.id !== selectedItemId) return it;
            const b = getItemPositionBounds(it, roomMetrics.canvasW, roomMetrics.canvasH);
            return {
              ...it,
              x: clamp(it.x + dx, b.minX, b.maxX),
              y: clamp(it.y + dy, b.minY, b.maxY)
            };
          })
        }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    canActuallyEdit,
    selectedItemId,
    selectedIds,
    allDeskIds,
    validSelectedItems,
    validSelectedIdSet,
    seatPicker,
    isGroupActive,
    selectionGroupInfo,
    handleDeleteSelectedGroup,
    handleUndo,
    handleRedo,
    mutateActiveRoom,
    roomMetrics
  ]);

  // =========================================================================
  // Object Operations (Add, Update, Drag, Resize, Rotate, Duplicate, Delete)
  // =========================================================================
  const handleAddPaletteItem = (template) => {
    if (!canActuallyEdit) return;
    const deskCount = (activeRoom.items || []).filter((it) => it.type === 'desk').length;
    const offset = ((activeRoom.items || []).length % 6) * 16;
    let x = clamp(Math.round(roomMetrics.canvasW / 2 - (template.w || 100) / 2 + offset), 12, Math.max(12, roomMetrics.canvasW - (template.w || 100) - 12));
    let y = clamp(Math.round(roomMetrics.canvasH / 2 - (template.h || 60) / 2 + offset), 12, Math.max(12, roomMetrics.canvasH - (template.h || 60) - 12));
    if (template.type === 'window') {
      const overhang = getWallFlushOverhang({ type: 'window', w: template.w || 22, h: template.h || 112 });
      const rightWinCount = (activeRoom.items || []).filter(
        (it) => it.type === 'window' && it.x + it.w > roomMetrics.canvasW - 35
      ).length;
      const leftWinCount = (activeRoom.items || []).filter(
        (it) => it.type === 'window' && it.x < 35
      ).length;
      x = rightWinCount <= leftWinCount ? roomMetrics.canvasW - (template.w || 22) + overhang : -overhang;
      y = clamp(Math.round(roomMetrics.canvasH * 0.35 + ((rightWinCount + leftWinCount) % 3) * 48), 24, Math.max(24, roomMetrics.canvasH - (template.h || 112) - 24));
    }
    const inst = createPaletteItemInstance(template, { x, y, deskIndex: deskCount + 1 });
    mutateActiveRoom((room) => ({
      ...room,
      items: [...(room.items || []), inst]
    }));
    setSelectedIds([inst.id]);
  };

  const handleSnapSelectedItemToWall = (side) => {
    if (!canActuallyEdit || !selectedItem) return;
    const w = Number(selectedItem.w) || 22;
    const h = Number(selectedItem.h) || 112;
    const longSide = Math.max(w, h);
    const shortSide = Math.min(w, h);
    const overhang = getWallFlushOverhang(selectedItem);
    const cx = selectedItem.x + w / 2;
    const cy = selectedItem.y + h / 2;

    if (selectedItem.type === 'window') {
      if (side === 'left') {
        handleUpdateSelectedItem({
          x: -overhang,
          y: clamp(Math.round(cy - longSide / 2), 14, Math.max(14, roomMetrics.canvasH - longSide - 14)),
          w: shortSide,
          h: longSide,
          rotation: 0
        });
      } else if (side === 'right') {
        handleUpdateSelectedItem({
          x: roomMetrics.canvasW - shortSide + overhang,
          y: clamp(Math.round(cy - longSide / 2), 14, Math.max(14, roomMetrics.canvasH - longSide - 14)),
          w: shortSide,
          h: longSide,
          rotation: 0
        });
      } else if (side === 'top') {
        handleUpdateSelectedItem({
          x: clamp(Math.round(cx - longSide / 2), 14, Math.max(14, roomMetrics.canvasW - longSide - 14)),
          y: -overhang,
          w: longSide,
          h: shortSide,
          rotation: 0
        });
      } else if (side === 'bottom') {
        handleUpdateSelectedItem({
          x: clamp(Math.round(cx - longSide / 2), 14, Math.max(14, roomMetrics.canvasW - longSide - 14)),
          y: roomMetrics.canvasH - shortSide + overhang,
          w: longSide,
          h: shortSide,
          rotation: 0
        });
      }
      return;
    }

    if (selectedItem.type === 'door') {
      const doorPad = getWallFlushOverhang(selectedItem);
      if (side === 'left') handleUpdateSelectedItem({ x: -doorPad });
      else if (side === 'right') handleUpdateSelectedItem({ x: roomMetrics.canvasW - w + doorPad });
      else if (side === 'top') handleUpdateSelectedItem({ y: -doorPad });
      else if (side === 'bottom') handleUpdateSelectedItem({ y: roomMetrics.canvasH - h + doorPad });
    }
  };

  const handleUpdateSelectedItem = (patch, { pushUndo = true } = {}) => {
    if (!canActuallyEdit || !selectedItemId) return;
    mutateActiveRoom(
      (room) => ({
        ...room,
        items: (room.items || []).map((it) => {
          if (it.id !== selectedItemId) return it;
          const next = { ...it, ...patch };
          if (patch.seatCount !== undefined && it.type === 'desk') {
            next.seats = createDeskSeats(patch.seatCount, it.seats);
            // Adjust desk width thoughtfully when changing seat count
            if (patch.w === undefined) {
              const targetW = patch.seatCount === 1 ? 124 : patch.seatCount === 3 ? 286 : 210;
              next.w = Math.min(targetW, roomMetrics.canvasW - 16);
            }
          }
          return next;
        })
      }),
      { pushUndo }
    );
  };

  const handleRotateItem = (itemId) => {
    if (!canActuallyEdit) return;
    mutateActiveRoom((room) => ({
      ...room,
      items: (room.items || []).map((it) =>
        it.id === itemId ? { ...it, rotation: ((Number(it.rotation) || 0) + 90) % 360 } : it
      )
    }));
  };

  const isSingletonType = (type) =>
    type === 'teacher_desk' || type === 'whiteboard' || type === 'altar';

  const handleDuplicateItem = (itemId) => {
    if (!canActuallyEdit) return;
    const src = (activeRoom.items || []).find((it) => it.id === itemId);
    if (!src || isSingletonType(src.type)) return;
    const deskCount = (activeRoom.items || []).filter((it) => it.type === 'desk').length;
    const cloned = {
      ...src,
      id: makeSeatingItemId(src.type),
      x: clamp(src.x + 22, 0, Math.max(0, roomMetrics.canvasW - src.w)),
      y: clamp(src.y + 22, 0, Math.max(0, roomMetrics.canvasH - src.h)),
      ...(src.type === 'desk'
        ? {
            label: `តុទី ${toKhmerDigits(deskCount + 1)}`,
            seats: createDeskSeats(src.seatCount || src.seats?.length || 2, [], deskCount * (src.seatCount || 2) + 1)
          }
        : {})
    };
    mutateActiveRoom((room) => ({
      ...room,
      items: [...(room.items || []), cloned]
    }));
    setSelectedIds([cloned.id]);
  };

  const handleDuplicateSelectedGroup = () => {
    if (!canActuallyEdit || validSelectedItems.length < 2) return;
    const sources = validSelectedItems.filter((it) => !isSingletonType(it.type));
    if (sources.length === 0) return;
    let deskCounter = (activeRoom.items || []).filter((it) => it.type === 'desk').length;
    const clones = sources.map((src) => {
      if (src.type === 'desk') {
        deskCounter += 1;
        const sc = src.seatCount || src.seats?.length || 2;
        return {
          ...src,
          id: makeSeatingItemId(src.type),
          x: clamp(src.x + 20, 0, Math.max(0, roomMetrics.canvasW - src.w)),
          y: clamp(src.y + 20, 0, Math.max(0, roomMetrics.canvasH - src.h)),
          label: `តុទី ${toKhmerDigits(deskCounter)}`,
          seats: createDeskSeats(sc, [], (deskCounter - 1) * sc + 1)
        };
      }
      return {
        ...src,
        id: makeSeatingItemId(src.type),
        x: clamp(src.x + 20, 0, Math.max(0, roomMetrics.canvasW - src.w)),
        y: clamp(src.y + 20, 0, Math.max(0, roomMetrics.canvasH - src.h))
      };
    });
    mutateActiveRoom((room) => ({
      ...room,
      items: [...(room.items || []), ...clones]
    }));
    setSelectedIds(clones.map((c) => c.id));
    showToast(`បានចម្លង ${toKhmerDigits(clones.length)} វត្ថុបន្ថែមរួចរាល់!`);
  };

  const handleDeleteItem = (itemId) => {
    if (!canActuallyEdit) return;
    mutateActiveRoom((room) => ({
      ...room,
      items: (room.items || []).filter((it) => it.id !== itemId)
    }));
    setSelectedIds((prev) => prev.filter((id) => id !== itemId));
  };

  const handleReorderItem = (itemId, direction) => {
    if (!canActuallyEdit) return;
    mutateActiveRoom((room) => {
      const list = [...(room.items || [])];
      const idx = list.findIndex((it) => it.id === itemId);
      if (idx < 0) return room;
      const [picked] = list.splice(idx, 1);
      if (direction === 'front') list.push(picked);
      else list.unshift(picked);
      return { ...room, items: list };
    });
  };

  // Smooth Pointer Drag & Corner Resize (Tracks cursor 1:1 even when canvas is scaled!)
  const startItemPointerAction = (e, item, mode = 'move') => {
    if (!canActuallyEdit) return;
    if (e.button !== 0) return;
    e.stopPropagation();
    setSeatPicker(null);

    // Shift + Click toggles item inside/outside multi-selection (Canva / Figma style!)
    if (mode === 'move' && e.shiftKey) {
      setSelectedIds((prev) =>
        prev.includes(item.id) ? prev.filter((id) => id !== item.id) : [...prev, item.id]
      );
      return;
    }

    setSelectedIds([item.id]);

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const startX = item.x;
    const startY = item.y;
    const startW = item.w;
    const startH = item.h;
    const scaleNow = activeScale || 1;
    const snap = activeRoom.snapToGrid !== false;
    const snapshotBefore = activeRoom;
    let moved = false;

    const minW = item.type === 'desk' ? 76 : 22;
    const minH = item.type === 'desk' ? 48 : 18;
    const otherItems = (activeRoom.items || []).filter((it) => it && it.id !== item.id);
    const isWallFixture =
      item.type === 'window' || (item.type === 'door' && (item.variant || 'swing') === 'swing');

    const onMove = (ev) => {
      const dx = (ev.clientX - startClientX) / scaleNow;
      const dy = (ev.clientY - startClientY) / scaleNow;
      if (!moved && Math.abs(dx) < 3 && Math.abs(dy) < 3) return;
      moved = true;

      const useSmartGuides = !ev.altKey;
      let computedPatch = null;
      let nextGuides = EMPTY_ALIGN_GUIDES;

      if (mode === 'move') {
        if (isWallFixture) {
          const snapped = snapWallFixturePosition(
            { ...item, w: startW, h: startH },
            startX + dx,
            startY + dy,
            roomMetrics.canvasW,
            roomMetrics.canvasH,
            { snapEnabled: snap }
          );
          if (useSmartGuides) {
            const aligned = computeSmartAlignmentGuides(
              snapped,
              otherItems,
              roomMetrics.canvasW,
              roomMetrics.canvasH,
              { mode: 'move', threshold: 5 }
            );
            nextGuides = aligned.guides;
          }
          computedPatch = snapped;
        } else {
          const rawX = clamp(Math.round(startX + dx), 0, Math.max(0, roomMetrics.canvasW - startW));
          const rawY = clamp(Math.round(startY + dy), 0, Math.max(0, roomMetrics.canvasH - startH));
          if (useSmartGuides) {
            const aligned = computeSmartAlignmentGuides(
              { x: rawX, y: rawY, w: startW, h: startH },
              otherItems,
              roomMetrics.canvasW,
              roomMetrics.canvasH,
              { mode: 'move', threshold: 6 }
            );
            const finalX = aligned.snappedX
              ? clamp(aligned.x, 0, Math.max(0, roomMetrics.canvasW - startW))
              : clamp(snapVal(startX + dx, snap), 0, Math.max(0, roomMetrics.canvasW - startW));
            const finalY = aligned.snappedY
              ? clamp(aligned.y, 0, Math.max(0, roomMetrics.canvasH - startH))
              : clamp(snapVal(startY + dy, snap), 0, Math.max(0, roomMetrics.canvasH - startH));
            nextGuides = aligned.guides;
            computedPatch = { x: finalX, y: finalY };
          } else {
            computedPatch = {
              x: clamp(snapVal(startX + dx, snap), 0, Math.max(0, roomMetrics.canvasW - startW)),
              y: clamp(snapVal(startY + dy, snap), 0, Math.max(0, roomMetrics.canvasH - startH))
            };
          }
        }
      } else {
        const pad = getWallFlushOverhang(item);
        const maxW = Math.max(minW, roomMetrics.canvasW - startX + pad);
        const maxH = Math.max(minH, roomMetrics.canvasH - startY + pad);
        const rawW = clamp(Math.round(startW + dx), minW, maxW);
        const rawH = clamp(Math.round(startH + dy), minH, maxH);
        if (useSmartGuides) {
          const aligned = computeSmartAlignmentGuides(
            { x: startX, y: startY, w: rawW, h: rawH },
            otherItems,
            roomMetrics.canvasW,
            roomMetrics.canvasH,
            { mode: 'resize', threshold: 6, minW, minH }
          );
          const finalW = aligned.snappedX
            ? clamp(aligned.w, minW, maxW)
            : clamp(snapVal(startW + dx, snap), minW, maxW);
          const finalH = aligned.snappedY
            ? clamp(aligned.h, minH, maxH)
            : clamp(snapVal(startH + dy, snap), minH, maxH);
          nextGuides = aligned.guides;
          computedPatch = { w: finalW, h: finalH };
        } else {
          computedPatch = {
            w: clamp(snapVal(startW + dx, snap), minW, maxW),
            h: clamp(snapVal(startH + dy, snap), minH, maxH)
          };
        }
      }

      setAlignGuides(nextGuides);
      setPlanState((prev) => {
        if (!prev?.rooms?.[selectedGradeKey]) return prev;
        const curr = prev.rooms[selectedGradeKey];
        const nextItems = (curr.items || []).map((it) =>
          it.id === item.id ? { ...it, ...computedPatch } : it
        );
        const nextPlan = {
          ...prev,
          rooms: { ...prev.rooms, [selectedGradeKey]: { ...curr, items: nextItems } }
        };
        latestPlanRef.current = nextPlan;
        return nextPlan;
      });
    };

    const onCancelForDrag = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('dragstart', onCancelForDrag);
      setAlignGuides(EMPTY_ALIGN_GUIDES);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('dragstart', onCancelForDrag);
      setAlignGuides(EMPTY_ALIGN_GUIDES);
      if (moved) {
        setUndoStack((u) => [...u.slice(-28), { gradeKey: selectedGradeKey, room: snapshotBefore }]);
        setRedoStack([]);
        setSaveStatus('dirty');
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        saveTimerRef.current = setTimeout(() => {
          persistPlanToCloud(latestPlanRef.current, { silent: true });
        }, 650);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('dragstart', onCancelForDrag);
  };

  // Smooth PC Mouse Marquee (Rubber-Band) Selection from ANY empty space (inside room OR paper/stage margins!)
  const startMarqueeSelection = (e) => {
    if (!canActuallyEdit) return;
    if (e.button !== 0) return;
    if (e.target?.closest?.('button, input, textarea, select, a, label')) return;
    const stageEl = stageContainerRef.current;
    if (stageEl && e.target === stageEl) {
      const sr = stageEl.getBoundingClientRect();
      // Don't hijack clicks on the scrollbars of the center stage container
      if (e.clientX >= sr.left + stageEl.clientWidth || e.clientY >= sr.top + stageEl.clientHeight) {
        return;
      }
    }
    const canvasEl = floorCanvasRef.current;
    if (!canvasEl) return;
    e.preventDefault();
    setSeatPicker(null);

    const rect = canvasEl.getBoundingClientRect();
    const toCanvasCoords = (clientX, clientY) => ({
      x: clamp(((clientX - rect.left) / Math.max(1, rect.width)) * roomMetrics.canvasW, 0, roomMetrics.canvasW),
      y: clamp(((clientY - rect.top) / Math.max(1, rect.height)) * roomMetrics.canvasH, 0, roomMetrics.canvasH)
    });

    const startPt = toCanvasCoords(e.clientX, e.clientY);
    const addToExisting = Boolean(e.shiftKey);
    const baseSelection = addToExisting ? [...selectedIds] : [];
    let dragged = false;
    let lastRect = null;

    const onMove = (ev) => {
      const curPt = toCanvasCoords(ev.clientX, ev.clientY);
      const w = Math.abs(curPt.x - startPt.x);
      const h = Math.abs(curPt.y - startPt.y);
      if (!dragged && Math.hypot(w, h) < 5) return;
      dragged = true;
      lastRect = {
        x: Math.min(startPt.x, curPt.x),
        y: Math.min(startPt.y, curPt.y),
        w,
        h
      };
      setMarqueeBox(lastRect);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setMarqueeBox(null);
      if (dragged && lastRect) {
        justFinishedMarqueeRef.current = true;
        setTimeout(() => {
          justFinishedMarqueeRef.current = false;
        }, 80);
        const matched = (activeRoom.items || [])
          .filter((it) => {
            if (!it) return false;
            return (
              it.x < lastRect.x + lastRect.w &&
              it.x + it.w > lastRect.x &&
              it.y < lastRect.y + lastRect.h &&
              it.y + it.h > lastRect.y
            );
          })
          .map((it) => it.id);
        if (addToExisting) {
          setSelectedIds(Array.from(new Set([...baseSelection, ...matched])));
        } else {
          setSelectedIds(matched);
        }
      } else if (!addToExisting) {
        setSelectedIds([]);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Smooth PC Group Drag & Proportional Group Resize (Moves/Scales ANY selected group together!)
  const startGroupPointerAction = (e, mode = 'move') => {
    if (!canActuallyEdit || !selectionGroupInfo.bounds || validSelectedItems.length < 2) return;
    if (e.button !== 0) return;
    e.stopPropagation();
    setSeatPicker(null);

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const scaleNow = activeScale || 1;
    const snap = activeRoom.snapToGrid !== false;
    const snapshotBefore = activeRoom;
    const initialBounds = { ...selectionGroupInfo.bounds };
    const initialItemsMap = new Map();
    validSelectedItems.forEach((it) => {
      initialItemsMap.set(it.id, {
        x: it.x,
        y: it.y,
        w: it.w,
        h: it.h,
        minW: it.type === 'desk' ? 86 : 22,
        minH: it.type === 'desk' ? 54 : 18
      });
    });
    if (initialItemsMap.size === 0) return;

    let minScaleX = 0.25;
    let minScaleY = 0.25;
    initialItemsMap.forEach((d) => {
      minScaleX = Math.max(minScaleX, d.minW / Math.max(1, d.w));
      minScaleY = Math.max(minScaleY, d.minH / Math.max(1, d.h));
    });
    const minGroupW = Math.min(initialBounds.w, Math.ceil(initialBounds.w * minScaleX));
    const minGroupH = Math.min(initialBounds.h, Math.ceil(initialBounds.h * minScaleY));
    const otherItems = (activeRoom.items || []).filter((it) => it && !initialItemsMap.has(it.id));

    let moved = false;

    const onMove = (ev) => {
      const dx = (ev.clientX - startClientX) / scaleNow;
      const dy = (ev.clientY - startClientY) / scaleNow;
      if (!moved && Math.abs(dx) < 3 && Math.abs(dy) < 3) return;
      moved = true;

      const useSmartGuides = !ev.altKey;
      let nextGuides = EMPTY_ALIGN_GUIDES;
      let targetX = initialBounds.x;
      let targetY = initialBounds.y;
      let targetW = initialBounds.w;
      let targetH = initialBounds.h;

      if (mode === 'move') {
        const rawX = clamp(
          Math.round(initialBounds.x + dx),
          0,
          Math.max(0, roomMetrics.canvasW - initialBounds.w)
        );
        const rawY = clamp(
          Math.round(initialBounds.y + dy),
          0,
          Math.max(0, roomMetrics.canvasH - initialBounds.h)
        );
        if (useSmartGuides) {
          const aligned = computeSmartAlignmentGuides(
            { x: rawX, y: rawY, w: initialBounds.w, h: initialBounds.h },
            otherItems,
            roomMetrics.canvasW,
            roomMetrics.canvasH,
            { mode: 'move', threshold: 6 }
          );
          targetX = aligned.snappedX
            ? clamp(aligned.x, 0, Math.max(0, roomMetrics.canvasW - initialBounds.w))
            : clamp(snapVal(initialBounds.x + dx, snap), 0, Math.max(0, roomMetrics.canvasW - initialBounds.w));
          targetY = aligned.snappedY
            ? clamp(aligned.y, 0, Math.max(0, roomMetrics.canvasH - initialBounds.h))
            : clamp(snapVal(initialBounds.y + dy, snap), 0, Math.max(0, roomMetrics.canvasH - initialBounds.h));
          nextGuides = aligned.guides;
        } else {
          targetX = clamp(snapVal(initialBounds.x + dx, snap), 0, Math.max(0, roomMetrics.canvasW - initialBounds.w));
          targetY = clamp(snapVal(initialBounds.y + dy, snap), 0, Math.max(0, roomMetrics.canvasH - initialBounds.h));
        }
      } else {
        const maxGroupW = Math.max(minGroupW, roomMetrics.canvasW - initialBounds.x);
        const maxGroupH = Math.max(minGroupH, roomMetrics.canvasH - initialBounds.y);
        const rawW =
          mode === 'resize-y'
            ? initialBounds.w
            : clamp(Math.round(initialBounds.w + dx), minGroupW, maxGroupW);
        const rawH =
          mode === 'resize-x'
            ? initialBounds.h
            : clamp(Math.round(initialBounds.h + dy), minGroupH, maxGroupH);
        if (useSmartGuides) {
          const aligned = computeSmartAlignmentGuides(
            { x: initialBounds.x, y: initialBounds.y, w: rawW, h: rawH },
            otherItems,
            roomMetrics.canvasW,
            roomMetrics.canvasH,
            { mode, threshold: 6, minW: minGroupW, minH: minGroupH }
          );
          targetW =
            mode === 'resize-y'
              ? initialBounds.w
              : aligned.snappedX
                ? clamp(aligned.w, minGroupW, maxGroupW)
                : clamp(snapVal(initialBounds.w + dx, snap), minGroupW, maxGroupW);
          targetH =
            mode === 'resize-x'
              ? initialBounds.h
              : aligned.snappedY
                ? clamp(aligned.h, minGroupH, maxGroupH)
                : clamp(snapVal(initialBounds.h + dy, snap), minGroupH, maxGroupH);
          nextGuides = aligned.guides;
        } else {
          targetW =
            mode === 'resize-y'
              ? initialBounds.w
              : clamp(snapVal(initialBounds.w + dx, snap), minGroupW, maxGroupW);
          targetH =
            mode === 'resize-x'
              ? initialBounds.h
              : clamp(snapVal(initialBounds.h + dy, snap), minGroupH, maxGroupH);
        }
      }

      setAlignGuides(nextGuides);
      setPlanState((prev) => {
        if (!prev?.rooms?.[selectedGradeKey]) return prev;
        const curr = prev.rooms[selectedGradeKey];
        let nextItems;

        if (mode === 'move') {
          const deltaX = targetX - initialBounds.x;
          const deltaY = targetY - initialBounds.y;

          nextItems = (curr.items || []).map((it) => {
            const init = initialItemsMap.get(it.id);
            if (!init) return it;
            return {
              ...it,
              x: clamp(Math.round(init.x + deltaX), 0, Math.max(0, roomMetrics.canvasW - init.w)),
              y: clamp(Math.round(init.y + deltaY), 0, Math.max(0, roomMetrics.canvasH - init.h))
            };
          });
        } else {
          const sx = targetW / Math.max(1, initialBounds.w);
          const sy = targetH / Math.max(1, initialBounds.h);

          nextItems = (curr.items || []).map((it) => {
            const init = initialItemsMap.get(it.id);
            if (!init) return it;
            const nw = clamp(Math.round(init.w * sx), init.minW, roomMetrics.canvasW);
            const nh = clamp(Math.round(init.h * sy), init.minH, roomMetrics.canvasH);
            const nx = clamp(
              Math.round(initialBounds.x + (init.x - initialBounds.x) * sx),
              0,
              Math.max(0, roomMetrics.canvasW - nw)
            );
            const ny = clamp(
              Math.round(initialBounds.y + (init.y - initialBounds.y) * sy),
              0,
              Math.max(0, roomMetrics.canvasH - nh)
            );
            return { ...it, x: nx, y: ny, w: nw, h: nh };
          });
        }

        const nextPlan = {
          ...prev,
          rooms: { ...prev.rooms, [selectedGradeKey]: { ...curr, items: nextItems } }
        };
        latestPlanRef.current = nextPlan;
        return nextPlan;
      });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setAlignGuides(EMPTY_ALIGN_GUIDES);
      if (moved) {
        setUndoStack((u) => [...u.slice(-28), { gradeKey: selectedGradeKey, room: snapshotBefore }]);
        setRedoStack([]);
        setSaveStatus('dirty');
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        saveTimerRef.current = setTimeout(() => {
          persistPlanToCloud(latestPlanRef.current, { silent: true });
        }, 650);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Smooth PC 4-Edge Classroom Wall Resize (Drag Left / Right / Top / Bottom Perimeter Wall!)
  const startWallResizeAction = (e, edge) => {
    if (!canActuallyEdit) return;
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    setSeatPicker(null);
    setActiveWallDragEdge(edge);

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const scaleNow = activeScale || 1;
    const snapshotBefore = activeRoom;
    const startInsets = { ...roomMetrics.wallInsets };
    const {
      maxCanvasW,
      maxCanvasH,
      minCanvasW,
      minCanvasH,
      minInsetX,
      minInsetTop,
      minInsetBottom,
      canvasW: startW,
      canvasH: startH
    } = roomMetrics;

    // Record each object's initial position & whether it is mounted on a wall edge so wall fixtures ride smoothly!
    const initialItems = (activeRoom.items || []).map((it) => {
      const isWallFixture =
        it.type === 'window' || (it.type === 'door' && (it.variant || 'swing') === 'swing');
      const isVertOrSquare = it.type !== 'window' || it.h >= it.w;
      const isHorizOrSquare = it.type !== 'window' || it.w >= it.h;
      return {
        id: it.id,
        x: it.x,
        y: it.y,
        w: it.w,
        h: it.h,
        overhang: getWallFlushOverhang(it),
        onLeftWall: isWallFixture && isVertOrSquare && it.x <= 14,
        onRightWall: isWallFixture && isVertOrSquare && it.x + it.w >= startW - 14,
        onTopWall: isWallFixture && isHorizOrSquare && it.y <= 14,
        onBottomWall: isWallFixture && isHorizOrSquare && it.y + it.h >= startH - 14
      };
    });
    const initialMap = new Map(initialItems.map((entry) => [entry.id, entry]));

    let moved = false;

    const onMove = (ev) => {
      const dx = (ev.clientX - startClientX) / scaleNow;
      const dy = (ev.clientY - startClientY) / scaleNow;
      if (!moved && Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
      moved = true;

      const nextInsets = { ...startInsets };
      if (edge === 'left') {
        nextInsets.left = clamp(
          Math.round(startInsets.left + dx),
          minInsetX,
          Math.max(minInsetX, maxCanvasW - startInsets.right - minCanvasW)
        );
      } else if (edge === 'right') {
        nextInsets.right = clamp(
          Math.round(startInsets.right - dx),
          minInsetX,
          Math.max(minInsetX, maxCanvasW - startInsets.left - minCanvasW)
        );
      } else if (edge === 'top') {
        nextInsets.top = clamp(
          Math.round(startInsets.top + dy),
          minInsetTop,
          Math.max(minInsetTop, maxCanvasH - startInsets.bottom - minCanvasH)
        );
      } else if (edge === 'bottom') {
        nextInsets.bottom = clamp(
          Math.round(startInsets.bottom - dy),
          minInsetBottom,
          Math.max(minInsetBottom, maxCanvasH - startInsets.top - minCanvasH)
        );
      }

      const nextW = maxCanvasW - nextInsets.left - nextInsets.right;
      const nextH = maxCanvasH - nextInsets.top - nextInsets.bottom;
      const deltaLeft = nextInsets.left - startInsets.left;
      const deltaTop = nextInsets.top - startInsets.top;

      setPlanState((prev) => {
        if (!prev?.rooms?.[selectedGradeKey]) return prev;
        const curr = prev.rooms[selectedGradeKey];
        const nextItems = (curr.items || []).map((it) => {
          const init = initialMap.get(it.id);
          if (!init) return it;
          const pad = init.overhang;
          const maxX = Math.max(-pad, nextW - init.w + pad);
          const maxY = Math.max(-pad, nextH - init.h + pad);

          let nx = init.x;
          let ny = init.y;

          if (edge === 'left' || edge === 'right') {
            if (init.onLeftWall) nx = -pad;
            else if (init.onRightWall) nx = nextW - init.w + pad;
            else nx = clamp(Math.round(init.x - deltaLeft), -pad, maxX);
          }
          if (edge === 'top' || edge === 'bottom') {
            if (init.onTopWall) ny = -pad;
            else if (init.onBottomWall) ny = nextH - init.h + pad;
            else ny = clamp(Math.round(init.y - deltaTop), -pad, maxY);
          }

          return { ...it, x: nx, y: ny };
        });

        const hasInset =
          nextInsets.left !== 0 ||
          nextInsets.right !== 0 ||
          nextInsets.top !== 0 ||
          nextInsets.bottom !== 0;
        const nextPlan = {
          ...prev,
          rooms: {
            ...prev.rooms,
            [selectedGradeKey]: {
              ...curr,
              wallInsets: hasInset ? nextInsets : null,
              items: nextItems
            }
          }
        };
        latestPlanRef.current = nextPlan;
        return nextPlan;
      });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setActiveWallDragEdge(null);
      if (moved) {
        setUndoStack((u) => [...u.slice(-28), { gradeKey: selectedGradeKey, room: snapshotBefore }]);
        setRedoStack([]);
        setSaveStatus('dirty');
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        saveTimerRef.current = setTimeout(() => {
          persistPlanToCloud(latestPlanRef.current, { silent: true });
        }, 650);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const applyWallFrameTarget = (nextInsets, toastMsg) => {
    if (!canActuallyEdit) return;
    const oldLeft = roomMetrics.wallInsets.left;
    const oldTop = roomMetrics.wallInsets.top;
    const oldW = roomMetrics.canvasW;
    const oldH = roomMetrics.canvasH;
    const targetLeft = nextInsets ? nextInsets.left : 0;
    const targetRight = nextInsets ? nextInsets.right : 0;
    const targetTop = nextInsets ? nextInsets.top : 0;
    const targetBottom = nextInsets ? nextInsets.bottom : 0;
    const newW = roomMetrics.maxCanvasW - targetLeft - targetRight;
    const newH = roomMetrics.maxCanvasH - targetTop - targetBottom;
    const deltaLeft = targetLeft - oldLeft;
    const deltaTop = targetTop - oldTop;

    mutateActiveRoom((room) => ({
      ...room,
      wallInsets: nextInsets,
      items: (room.items || []).map((it) => {
        const isWallFixture =
          it.type === 'window' || (it.type === 'door' && (it.variant || 'swing') === 'swing');
        const pad = getWallFlushOverhang(it);
        const onLeft = isWallFixture && (it.type !== 'window' || it.h >= it.w) && it.x <= 14;
        const onRight = isWallFixture && (it.type !== 'window' || it.h >= it.w) && it.x + it.w >= oldW - 14;
        const onTop = isWallFixture && (it.type !== 'window' || it.w >= it.h) && it.y <= 14;
        const onBottom = isWallFixture && (it.type !== 'window' || it.w >= it.h) && it.y + it.h >= oldH - 14;
        return {
          ...it,
          x: onLeft
            ? -pad
            : onRight
              ? newW - it.w + pad
              : clamp(Math.round(it.x - deltaLeft), -pad, Math.max(-pad, newW - it.w + pad)),
          y: onTop
            ? -pad
            : onBottom
              ? newH - it.h + pad
              : clamp(Math.round(it.y - deltaTop), -pad, Math.max(-pad, newH - it.h + pad))
        };
      })
    }));
    if (toastMsg) showToast(toastMsg);
  };

  const handleExpandWallToPaperEdge = () => {
    if (!canActuallyEdit) return;
    applyWallFrameTarget(
      {
        left: roomMetrics.minInsetX,
        right: roomMetrics.minInsetX,
        top: roomMetrics.minInsetTop,
        bottom: roomMetrics.minInsetBottom
      },
      'បានពង្រីកជញ្ជាំងបន្ទប់ដល់គែមក្រដាស A4 ស្អាតរួចរាល់!'
    );
  };

  const handleCenterWallFrame = () => {
    if (!canActuallyEdit || !roomMetrics.isCustomWallFrame) return;
    const totalHInset = roomMetrics.wallInsets.left + roomMetrics.wallInsets.right;
    const totalVInset = roomMetrics.wallInsets.top + roomMetrics.wallInsets.bottom;
    const nextInsets = {
      left: Math.floor(totalHInset / 2),
      right: Math.ceil(totalHInset / 2),
      top: Math.floor(totalVInset / 2),
      bottom: Math.ceil(totalVInset / 2)
    };
    mutateActiveRoom((room) => ({ ...room, wallInsets: nextInsets }));
    showToast('បានរំកិលស៊ុមបន្ទប់មកកណ្ដាលក្រដាសស្អាតរួចរាល់!');
  };

  const handleResetWallFrame = () => {
    if (!canActuallyEdit || !roomMetrics.isCustomWallFrame) return;
    applyWallFrameTarget(null, 'បានកំណត់ស៊ុមជញ្ជាំងត្រឡប់ទៅទំហំស្តង់ដារវិញរួចរាល់!');
  };

  // =========================================================================
  // Student Assignment, Swap & Auto-Arrange Helpers (PC Only)
  // =========================================================================
  const assignOrSwapStudentToSeat = useCallback(
    (deskId, seatIdx, studentObj, { swapIfAlreadySeated = true } = {}) => {
      if (!canActuallyEdit) return;
      mutateActiveRoom((room) => {
        const items = (room.items || []).map((it) =>
          it.type === 'desk' ? { ...it, seats: (it.seats || []).map((s) => ({ ...s })) } : it
        );

        const targetDesk = items.find((it) => it.id === deskId && it.type === 'desk');
        if (!targetDesk || !targetDesk.seats?.[seatIdx]) return room;
        const prevOccupant = { ...targetDesk.seats[seatIdx] };

        if (!studentObj) {
          // Clear seat
          targetDesk.seats[seatIdx] = {
            ...prevOccupant,
            studentId: null,
            studentCode: '',
            studentName: '',
            photoUrl: ''
          };
          return { ...room, items };
        }

        const incomingId = studentObj.id ? String(studentObj.id) : null;
        const incomingCode = String(studentObj.studentCode || studentObj.studentId || '').trim();
        const incomingNameKey = String(studentObj.name || '').trim().replace(/\s+/g, '');

        // Check if incoming student is already seated elsewhere -> swap or vacate old seat!
        let oldDesk = null;
        let oldSeatIdx = -1;
        for (const d of items) {
          if (d.type !== 'desk' || !Array.isArray(d.seats)) continue;
          for (let i = 0; i < d.seats.length; i += 1) {
            const s = d.seats[i];
            if (!s?.studentName) continue;
            const sameId = incomingId && s.studentId && String(s.studentId) === incomingId;
            const sameName = incomingNameKey && String(s.studentName).trim().replace(/\s+/g, '') === incomingNameKey;
            if (sameId || sameName) {
              oldDesk = d;
              oldSeatIdx = i;
              break;
            }
          }
          if (oldDesk) break;
        }

        if (oldDesk && oldSeatIdx >= 0) {
          if (oldDesk.id === deskId && oldSeatIdx === seatIdx) return room;
          if (swapIfAlreadySeated && prevOccupant.studentName) {
            oldDesk.seats[oldSeatIdx] = {
              ...oldDesk.seats[oldSeatIdx],
              studentId: prevOccupant.studentId || null,
              studentCode: prevOccupant.studentCode || '',
              studentName: prevOccupant.studentName || '',
              photoUrl: prevOccupant.photoUrl || ''
            };
          } else {
            oldDesk.seats[oldSeatIdx] = {
              ...oldDesk.seats[oldSeatIdx],
              studentId: null,
              studentCode: '',
              studentName: '',
              photoUrl: ''
            };
          }
        }

        targetDesk.seats[seatIdx] = {
          ...prevOccupant,
          studentId: incomingId,
          studentCode: incomingCode,
          studentName: String(studentObj.name || '').trim(),
          photoUrl: String(studentObj.photoUrl || '').trim()
        };
        return { ...room, items };
      });
    },
    [canActuallyEdit, mutateActiveRoom]
  );

  const handleSeatDragStart = (e, payload) => {
    try {
      e.dataTransfer.setData('application/x-seating-student', JSON.stringify(payload));
      e.dataTransfer.effectAllowed = 'move';
    } catch {
      // ignore
    }
  };

  const handleSeatDropStudent = (e, targetDeskId, targetSeatIdx) => {
    if (!canActuallyEdit) return;
    try {
      const raw = e.dataTransfer.getData('application/x-seating-student');
      if (!raw) return;
      const payload = JSON.parse(raw);
      if (!payload?.studentName) return;
      assignOrSwapStudentToSeat(
        targetDeskId,
        targetSeatIdx,
        {
          id: payload.studentId || null,
          studentCode: payload.studentCode || '',
          name: payload.studentName,
          photoUrl: payload.photoUrl || ''
        },
        { swapIfAlreadySeated: true }
      );
    } catch {
      // ignore
    }
  };

  // Dragging a seated student from a desk onto the Left/Right Unassigned List removes them cleanly!
  const handleDropStudentToUnassign = (e) => {
    if (!canActuallyEdit) return;
    e.preventDefault();
    try {
      const raw = e.dataTransfer.getData('application/x-seating-student');
      if (!raw) return;
      const payload = JSON.parse(raw);
      if (payload?.source === 'seat' && payload.deskId && typeof payload.seatIdx === 'number') {
        assignOrSwapStudentToSeat(payload.deskId, payload.seatIdx, null);
        showToast(`បានដក «${payload.studentName || 'សិស្ស'}» ចេញពីតុទៅបញ្ជីមិនទាន់មានកៅអីវិញ!`);
      }
    } catch {
      // ignore
    }
  };

  const handleAutoFillStudents = () => {
    if (!canActuallyEdit) return;
    const unassigned = [...seatingStats.unassigned];
    if (unassigned.length === 0) {
      showToast('សិស្សទាំងអស់ក្នុងថ្នាក់នេះមានកន្លែងអង្គុយរួចហើយ!', 'info');
      return;
    }
    mutateActiveRoom((room) => {
      let ptr = 0;
      const nextItems = (room.items || []).map((it) => {
        if (it.type !== 'desk' || !Array.isArray(it.seats)) return it;
        const nextSeats = it.seats.map((seat) => {
          if (seat.studentName || ptr >= unassigned.length) return seat;
          const stu = unassigned[ptr];
          ptr += 1;
          return {
            ...seat,
            studentId: stu.id || null,
            studentCode: stu.studentId || '',
            studentName: stu.name || '',
            photoUrl: stu.photoUrl || ''
          };
        });
        return { ...it, seats: nextSeats };
      });
      return { ...room, items: nextItems };
    });
    showToast('បានរៀបសិស្សចូលកៅអីទំនេរដោយស្វ័យប្រវត្តិរួចរាល់!');
  };

  const handleShuffleSeats = () => {
    if (!canActuallyEdit) return;
    mutateActiveRoom((room) => {
      const slots = [];
      const occupants = [];
      (room.items || []).forEach((it, itemIdx) => {
        if (it.type !== 'desk' || !Array.isArray(it.seats)) return;
        it.seats.forEach((seat, seatIdx) => {
          if (seat?.studentName) {
            slots.push({ itemIdx, seatIdx });
            occupants.push({
              studentId: seat.studentId || null,
              studentCode: seat.studentCode || '',
              studentName: seat.studentName,
              photoUrl: seat.photoUrl || ''
            });
          }
        });
      });
      if (occupants.length < 2) return room;
      for (let i = occupants.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [occupants[i], occupants[j]] = [occupants[j], occupants[i]];
      }
      const nextItems = (room.items || []).map((it) =>
        it.type === 'desk' ? { ...it, seats: (it.seats || []).map((s) => ({ ...s })) } : it
      );
      slots.forEach((slot, idx) => {
        nextItems[slot.itemIdx].seats[slot.seatIdx] = {
          ...nextItems[slot.itemIdx].seats[slot.seatIdx],
          ...occupants[idx]
        };
      });
      return { ...room, items: nextItems };
    });
    showToast('បានប្ដូរកន្លែងអង្គុយសិស្សចៃដន្យរួចរាល់!');
  };

  const handleClearAllStudentNames = () => {
    if (!canActuallyEdit) return;
    if (!window.confirm('តើបងចង់សម្អាតឈ្មោះសិស្សទាំងអស់ចេញពីតុ (រក្សាទុកតុ និងគ្រឿងសង្ហារិមដដែល) មែនទេ?')) {
      return;
    }
    mutateActiveRoom((room) => ({
      ...room,
      items: (room.items || []).map((it) =>
        it.type === 'desk'
          ? {
              ...it,
              seats: (it.seats || []).map((s) => ({
                ...s,
                studentId: null,
                studentCode: '',
                studentName: '',
                photoUrl: ''
              }))
            }
          : it
      )
    }));
    showToast('បានសម្អាតឈ្មោះសិស្សចេញពីកៅអីរួចរាល់!');
  };

  const handleApplyAutoGrid = () => {
    if (!canActuallyEdit) return;
    mutateActiveRoom((room) =>
      generateDeskGridForRoom(room, {
        ...autoGridOpts,
        studentsForClass: classStudents
      })
    );
    setShowAutoGridModal(false);
    setSelectedIds([]);
    showToast(`បានរៀបតុ ${toKhmerDigits(autoGridOpts.cols)} ជួរឈរ × ${toKhmerDigits(autoGridOpts.rows)} ជួរដេក រួចរាល់!`);
  };

  const handleToggleSelectAllDesks = () => {
    if (!canActuallyEdit) return;
    if (allDeskIds.length === 0) {
      showToast('មិនទាន់មានតុសិស្សក្នុងថ្នាក់នេះទេ សូមបន្ថែមតុជាមុនសិន!', 'info');
      return;
    }
    if (allDeskIds.length === 1) {
      handleFitDesksGroup();
      return;
    }
    if (isAllDesksSelected) {
      setSelectedIds([]);
    } else {
      setSeatPicker(null);
      setSelectedIds(allDeskIds);
      setRightDockCollapsed(false);
    }
  };

  const handleFitDesksGroup = (customOpts = {}) => {
    if (!canActuallyEdit || deskGroupInfo.count === 0) return;
    mutateActiveRoom((room) => autoBalanceDesksToRoom(room, customOpts));
    if (allDeskIds.length >= 2) {
      setSelectedIds(allDeskIds);
    }
    showToast(
      `បាន Fit តុទាំង ${toKhmerDigits(deskGroupInfo.count)} (${toKhmerDigits(deskGroupInfo.maxCols)} ជួរឈរ × ${toKhmerDigits(deskGroupInfo.numRows)} ជួរដេក) ពេញបន្ទប់ស្អាតរួចរាល់!`
    );
  };

  const handleGroupGapSliderStart = () => {
    if (!groupSliderUndoRef.current) {
      groupSliderUndoRef.current = activeRoom;
    }
  };

  const handleGroupGapChange = (axis, rawValue) => {
    if (!canActuallyEdit || deskGroupInfo.count === 0) return;
    const val = Number(rawValue);
    if (!Number.isFinite(val)) return;
    if (!groupSliderUndoRef.current) {
      groupSliderUndoRef.current = activeRoom;
    }
    const nextGapX = axis === 'x' ? val : deskGroupInfo.gapX;
    const nextGapY = axis === 'y' ? val : deskGroupInfo.gapY;
    mutateActiveRoom(
      (room) => autoBalanceDesksToRoom(room, { gapX: nextGapX, gapY: nextGapY }),
      { pushUndo: false }
    );
  };

  const handleGroupGapSliderEnd = () => {
    const snapBefore = groupSliderUndoRef.current;
    groupSliderUndoRef.current = null;
    if (snapBefore && snapBefore !== activeRoom) {
      setUndoStack((u) => [...u.slice(-28), { gradeKey: selectedGradeKey, room: snapBefore }]);
      setRedoStack([]);
    }
  };

  const handleSwitchPaperOrientation = (targetOri) => {
    if (!canActuallyEdit) return;
    if (roomOrientation === targetOri) return;
    mutateActiveRoom((room) => convertRoomOrientation(room, targetOri));
    setSelectedIds([]);
    setManualZoom('fit');
    showToast(
      targetOri === 'portrait'
        ? 'បានប្ដូរទៅក្រដាស A4 បញ្ឈរ (រូប & ឈ្មោះធំច្បាស់)!'
        : 'បានប្ដូរទៅក្រដាស A4 ផ្ដេកពេញទទឹង!'
    );
  };

  const handleResetDefaultRoom = () => {
    if (!canActuallyEdit) return;
    if (!window.confirm(`កំណត់ប្លង់អង្គុយ «${activeClassMeta.label}» ត្រឡប់ទៅប្លង់ដើមស្អាតវិញមែនទេ?`)) {
      return;
    }
    mutateActiveRoom(() => createDefaultRoomLayout(selectedGradeKey, classStudents));
    setSelectedIds([]);
    showToast('បានកំណត់ប្លង់ដើមឡើងវិញរួចរាល់!');
  };

  // =========================================================================
  // Export Engines: Crisp HD PNG, Single-Page A4 PDF (Landscape/Portrait), Telegram & Print
  // =========================================================================
  const captureSeatingSheetCanvas = useCallback(async () => {
    // Wait 2 paint frames so cleared selection rings/handles unmount cleanly before cloning
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve))
    );
    const srcEl = sheetRef.current;
    if (!srcEl) throw new Error('រកមិនឃើញផ្ទាំងប្លង់អង្គុយសម្រាប់ Export ទេ');

    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
    const { html2canvas } = await loadCanvasExportLibs();

    // Clone offscreen at exact natural A4 size (1123×794 Landscape OR 794×1123 Portrait)
    const host = document.createElement('div');
    host.style.position = 'fixed';
    host.style.left = '-10000px';
    host.style.top = '0';
    host.style.width = `${sheetW}px`;
    host.style.height = `${sheetH}px`;
    host.style.background = '#ffffff';
    host.style.zIndex = '-9999';
    host.style.pointerEvents = 'none';

    const clone = srcEl.cloneNode(true);
    clone.style.transform = 'none';
    clone.style.margin = '0';
    clone.style.boxShadow = 'none';
    clone.style.width = `${sheetW}px`;
    clone.style.height = `${sheetH}px`;
    clone.querySelectorAll('.no-print').forEach((n) => n.remove());
    host.appendChild(clone);
    document.body.appendChild(host);

    try {
      await new Promise((r) => setTimeout(r, 90));
      const canvas = await html2canvas(clone, {
        scale: isMobile ? 1.8 : 2.1,
        useCORS: true,
        allowTaint: false,
        backgroundColor: '#ffffff',
        width: sheetW,
        height: sheetH,
        windowWidth: sheetW,
        windowHeight: sheetH,
        logging: false
      });
      return canvas;
    } finally {
      host.remove();
    }
  }, [isMobile, sheetW, sheetH]);

  const handleDownloadPng = async () => {
    if (exportBusy) return;
    setSelectedIds([]);
    setSeatPicker(null);
    setExportBusy('png');
    try {
      const canvas = await captureSeatingSheetCanvas();
      const filename = `ប្លង់អង្គុយ_${activeClassMeta.shortLabel}_${activeYear}.png`;
      await new Promise((resolve, reject) => {
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('មិនអាចបង្កើតរូបភាព PNG បានទេ'));
              return;
            }
            triggerBlobDownload(blob, filename, 'image/png');
            resolve();
          },
          'image/png',
          1
        );
      });
      canvas.width = 0;
      canvas.height = 0;
      showToast(`បានទាញយករូបភាព ${filename} រួចរាល់!`);
    } catch (err) {
      console.error('Seating PNG export error:', err);
      showToast('មិនអាចទាញយករូបភាព PNG បានទេ៖ ' + (err?.message || ''), 'error');
    } finally {
      setExportBusy('');
    }
  };

  const handleDownloadPdf = async () => {
    if (exportBusy) return;
    setSelectedIds([]);
    setSeatPicker(null);
    setExportBusy('pdf');
    try {
      reportFileCaptureProgress?.(0.25, isPortraitSheet ? 'កំពុងថតប្លង់អង្គុយ A4 បញ្ឈរ' : 'កំពុងថតប្លង់អង្គុយ A4 ផ្ដេក');
      const [{ jsPDF }, canvas] = await Promise.all([
        loadCanvasExportLibs(),
        captureSeatingSheetCanvas()
      ]);
      reportFileCaptureProgress?.(0.72, 'កំពុងបង្កើតឯកសារ PDF');
      const imgData = canvas.toDataURL('image/jpeg', 0.95);
      const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: roomOrientation });
      const pageWmm = isPortraitSheet ? 210 : 297;
      const pageHmm = isPortraitSheet ? 297 : 210;
      const pad = 3;
      const maxW = pageWmm - pad * 2;
      const maxH = pageHmm - pad * 2;
      let drawW = maxW;
      let drawH = (sheetH / sheetW) * drawW;
      if (drawH > maxH) {
        drawH = maxH;
        drawW = (sheetW / sheetH) * drawH;
      }
      const offsetX = Math.max(pad, (pageWmm - drawW) / 2);
      const offsetY = Math.max(pad, (pageHmm - drawH) / 2);
      pdf.addImage(imgData, 'JPEG', offsetX, offsetY, drawW, drawH);

      const filename = `ប្លង់អង្គុយ_${activeClassMeta.shortLabel}_${activeYear}.pdf`;
      if (isFileCaptureActive()) {
        recordCapturedFile(pdf.output('blob'), filename, 'application/pdf', { silentProgress: true });
        reportFileCaptureProgress?.(1, 'បង្កើត PDF រួចរាល់');
      } else {
        pdf.save(filename);
        showToast(`បានទាញយក PDF ${filename} រួចរាល់!`);
      }
      canvas.width = 0;
      canvas.height = 0;
    } catch (err) {
      console.error('Seating PDF export error:', err);
      if (isFileCaptureActive()) recordFileCaptureError(err);
      showToast('មិនអាចទាញយក PDF បានទេ៖ ' + (err?.message || ''), 'error');
    } finally {
      setExportBusy('');
    }
  };

  const handlePrintA4 = () => {
    if (!sheetRef.current) return;
    setSelectedIds([]);
    setSeatPicker(null);

    // Wait 2 paint frames so cleared selection rings/handles unmount before cloning for print
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const srcEl = sheetRef.current;
        if (!srcEl) return;

        const existingPortal = document.getElementById('classroom-seating-print-portal');
        if (existingPortal) existingPortal.remove();
        const existingStyle = document.getElementById('classroom-seating-print-style');
        if (existingStyle) existingStyle.remove();

        const pageWidthMm = isPortraitSheet ? 210 : 297;
        const pageHeightMm = isPortraitSheet ? 296.5 : 209.5;
        const hideBrowserMarginBoxes =
          '@top-left { content: ""; } @top-center { content: ""; } @top-right { content: ""; } ' +
          '@bottom-left { content: ""; } @bottom-center { content: ""; } @bottom-right { content: ""; }';

        const styleEl = document.createElement('style');
        styleEl.id = 'classroom-seating-print-style';
        styleEl.textContent = `
          @page { size: A4 ${roomOrientation}; margin: 0; ${hideBrowserMarginBoxes} }
          @media screen { #classroom-seating-print-portal { display: none !important; } }
          @media print {
            html, body {
              margin: 0 !important;
              padding: 0 !important;
              width: ${pageWidthMm}mm !important;
              height: ${pageHeightMm}mm !important;
              overflow: hidden !important;
              background: #ffffff !important;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            body > *:not(#classroom-seating-print-portal) { display: none !important; }
            #classroom-seating-print-portal {
              display: flex !important;
              align-items: center !important;
              justify-content: center !important;
              width: ${pageWidthMm}mm !important;
              height: ${pageHeightMm}mm !important;
              max-width: ${pageWidthMm}mm !important;
              max-height: ${pageHeightMm}mm !important;
              margin: 0 !important;
              padding: 0 !important;
              overflow: hidden !important;
              page-break-inside: avoid !important;
              break-inside: avoid !important;
              background: #ffffff !important;
            }
            #classroom-seating-print-portal .seating-a4-sheet {
              box-shadow: none !important;
              margin: 0 !important;
              border: none !important;
              flex-shrink: 0 !important;
              width: ${sheetW}px !important;
              min-width: ${sheetW}px !important;
              max-width: ${sheetW}px !important;
              height: ${sheetH}px !important;
              min-height: ${sheetH}px !important;
              max-height: ${sheetH}px !important;
              transform: scale(0.945) !important;
              transform-origin: center center !important;
              overflow: visible !important;
              page-break-inside: avoid !important;
              break-inside: avoid !important;
            }
            #classroom-seating-print-portal .no-print { display: none !important; }
          }
        `;

        const portal = document.createElement('div');
        portal.id = 'classroom-seating-print-portal';
        const clone = srcEl.cloneNode(true);
        clone.style.transform = 'none';
        clone.querySelectorAll('.no-print').forEach((n) => n.remove());
        portal.appendChild(clone);

        document.head.appendChild(styleEl);
        document.body.appendChild(portal);

        const cleanup = () => {
          portal.remove();
          styleEl.remove();
          window.removeEventListener('afterprint', cleanup);
        };
        window.addEventListener('afterprint', cleanup);

        // Flush CSSOM/layout + 1 frame so Chrome/Edge locks A4 orientation before opening Print Preview
        void document.documentElement.offsetHeight;
        requestAnimationFrame(() => window.print());
      });
    });
  };

  // =========================================================================
  // Admin Public Link Actions
  // =========================================================================
  const publicSeatingUrl = useMemo(
    () =>
      buildPublicSeatingUrl(activeYear, {
        gradeKey: linkScopeClassOnly ? selectedGradeKey : ''
      }),
    [activeYear, linkScopeClassOnly, selectedGradeKey]
  );

  const handleCopyPublicLink = async () => {
    try {
      await navigator.clipboard.writeText(publicSeatingUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
      showToast('បានចម្លង Link ប្លង់អង្គុយរួចរាល់!');
    } catch {
      window.prompt('ចម្លង Link ប្លង់អង្គុយ៖', publicSeatingUrl);
    }
  };

  const handleSaveLinkSettings = async () => {
    setLinkCfgSaving(true);
    try {
      const saved = await saveSeatingConfig(activeYear, linkCfg);
      const savedCfgObj = {
        isOpen: saved.isOpen !== false,
        allowPublicEdit: Boolean(saved.allowPublicEdit),
        pinCode: String(saved.pinCode || '').trim(),
        pinScope: saved.pinScope === 'all' ? 'all' : 'edit'
      };
      setLinkCfg(savedCfgObj);
      onConfigSaved?.(savedCfgObj);
      // Also make sure current plan & roster are published to Cloud so public visitors immediately see latest
      if (latestPlanRef.current) {
        await saveClassroomSeatingPlan(activeYear, latestPlanRef.current, { updatedBy: 'admin' });
      }
      if (students.length > 0) {
        await publishSeatingStudentRoster(activeYear, students);
      }
      showToast('បានរក្សាទុកការកំណត់ Link ប្លង់អង្គុយរួចរាល់!');
    } catch (err) {
      showToast(err?.message || 'មិនអាចរក្សាទុកការកំណត់ Link បានទេ', 'error');
    } finally {
      setLinkCfgSaving(false);
    }
  };

  const handleSendLinkTelegram = async () => {
    if (sendingLinkTg) return;
    setSendingLinkTg(true);
    try {
      const yKh = toKhmerDigits(activeYear);
      const classLine = linkScopeClassOnly
        ? `📚 ថ្នាក់៖ <b>${activeClassMeta.label}</b> (${activeRoom.roomCode || ''})`
        : '📚 គ្រប់ថ្នាក់ទាំង ៤ (មត្តេយ្យ • ទី១ • ទី២ • ទី៣)';
      const permLine = linkCfg.allowPublicEdit
        ? '✏️ សិទ្ធិ៖ មើលបានទាំង PC/Mobile • កែប្លង់បានលើ PC'
        : '👁️ សិទ្ធិ៖ មើល ទាញយក PNG/PDF និង Print';
      const pinLine = linkCfg.pinCode ? `🔐 កូដ PIN៖ <code>${linkCfg.pinCode}</code>` : '';
      const msg = [
        '🪑 <b>Link ប្លង់អង្គុយសមណសិស្ស Online</b>',
        '🏫 <b>ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង</b>',
        `📅 ឆ្នាំសិក្សា៖ ${yKh}`,
        classLine,
        permLine,
        ...(pinLine ? [pinLine] : []),
        `🔗 <a href="${publicSeatingUrl}">${publicSeatingUrl}</a>`
      ].join('\n');
      const res = await sendTelegramHtmlMessage(DEFAULT_SUBSCRIBERS.slice(0, 3), msg);
      if (res.ok) showToast('បានផ្ញើ Link ប្លង់អង្គុយទៅ Telegram រួចរាល់!');
      else showToast('មិនអាចផ្ញើទៅ Telegram បានទេ សូមពិនិត្យការតភ្ជាប់។', 'error');
    } catch {
      showToast('មានបញ្ហាក្នុងការផ្ញើទៅ Telegram', 'error');
    } finally {
      setSendingLinkTg(false);
    }
  };

  // =========================================================================
  // Reusable A4 Landscape Seating Sheet (1123px × 794px — Identical PC === Mobile === Export!)
  // =========================================================================
  const yNum = parseInt(String(activeYear || '2026').replace(/[^0-9]/g, ''), 10) || 2026;
  const academicYearLabel = `ព.ស.${toKhmerDigits(getBuddhistEra(yNum))} គ.ស.${toKhmerDigits(yNum)}-${toKhmerDigits(yNum + 1)}`;

  const renderA4SeatingSheet = () => (
    <div
      ref={sheetRef}
      className="seating-a4-sheet"
      onClick={() => {
        if (justFinishedMarqueeRef.current) {
          justFinishedMarqueeRef.current = false;
          return;
        }
        if (canActuallyEdit) {
          setSelectedIds([]);
          setSeatPicker(null);
        }
      }}
      style={{
        width: sheetW,
        height: sheetH,
        background: '#ffffff',
        color: '#0f172a',
        boxShadow: '0 8px 28px rgba(15, 23, 42, 0.14)',
        border: '1px solid #e2e8f0',
        borderRadius: 4,
        padding: isPortraitSheet ? '14px 18px 14px' : '16px 24px 16px',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
        fontFamily: SIEMREAP_FONT,
        fontSynthesis: 'weight style',
        userSelect: 'none',
        position: 'relative',
        overflow: 'hidden'
      }}
    >
      {/* Official Monastic School Header (Adapts cleanly between A4 Landscape & A4 Portrait) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isPortraitSheet ? '210px 1fr 158px' : '295px 1fr 250px',
          alignItems: 'center',
          gap: isPortraitSheet ? 6 : 10,
          paddingBottom: 8,
          borderBottom: '1.5px solid #cbd5e1',
          flexShrink: 0
        }}
      >
        {/* Left: Ministry & School */}
        <div style={{ display: 'flex', alignItems: 'center', gap: isPortraitSheet ? 6 : 9 }}>
          <img
            src="/logo-header.png"
            alt=""
            width={isPortraitSheet ? 38 : 44}
            height={isPortraitSheet ? 38 : 44}
            style={{
              borderRadius: '50%',
              objectFit: 'contain',
              border: '1.5px solid #f59e0b',
              background: '#ffffff',
              padding: 2,
              flexShrink: 0
            }}
          />
          <div style={{ lineHeight: 1.72 }}>
            <div style={{ fontFamily: MOUL_FONT, fontSize: isPortraitSheet ? 8.4 : 9.8, color: '#0f172a' }}>
              ក្រសួងធម្មការនិងសាសនា
            </div>
            <div style={{ fontFamily: MOUL_FONT, fontSize: isPortraitSheet ? 8.2 : 9.6, color: '#0f172a' }}>
              មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម
            </div>
            <div style={{ fontFamily: SIEMREAP_FONT, fontSize: isPortraitSheet ? 8.4 : 9.6, fontWeight: 700, color: '#92400e', lineHeight: 1.65 }}>
              ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង
            </div>
          </div>
        </div>

        {/* Center: Official Kingdom & Title */}
        <div style={{ textAlign: 'center', lineHeight: 1.65 }}>
          <div style={{ fontFamily: MOUL_FONT, fontSize: isPortraitSheet ? 10.2 : 11.8, color: '#0f172a' }}>
            ព្រះរាជាណាចក្រកម្ពុជា • ជាតិ សាសនា ព្រះមហាក្សត្រ
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', margin: '0 0 1px' }}>
            <KhmerRoyalDivider size={isPortraitSheet ? 11 : 12} color="#92400e" />
          </div>
          <div style={{ fontFamily: MOUL_FONT, fontSize: isPortraitSheet ? 11.6 : 13.4, color: activeClassMeta.accent, lineHeight: 1.72 }}>
            {activeRoom.roomTitle || `ប្លង់អង្គុយសមណសិស្ស — ${activeClassMeta.label}`}
          </div>
          <div style={{ fontSize: isPortraitSheet ? 8.8 : 10, color: '#475569', fontWeight: 600, lineHeight: 1.62 }}>
            ឆ្នាំសិក្សា {academicYearLabel}
            {activeRoom.roomCode ? `  •  ${activeRoom.roomCode}` : ''}
            {activeRoom.teacherName ? `  •  គ្រូបន្ទុកថ្នាក់៖ ${activeRoom.teacherName}` : ''}
          </div>
        </div>

        {/* Right: Clean Compact Room Summary Box */}
        <div
          style={{
            background: activeClassMeta.softBg,
            border: `1.2px solid ${activeClassMeta.accent}40`,
            borderRadius: 8,
            padding: isPortraitSheet ? '5px 8px' : '7px 12px',
            display: 'flex',
            flexDirection: 'column',
            gap: 2.5,
            fontSize: isPortraitSheet ? 8.8 : 10.2,
            color: '#1e293b'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
            <span>ថ្នាក់៖ <strong style={{ color: activeClassMeta.accent }}>{activeClassMeta.shortLabel}</strong></span>
            <span>សរុប៖ <strong>{toKhmerDigits(seatingStats.totalStudents)}</strong> អង្គ</span>
          </div>
          <div>
            អង្គុយរួច៖ <strong style={{ color: '#15803d' }}>{toKhmerDigits(seatingStats.occupiedSeats)}</strong>/{toKhmerDigits(seatingStats.totalSeats)} កៅអី
          </div>
        </div>
      </div>

      {/* Full-Sheet Single A4 Classroom Floorplan Area (Supports Draggable 4-Edge Walls!) */}
      <div
        style={{
          flex: '1 1 auto',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
          padding: '14px 4px 10px',
          minHeight: 0,
          cursor: marqueeBox ? 'crosshair' : 'default'
        }}
      >
        <div
          style={{
            position: 'relative',
            width: roomMetrics.maxCanvasW,
            height: roomMetrics.maxCanvasH,
            flexShrink: 0
          }}
        >
        <div
          ref={floorCanvasRef}
          style={{
            position: 'absolute',
            left: roomMetrics.wallInsets.left,
            top: roomMetrics.wallInsets.top,
            width: roomMetrics.canvasW,
            height: roomMetrics.canvasH,
            backgroundColor: activeFloorTheme.wallInner,
            border: `2.2px solid ${activeWallDragEdge ? '#2563eb' : activeFloorTheme.wallColor}`,
            borderRadius: 10,
            boxShadow: '0 4px 14px rgba(71,60,51,0.08)',
            boxSizing: 'content-box'
          }}
        >
          {/* Inner Classroom Wall + Floor Grid Layer (real nested DOM — avoids html2canvas inset box-shadow glitches) */}
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 5,
              borderRadius: 6,
              border: `1.5px solid ${activeFloorTheme.wallColor}b0`,
              backgroundColor: activeFloorTheme.bg,
              backgroundImage:
                activeRoom.showGrid !== false
                  ? `linear-gradient(to right, ${activeFloorTheme.gridColor} 1px, transparent 1px), linear-gradient(to bottom, ${activeFloorTheme.gridColor} 1px, transparent 1px)`
                  : 'none',
              backgroundSize: `${Math.round(roomMetrics.pxPerMeterX / 2)}px ${Math.round(roomMetrics.pxPerMeterY / 2)}px`,
              backgroundPosition: '-5px -5px',
              pointerEvents: 'none',
              boxSizing: 'border-box',
              zIndex: 0
            }}
          />
          {/* PC-Only 4-Edge Perimeter Wall Drag Handles (Left / Right / Top / Bottom — Stripped on Print/PDF!) */}
          {canActuallyEdit && (
            <>
              {/* Left Wall Edge Drag Handle */}
              <div
                className="no-print"
                title="អូសគែមជញ្ជាំងខាងឆ្វេង (ទាញឆ្វេង-ស្ដាំ)"
                onPointerDown={(e) => startWallResizeAction(e, 'left')}
                onClick={(e) => e.stopPropagation()}
                style={{
                  position: 'absolute',
                  left: -9,
                  top: 26,
                  bottom: 26,
                  width: 16,
                  cursor: 'ew-resize',
                  zIndex: 30,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <span
                  style={{
                    width: 6,
                    height: 46,
                    borderRadius: 999,
                    background: activeWallDragEdge === 'left' ? '#2563eb' : 'rgba(37, 99, 235, 0.52)',
                    border: '1.5px solid #ffffff',
                    boxShadow: '0 1px 4px rgba(15,23,42,0.28)',
                    pointerEvents: 'none'
                  }}
                />
              </div>

              {/* Right Wall Edge Drag Handle */}
              <div
                className="no-print"
                title="អូសគែមជញ្ជាំងខាងស្ដាំ (ទាញឆ្វេង-ស្ដាំ)"
                onPointerDown={(e) => startWallResizeAction(e, 'right')}
                onClick={(e) => e.stopPropagation()}
                style={{
                  position: 'absolute',
                  right: -9,
                  top: 26,
                  bottom: 26,
                  width: 16,
                  cursor: 'ew-resize',
                  zIndex: 30,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <span
                  style={{
                    width: 6,
                    height: 46,
                    borderRadius: 999,
                    background: activeWallDragEdge === 'right' ? '#2563eb' : 'rgba(37, 99, 235, 0.52)',
                    border: '1.5px solid #ffffff',
                    boxShadow: '0 1px 4px rgba(15,23,42,0.28)',
                    pointerEvents: 'none'
                  }}
                />
              </div>

              {/* Top Wall Edge Drag Handle */}
              <div
                className="no-print"
                title="អូសគែមជញ្ជាំងខាងលើ (ទាញឡើង-ចុះ)"
                onPointerDown={(e) => startWallResizeAction(e, 'top')}
                onClick={(e) => e.stopPropagation()}
                style={{
                  position: 'absolute',
                  top: -9,
                  left: 26,
                  right: 26,
                  height: 16,
                  cursor: 'ns-resize',
                  zIndex: 30,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <span
                  style={{
                    width: 46,
                    height: 6,
                    borderRadius: 999,
                    background: activeWallDragEdge === 'top' ? '#2563eb' : 'rgba(37, 99, 235, 0.52)',
                    border: '1.5px solid #ffffff',
                    boxShadow: '0 1px 4px rgba(15,23,42,0.28)',
                    pointerEvents: 'none'
                  }}
                />
              </div>

              {/* Bottom Wall Edge Drag Handle */}
              <div
                className="no-print"
                title="អូសគែមជញ្ជាំងខាងក្រោម (ទាញឡើង-ចុះ)"
                onPointerDown={(e) => startWallResizeAction(e, 'bottom')}
                onClick={(e) => e.stopPropagation()}
                style={{
                  position: 'absolute',
                  bottom: -9,
                  left: 26,
                  right: 26,
                  height: 16,
                  cursor: 'ns-resize',
                  zIndex: 30,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <span
                  style={{
                    width: 46,
                    height: 6,
                    borderRadius: 999,
                    background: activeWallDragEdge === 'bottom' ? '#2563eb' : 'rgba(37, 99, 235, 0.52)',
                    border: '1.5px solid #ffffff',
                    boxShadow: '0 1px 4px rgba(15,23,42,0.28)',
                    pointerEvents: 'none'
                  }}
                />
              </div>
            </>
          )}

          {/* Render Every Classroom Object */}
          {(effectiveRoomForRender.items || []).map((item) => {
            const isSelected = canActuallyEdit && selectedItemId === item.id;
            const isInMultiGroup = isGroupActive && validSelectedIdSet.has(item.id);
            const isMarqueeHit = Boolean(marqueePreviewIdSet && marqueePreviewIdSet.has(item.id));
            const rot = Number(item.rotation) || 0;
            return (
              <div
                key={item.id}
                onPointerDown={(e) => startItemPointerAction(e, item, 'move')}
                onClick={(e) => {
                  if (!canActuallyEdit) return;
                  e.stopPropagation();
                }}
                style={{
                  position: 'absolute',
                  left: item.x,
                  top: item.y,
                  width: item.w,
                  height: item.h,
                  cursor: canActuallyEdit ? 'grab' : 'default',
                  zIndex: isSelected
                    ? 45
                    : item.type === 'window' || item.type === 'door'
                      ? 36
                      : item.type === 'desk'
                        ? 15
                        : 10,
                  boxSizing: 'border-box'
                }}
              >
                {/* Rotated inner visual */}
                <div
                  style={{
                    width: '100%',
                    height: '100%',
                    transform: rot ? `rotate(${rot}deg)` : undefined,
                    transformOrigin: 'center center'
                  }}
                >
                  <ClassroomObjectVisual
                    item={item}
                    room={effectiveRoomForRender}
                    isSelected={isSelected || isInMultiGroup || isMarqueeHit}
                    activeSeatIdx={seatPicker && seatPicker.deskId === item.id ? seatPicker.seatIdx : -1}
                    canEdit={canActuallyEdit && !isGroupActive && !marqueeBox}
                    highlightStudentIds={searchMatchInfo.ids}
                    onSelectSeat={(deskId, seatIdx) => {
                      setSelectedIds([deskId]);
                      setSeatPicker({ deskId, seatIdx });
                      setSeatPickerFilter('unassigned');
                      setSeatPickerQuery('');
                      setCustomGuestName('');
                      setRightDockCollapsed(false);
                    }}
                    onSeatDropStudent={handleSeatDropStudent}
                    onSeatDragStart={handleSeatDragStart}
                  />
                </div>

                {/* PC-only Floating Quick Controls & Resize Handle (Stripped on Export/Print!) */}
                {isSelected && (
                  <>
                    <div
                      className="no-print"
                      onPointerDown={(e) => e.stopPropagation()}
                      style={{
                        position: 'absolute',
                        top: -30,
                        right: 0,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 3,
                        background: '#0f172a',
                        padding: '3px 5px',
                        borderRadius: 7,
                        boxShadow: '0 4px 12px rgba(15,23,42,0.32)',
                        zIndex: 60
                      }}
                    >
                      <button
                        type="button"
                        title="បង្វិល 90°"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRotateItem(item.id);
                        }}
                        style={{
                          background: '#334155',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: 5,
                          padding: '3px 5px',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center'
                        }}
                      >
                        <RotateCw size={12} />
                      </button>
                      {!isSingletonType(item.type) && (
                        <button
                          type="button"
                          title="ចម្លងវត្ថុនេះ"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDuplicateItem(item.id);
                          }}
                          style={{
                            background: '#334155',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: 5,
                            padding: '3px 5px',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center'
                          }}
                        >
                          <CopyPlus size={12} />
                        </button>
                      )}
                      <button
                        type="button"
                        title="លុបវត្ថុនេះ"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteItem(item.id);
                        }}
                        style={{
                          background: '#dc2626',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: 5,
                          padding: '3px 5px',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center'
                        }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>

                    {/* Corner Resize Handle */}
                    <div
                      className="no-print"
                      title="អូសដើម្បីពង្រីក ឬបង្រួមទំហំ"
                      onPointerDown={(e) => startItemPointerAction(e, item, 'resize')}
                      style={{
                        position: 'absolute',
                        right: -7,
                        bottom: -7,
                        width: 15,
                        height: 15,
                        borderRadius: 4,
                        background: '#2563eb',
                        border: '2px solid #ffffff',
                        boxShadow: '0 2px 6px rgba(37,99,235,0.45)',
                        cursor: 'nwse-resize',
                        zIndex: 60
                      }}
                    />
                  </>
                )}
              </div>
            );
          })}

          {/* PC-Only Interactive Group Bounding Box for ANY Multi-Selection (Mouse Marquee, Row/Col, or All Desks!) */}
          {isGroupActive && selectionGroupInfo.bounds && (() => {
            const gb = selectionGroupInfo.bounds;
            const alignLeft = gb.x < 120;
            const alignRight = !alignLeft && gb.x + gb.w > roomMetrics.canvasW - 120;
            const barPosStyle = alignLeft
              ? { left: 0, transform: 'none' }
              : alignRight
                ? { right: 0, left: 'auto', transform: 'none' }
                : { left: '50%', transform: 'translateX(-50%)' };
            const groupBadgeText =
              selectionGroupInfo.allAreDesks && selectionGroupInfo.grid
                ? `${isAllDesksSelected ? 'តុទាំង' : 'តុ'} ${toKhmerDigits(selectionGroupInfo.count)} (${toKhmerDigits(selectionGroupInfo.grid.maxCols)} ជួរឈរ × ${toKhmerDigits(selectionGroupInfo.grid.numRows)} ជួរដេក)`
                : `បានជ្រើស ${toKhmerDigits(selectionGroupInfo.count)} វត្ថុ`;

            return (
            <div
              className="no-print"
              onPointerDown={(e) => startGroupPointerAction(e, 'move')}
              onClick={(e) => e.stopPropagation()}
              title="អូសដើម្បីរំកិលវត្ថុទាំងអស់ដែលបានជ្រើសព្រមគ្នា"
              style={{
                position: 'absolute',
                left: gb.x - 5,
                top: gb.y - 5,
                width: gb.w + 10,
                height: gb.h + 10,
                border: '2px dashed #2563eb',
                borderRadius: 12,
                background: 'rgba(37, 99, 235, 0.06)',
                boxShadow: '0 0 0 3px rgba(37, 99, 235, 0.14)',
                cursor: 'grab',
                zIndex: 55,
                boxSizing: 'border-box'
              }}
            >
              {/* Floating Multi-Select Group Action Bar */}
              <div
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
                style={{
                  position: 'absolute',
                  top: gb.y < 46 ? 6 : -37,
                  ...barPosStyle,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  background: '#0f172a',
                  color: '#ffffff',
                  padding: '4px 6px 4px 10px',
                  borderRadius: 999,
                  boxShadow: '0 6px 18px rgba(15, 23, 42, 0.34)',
                  whiteSpace: 'nowrap',
                  zIndex: 70
                }}
              >
                <span style={{ fontSize: 11, fontWeight: 700, color: '#93c5fd' }}>
                  ✓ {groupBadgeText}
                </span>
                {isAllDesksSelected && (
                  <button
                    type="button"
                    onClick={() => handleFitDesksGroup()}
                    title="ពង្រីកតុទាំងអស់ឱ្យរត់ពេញបន្ទប់ (រក្សាជួរដេក × ជួរឈរដដែល)"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      padding: '3.5px 10px',
                      borderRadius: 999,
                      border: 'none',
                      background: 'linear-gradient(135deg, #2563eb 0%, #0284c7 100%)',
                      color: '#ffffff',
                      fontSize: 11,
                      fontWeight: 800,
                      fontFamily: SIEMREAP_FONT,
                      cursor: 'pointer'
                    }}
                  >
                    <Maximize2 size={11.5} />
                    <span>Fit ពេញបន្ទប់</span>
                  </button>
                )}
                {selectionGroupInfo.hasDuplicatable && (
                  <button
                    type="button"
                    onClick={handleDuplicateSelectedGroup}
                    title="ចម្លងវត្ថុទាំងអស់ដែលបានជ្រើស"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 3.5,
                      padding: '3.5px 8px',
                      borderRadius: 999,
                      border: 'none',
                      background: '#334155',
                      color: '#ffffff',
                      fontSize: 10.8,
                      fontWeight: 700,
                      fontFamily: SIEMREAP_FONT,
                      cursor: 'pointer'
                    }}
                  >
                    <CopyPlus size={11.5} />
                    <span>ចម្លង</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDeleteSelectedGroup}
                  title="លុបវត្ថុទាំងអស់ដែលបានជ្រើស (Delete)"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 3.5,
                    padding: '3.5px 9px',
                    borderRadius: 999,
                    border: 'none',
                    background: '#dc2626',
                    color: '#ffffff',
                    fontSize: 11,
                    fontWeight: 800,
                    fontFamily: SIEMREAP_FONT,
                    cursor: 'pointer'
                  }}
                >
                  <Trash2 size={11.5} />
                  <span>លុប ({toKhmerDigits(selectionGroupInfo.count)})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  title="ដកការជ្រើសទាំងអស់ (Esc)"
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: '50%',
                    border: 'none',
                    background: '#334155',
                    color: '#ffffff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer'
                  }}
                >
                  <X size={12} />
                </button>
              </div>

              {/* Right-Edge Group Width Resize Handle */}
              <div
                title="អូសដើម្បីពង្រីក ឬបង្រួមទទឹងក្រុមនេះ"
                onPointerDown={(e) => startGroupPointerAction(e, 'resize-x')}
                style={{
                  position: 'absolute',
                  right: -6,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  width: 10,
                  height: 30,
                  borderRadius: 999,
                  background: '#2563eb',
                  border: '2px solid #ffffff',
                  boxShadow: '0 2px 6px rgba(37,99,235,0.45)',
                  cursor: 'ew-resize',
                  zIndex: 65
                }}
              />

              {/* Bottom-Edge Group Height Resize Handle */}
              <div
                title="អូសដើម្បីពង្រីក ឬបង្រួមកម្ពស់ក្រុមនេះ"
                onPointerDown={(e) => startGroupPointerAction(e, 'resize-y')}
                style={{
                  position: 'absolute',
                  bottom: -6,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  width: 30,
                  height: 10,
                  borderRadius: 999,
                  background: '#2563eb',
                  border: '2px solid #ffffff',
                  boxShadow: '0 2px 6px rgba(37,99,235,0.45)',
                  cursor: 'ns-resize',
                  zIndex: 65
                }}
              />

              {/* Bottom-Right Corner Proportional Resize Handle */}
              <div
                title="អូសជ្រុងនេះដើម្បីពង្រីក ឬបង្រួមក្រុមនេះព្រមគ្នា"
                onPointerDown={(e) => startGroupPointerAction(e, 'resize')}
                style={{
                  position: 'absolute',
                  right: -8,
                  bottom: -8,
                  width: 17,
                  height: 17,
                  borderRadius: 5,
                  background: '#2563eb',
                  border: '2.5px solid #ffffff',
                  boxShadow: '0 2px 8px rgba(37,99,235,0.52)',
                  cursor: 'nwse-resize',
                  zIndex: 68
                }}
              />
            </div>
            );
          })()}

          {/* PC-Only Live Smart Row & Column Alignment Guides (Stripped on Export/Print!) */}
          {canActuallyEdit && (alignGuides.v.length > 0 || alignGuides.h.length > 0) && (
            <div
              className="no-print"
              style={{
                position: 'absolute',
                inset: 0,
                pointerEvents: 'none',
                zIndex: 85
              }}
            >
              {alignGuides.v.map((g) => (
                <div
                  key={`vg-${g.pos}`}
                  style={{
                    position: 'absolute',
                    left: g.pos,
                    top: 0,
                    bottom: 0,
                    width: 0,
                    borderLeft: `1.5px ${g.isCenter ? 'solid' : 'dashed'} #e11d48`,
                    boxShadow: '0 0 4px rgba(225, 29, 72, 0.35)'
                  }}
                >
                  {g.isCenter && (
                    <span
                      style={{
                        position: 'absolute',
                        top: 4,
                        left: 4,
                        background: '#e11d48',
                        color: '#ffffff',
                        fontSize: 9,
                        fontWeight: 800,
                        padding: '0.5px 5px',
                        borderRadius: 999,
                        whiteSpace: 'nowrap',
                        lineHeight: 1.5
                      }}
                    >
                      កណ្ដាល
                    </span>
                  )}
                </div>
              ))}
              {alignGuides.h.map((g) => (
                <div
                  key={`hg-${g.pos}`}
                  style={{
                    position: 'absolute',
                    top: g.pos,
                    left: 0,
                    right: 0,
                    height: 0,
                    borderTop: `1.5px ${g.isCenter ? 'solid' : 'dashed'} #e11d48`,
                    boxShadow: '0 0 4px rgba(225, 29, 72, 0.35)'
                  }}
                />
              ))}
            </div>
          )}

          {/* PC-Only Live Mouse Drag-Select Marquee Rectangle (Stripped on Export/Print!) */}
          {canActuallyEdit && marqueeBox && (
            <div
              className="no-print"
              style={{
                position: 'absolute',
                left: marqueeBox.x,
                top: marqueeBox.y,
                width: marqueeBox.w,
                height: marqueeBox.h,
                border: '1.5px solid #2563eb',
                background: 'rgba(37, 99, 235, 0.13)',
                borderRadius: 4,
                pointerEvents: 'none',
                zIndex: 80,
                boxSizing: 'border-box'
              }}
            />
          )}
        </div>
        </div>
      </div>
    </div>
  );

  // Filtered students for Inline Right-Sidebar Student List (Default: UNASSIGNED students only!)
  const seatPickerStudents = useMemo(() => {
    if (!seatPicker) return [];
    const seatedLookup = new Map();
    (activeRoom.items || []).forEach((it) => {
      if (it.type !== 'desk' || !Array.isArray(it.seats)) return;
      it.seats.forEach((seat) => {
        if (seat?.studentName) {
          if (seat.studentId) seatedLookup.set(String(seat.studentId), it.label || 'តុ');
          seatedLookup.set(`n:${String(seat.studentName).trim().replace(/\s+/g, '')}`, it.label || 'តុ');
        }
      });
    });

    const enriched = classStudents.map((s) => {
      const deskLabel =
        (s.id && seatedLookup.get(String(s.id))) ||
        seatedLookup.get(`n:${String(s.name || '').trim().replace(/\s+/g, '')}`) ||
        '';
      return { ...s, seatedAt: deskLabel };
    });

    const scoped =
      seatPickerFilter === 'unassigned' ? enriched.filter((s) => !s.seatedAt) : enriched;

    const filtered = seatPickerQuery.trim()
      ? filterAndRankKhmerSearch(scoped, seatPickerQuery, (s) => [s.name, s.studentId, s.seatedAt])
      : scoped;

    return filtered.sort((a, b) => {
      if (!a.seatedAt && b.seatedAt) return -1;
      if (a.seatedAt && !b.seatedAt) return 1;
      return 0;
    });
  }, [seatPicker, seatPickerFilter, classStudents, activeRoom.items, seatPickerQuery]);

  const activeSeatTargetInfo = useMemo(() => {
    if (!seatPicker) return null;
    const desk = (activeRoom.items || []).find((it) => it.id === seatPicker.deskId);
    const seat = desk?.seats?.[seatPicker.seatIdx] || null;
    return desk && seat ? { desk, seat } : null;
  }, [seatPicker, activeRoom.items]);

  if (loadingPlan) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 10,
          padding: 48,
          color: '#64748b',
          fontSize: 13.5,
          fontWeight: 600
        }}
      >
        <RefreshCw size={22} className="spin" style={{ color: '#b45309' }} />
        <span>កំពុងផ្ទុកប្លង់អង្គុយសមណសិស្ស...</span>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 10 : 12 }}>
      {/* Toast Notification */}
      {statusToast && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            padding: '8px 12px',
            borderRadius: 9,
            fontSize: 12.2,
            fontWeight: 700,
            background:
              statusToast.type === 'error'
                ? '#fee2e2'
                : statusToast.type === 'info'
                  ? '#eff6ff'
                  : '#dcfce7',
            color:
              statusToast.type === 'error'
                ? '#b91c1c'
                : statusToast.type === 'info'
                  ? '#1d4ed8'
                  : '#15803d',
            border: `1px solid ${
              statusToast.type === 'error'
                ? '#fecaca'
                : statusToast.type === 'info'
                  ? '#bfdbfe'
                  : '#bbf7d0'
            }`
          }}
        >
          <span>{statusToast.msg}</span>
          <button
            type="button"
            onClick={() => setStatusToast(null)}
            style={{ background: 'transparent', border: 'none', color: 'inherit', cursor: 'pointer', padding: 2 }}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Top Toolbar: Class Tabs + Search + Export/Print + Link Controls */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          background: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: 12,
          padding: isMobile ? '10px' : compactHeader ? '10px 12px' : '10px 14px'
        }}
      >
        {/* Row 1: 4 Class Selector Pills + Mobile Notice or PC Save/Link Actions */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
            {SEATING_CLASSES.map((cls) => {
              const active = selectedGradeKey === cls.gradeKey;
              const cnt = (studentsByGrade[cls.gradeKey] || []).length;
              return (
                <button
                  key={cls.gradeKey}
                  type="button"
                  onClick={() => {
                    setSelectedGradeKey(cls.gradeKey);
                    setSelectedIds([]);
                    setSeatPicker(null);
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: isMobile ? '6px 10px' : '7px 12px',
                    borderRadius: 9,
                    border: `1.5px solid ${active ? cls.accent : '#cbd5e1'}`,
                    background: active ? cls.accent : '#ffffff',
                    color: active ? '#ffffff' : '#334155',
                    fontSize: isMobile ? 12 : 12.6,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  <span>{isMobile ? cls.shortLabel : cls.label}</span>
                  <span
                    style={{
                      background: active ? 'rgba(255,255,255,0.22)' : '#f1f5f9',
                      color: active ? '#ffffff' : '#475569',
                      padding: '0 6px',
                      borderRadius: 999,
                      fontSize: 10.6,
                      fontWeight: 800
                    }}
                  >
                    {toKhmerDigits(cnt)}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right Controls: Export PNG / PDF / Telegram / Print + PC Link & Save */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {showLinkManager && !hideInlineLinkButton && !isMobile && (
              <button
                type="button"
                onClick={() => setLinkPanelOpen((v) => !v)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '7px 11px',
                  borderRadius: 9,
                  border: `1.5px solid ${linkPanelOpen ? '#0f766e' : '#0d9488'}`,
                  background: linkPanelOpen ? '#0f766e' : '#f0fdfa',
                  color: linkPanelOpen ? '#ffffff' : '#0f766e',
                  fontSize: 12.2,
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                <Link2 size={14} />
                <span>Link ប្លង់អង្គុយ Online</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={Boolean(exportBusy)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: isMobile ? '7px 10px' : '7px 11px',
                borderRadius: 9,
                border: 'none',
                background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                color: '#ffffff',
                fontSize: 12.2,
                fontWeight: 700,
                cursor: exportBusy ? 'wait' : 'pointer'
              }}
            >
              <ImageIcon size={14} />
              <span>{exportBusy === 'png' ? 'កំពុងថត...' : 'PNG'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={Boolean(exportBusy)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: isMobile ? '7px 10px' : '7px 11px',
                borderRadius: 9,
                border: 'none',
                background: 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)',
                color: '#ffffff',
                fontSize: 12.2,
                fontWeight: 700,
                cursor: exportBusy ? 'wait' : 'pointer'
              }}
            >
              <FileText size={14} />
              <span>{exportBusy === 'pdf' ? 'កំពុងផលិត...' : 'PDF (A4)'}</span>
            </button>

            {showTelegramExport && (
              <TelegramSendMenu
                compact={isMobile}
                onExportPdf={handleDownloadPdf}
                reportTitle={`ប្លង់អង្គុយ ${activeClassMeta.label}`}
                buttonStyle={{
                  padding: isMobile ? '7px 10px' : '7px 11px',
                  borderRadius: 9,
                  fontSize: 12.2
                }}
              />
            )}

            <button
              type="button"
              onClick={handlePrintA4}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: isMobile ? '7px 10px' : '7px 11px',
                borderRadius: 9,
                border: 'none',
                background: '#0f172a',
                color: '#ffffff',
                fontSize: 12.2,
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <Printer size={14} />
              <span>Print</span>
            </button>

            {canActuallyEdit && (
              <button
                type="button"
                onClick={() => persistPlanToCloud(latestPlanRef.current || planState, { silent: false })}
                disabled={saveStatus === 'saving'}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '7px 11px',
                  borderRadius: 9,
                  border: 'none',
                  background: saveStatus === 'saved' ? '#15803d' : '#d97706',
                  color: '#ffffff',
                  fontSize: 12.2,
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                <Save size={14} />
                <span>
                  {saveStatus === 'saving'
                    ? 'កំពុងរក្សា...'
                    : saveStatus === 'saved'
                      ? 'រក្សាទុករួច'
                      : 'រក្សាទុក'}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Row 2: Search Student + Mobile Read-Only Notice OR PC Undo/Redo/Zoom */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8
          }}
        >
          <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: isMobile ? '100%' : 340 }}>
            <Search
              size={14}
              style={{
                position: 'absolute',
                left: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#94a3b8'
              }}
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ស្វែងរកឈ្មោះសិស្សលើប្លង់អង្គុយ..."
              style={{
                width: '100%',
                padding: '7px 28px 7px 31px',
                borderRadius: 9,
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                fontSize: 12.5,
                fontFamily: 'inherit',
                boxSizing: 'border-box'
              }}
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                style={{
                  position: 'absolute',
                  right: 7,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'transparent',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  padding: 2
                }}
              >
                <X size={13} />
              </button>
            )}
          </div>

          {searchMatchInfo.summary && (
            <div
              style={{
                fontSize: 12,
                fontWeight: 700,
                color: searchMatchInfo.count > 0 ? '#b91c1c' : '#64748b',
                background: searchMatchInfo.count > 0 ? '#fef2f2' : '#f1f5f9',
                border: `1px solid ${searchMatchInfo.count > 0 ? '#fecaca' : '#e2e8f0'}`,
                padding: '4px 10px',
                borderRadius: 999
              }}
            >
              {searchMatchInfo.summary}
            </div>
          )}

          {isMobile ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: 6, flexWrap: 'wrap' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  fontSize: 11.2,
                  fontWeight: 700,
                  color: '#475569',
                  background: '#eef2ff',
                  border: '1px solid #c7d2fe',
                  padding: '4px 9px',
                  borderRadius: 8
                }}
              >
                <Monitor size={13} color="#4338ca" />
                <span>លើទូរសព្ទ៖ មើល ទាញយក និង Print • កែប្លង់នៅលើ PC</span>
              </span>
              <button
                type="button"
                onClick={() =>
                  setLocalPhotoOverride((prev) =>
                    prev === null ? !(activeRoom.showPhotos !== false) : !prev
                  )
                }
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 11.4,
                  fontWeight: 700,
                  color: '#334155',
                  background: '#ffffff',
                  border: '1px solid #cbd5e1',
                  padding: '4px 9px',
                  borderRadius: 8,
                  cursor: 'pointer'
                }}
              >
                {effectiveRoomForRender.showPhotos !== false ? <Eye size={13} /> : <EyeOff size={13} />}
                <span>{effectiveRoomForRender.showPhotos !== false ? 'លាក់រូប' : 'បង្ហាញរូប'}</span>
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              {canActuallyEdit && (
                <>
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={undoStack.length === 0}
                    title="ត្រឡប់ក្រោយ (Ctrl+Z)"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      padding: '5px 9px',
                      borderRadius: 8,
                      border: '1px solid #cbd5e1',
                      background: '#ffffff',
                      color: undoStack.length ? '#334155' : '#94a3b8',
                      fontSize: 11.8,
                      fontWeight: 700,
                      cursor: undoStack.length ? 'pointer' : 'not-allowed'
                    }}
                  >
                    <Undo2 size={13} />
                    <span>ត្រឡប់</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRedo}
                    disabled={redoStack.length === 0}
                    title="ធ្វើវិញ (Ctrl+Y)"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      padding: '5px 9px',
                      borderRadius: 8,
                      border: '1px solid #cbd5e1',
                      background: '#ffffff',
                      color: redoStack.length ? '#334155' : '#94a3b8',
                      fontSize: 11.8,
                      fontWeight: 700,
                      cursor: redoStack.length ? 'pointer' : 'not-allowed'
                    }}
                  >
                    <Redo2 size={13} />
                  </button>
                </>
              )}

              {/* PC Canvas Zoom Controls */}
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  background: '#ffffff',
                  border: '1px solid #cbd5e1',
                  borderRadius: 8,
                  overflow: 'hidden'
                }}
              >
                <button
                  type="button"
                  title="បង្រួម"
                  onClick={() =>
                    setManualZoom({
                      value: clamp(Number((activeScale - 0.1).toFixed(2)), 0.45, 1.35),
                      forEdit: canActuallyEdit
                    })
                  }
                  style={{ padding: '5px 7px', border: 'none', background: 'transparent', cursor: 'pointer', color: '#334155' }}
                >
                  <ZoomOut size={13} />
                </button>
                <button
                  type="button"
                  title="សមនឹងអេក្រង់"
                  onClick={() => setManualZoom('fit')}
                  style={{
                    padding: '4px 8px',
                    border: 'none',
                    borderLeft: '1px solid #e2e8f0',
                    borderRight: '1px solid #e2e8f0',
                    background: isFitZoom ? '#eff6ff' : 'transparent',
                    color: isFitZoom ? '#1d4ed8' : '#334155',
                    fontSize: 11.5,
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  {isFitZoom ? `សម (${Math.round(activeScale * 100)}%)` : `${Math.round(activeScale * 100)}%`}
                </button>
                <button
                  type="button"
                  title="ពង្រីក"
                  onClick={() =>
                    setManualZoom({
                      value: clamp(Number((activeScale + 0.1).toFixed(2)), 0.45, 1.35),
                      forEdit: canActuallyEdit
                    })
                  }
                  style={{ padding: '5px 7px', border: 'none', background: 'transparent', cursor: 'pointer', color: '#334155' }}
                >
                  <ZoomIn size={13} />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Admin Standalone Public Link Configuration Drawer (PC Only) */}
        {showLinkManager && !isMobile && linkPanelOpen && (
          <div
            style={{
              marginTop: 4,
              background: '#ffffff',
              border: '1.5px solid #99f6e4',
              borderRadius: 11,
              padding: '12px 14px',
              display: 'flex',
              flexDirection: 'column',
              gap: 10
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <Link2 size={16} color="#0f766e" />
                <strong style={{ fontSize: 13.2, color: '#0f172a' }}>
                  Link ប្លង់អង្គុយដាច់ដោយឡែក (ដូច Link ចុះឈ្មោះ Online)
                </strong>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 700, cursor: 'pointer', color: '#334155' }}>
                  <input
                    type="checkbox"
                    checked={linkScopeClassOnly}
                    onChange={(e) => setLinkScopeClassOnly(e.target.checked)}
                  />
                  <span>បើកចំ {activeClassMeta.label} ភ្លាម</span>
                </label>
              </div>
            </div>

            {/* URL Bar + Copy / Open / Telegram */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <input
                type="text"
                readOnly
                value={publicSeatingUrl}
                onFocus={(e) => e.target.select()}
                style={{
                  flex: '1 1 280px',
                  padding: '7px 10px',
                  borderRadius: 8,
                  border: '1px solid #cbd5e1',
                  background: '#f8fafc',
                  fontSize: 12.2,
                  fontFamily: 'monospace',
                  color: '#0f766e',
                  fontWeight: 700
                }}
              />
              <button
                type="button"
                onClick={handleCopyPublicLink}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '7px 11px',
                  borderRadius: 8,
                  border: 'none',
                  background: copiedLink ? '#15803d' : '#0f766e',
                  color: '#ffffff',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                {copiedLink ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedLink ? 'បានចម្លង' : 'Copy Link'}</span>
              </button>
              <a
                href={publicSeatingUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '7px 11px',
                  borderRadius: 8,
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#1e293b',
                  fontSize: 12,
                  fontWeight: 700,
                  textDecoration: 'none'
                }}
              >
                <ExternalLink size={14} />
                <span>បើក Link</span>
              </a>
              <button
                type="button"
                onClick={handleSendLinkTelegram}
                disabled={sendingLinkTg}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '7px 11px',
                  borderRadius: 8,
                  border: 'none',
                  background: '#0284c7',
                  color: '#ffffff',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: sendingLinkTg ? 'wait' : 'pointer'
                }}
              >
                <Send size={13} />
                <span>{sendingLinkTg ? 'កំពុងផ្ញើ...' : 'ផ្ញើ Telegram'}</span>
              </button>
            </div>

            {/* Permission & PIN Controls */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 10,
                paddingTop: 8,
                borderTop: '1px dashed #e2e8f0'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setLinkCfg((c) => ({ ...c, isOpen: !c.isOpen }))}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '6px 10px',
                    borderRadius: 8,
                    border: `1.5px solid ${linkCfg.isOpen ? '#16a34a' : '#dc2626'}`,
                    background: linkCfg.isOpen ? '#dcfce7' : '#fee2e2',
                    color: linkCfg.isOpen ? '#15803d' : '#b91c1c',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  {linkCfg.isOpen ? <Unlock size={13} /> : <Lock size={13} />}
                  <span>{linkCfg.isOpen ? 'Link កំពុងបើក' : 'Link ត្រូវបានបិទ'}</span>
                </button>

                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 12.2,
                    fontWeight: 700,
                    color: '#1e293b',
                    cursor: 'pointer',
                    background: linkCfg.allowPublicEdit ? '#fef3c7' : '#f1f5f9',
                    padding: '6px 10px',
                    borderRadius: 8,
                    border: `1px solid ${linkCfg.allowPublicEdit ? '#f59e0b' : '#cbd5e1'}`
                  }}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(linkCfg.allowPublicEdit)}
                    onChange={(e) => setLinkCfg((c) => ({ ...c, allowPublicEdit: e.target.checked }))}
                  />
                  <span>អនុញ្ញាតឱ្យគ្រូកែតាម Link (តែ PC • Mobile មើល/Download/Print)</span>
                </label>

                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: '#475569' }}>កូដ PIN៖</span>
                  <input
                    type="text"
                    value={linkCfg.pinCode}
                    onChange={(e) => setLinkCfg((c) => ({ ...c, pinCode: e.target.value.trim() }))}
                    placeholder="ទំនេរ = គ្មាន PIN"
                    style={{
                      width: 118,
                      padding: '5px 8px',
                      borderRadius: 7,
                      border: '1px solid #cbd5e1',
                      fontSize: 12
                    }}
                  />
                  {linkCfg.pinCode && (
                    <select
                      value={linkCfg.pinScope}
                      onChange={(e) => setLinkCfg((c) => ({ ...c, pinScope: e.target.value }))}
                      style={{
                        padding: '5px 7px',
                        borderRadius: 7,
                        border: '1px solid #cbd5e1',
                        fontSize: 11.8,
                        background: '#ffffff'
                      }}
                    >
                      <option value="edit">PIN ពេលកែ (PC)</option>
                      <option value="all">PIN មុនចូលមើល</option>
                    </select>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={handleSaveLinkSettings}
                disabled={linkCfgSaving}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '7px 14px',
                  borderRadius: 8,
                  border: 'none',
                  background: '#0f766e',
                  color: '#ffffff',
                  fontSize: 12.2,
                  fontWeight: 700,
                  cursor: linkCfgSaving ? 'wait' : 'pointer'
                }}
              >
                <Save size={13} />
                <span>{linkCfgSaving ? 'កំពុងរក្សា...' : 'រក្សាទុកការកំណត់ Link'}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ================================================================= */}
      {/* MOBILE VIEW: Clean View-Only A4 Landscape Scaler (Pinch-to-Zoom!) */}
      {/* ================================================================= */}
      {isMobile ? (
        <div
          style={{
            background: '#e2e8f0',
            borderRadius: 12,
            padding: '8px 4px 12px',
            border: '1px solid #cbd5e1'
          }}
        >
          <A4SheetScaler orientation={roomOrientation}>{renderA4SeatingSheet()}</A4SheetScaler>
        </div>
      ) : !canActuallyEdit ? (
        /* ================================================================= */
        /* PC VIEW-ONLY MODE (Safe centering — never clips left/right edges) */
        /* ================================================================= */
        <div
          ref={stageContainerRef}
          style={{
            background: '#e2e8f0',
            borderRadius: 12,
            padding: '12px 12px',
            border: '1px solid #cbd5e1',
            overflow: 'auto',
            boxSizing: 'border-box'
          }}
        >
          <div
            style={{
              width: Math.round(sheetW * activeScale),
              height: Math.round(sheetH * activeScale),
              margin: '0 auto',
              position: 'relative',
              flexShrink: 0
            }}
          >
            <div
              style={{
                width: sheetW,
                height: sheetH,
                transform: `scale(${activeScale})`,
                transformOrigin: 'top left'
              }}
            >
              {renderA4SeatingSheet()}
            </div>
          </div>
        </div>
      ) : (
        /* ================================================================= */
        /* PC FULL EDGE-TO-EDGE STUDIO (Tools Docked to Left & Right Edges!) */
        /* ================================================================= */
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `${leftDockCollapsed ? '36px' : '212px'} minmax(0, 1fr) ${rightDockCollapsed ? '36px' : '230px'}`,
            gap: 8,
            alignItems: 'stretch',
            height: linkPanelOpen ? 'calc(100vh - 280px)' : 'calc(100vh - 166px)',
            minHeight: 540
          }}
        >
          {/* LEFT EDGE DOCK: Collapsible Object Palette + Unassigned Students */}
          {leftDockCollapsed ? (
            <div
              style={{
                background: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: 10,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                paddingTop: 8,
                gap: 10
              }}
            >
              <button
                type="button"
                title="បើកផ្ទាំងបន្ថែមវត្ថុ"
                onClick={() => {
                  setLeftDockCollapsed(false);
                  setManualZoom('fit');
                }}
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 7,
                  border: '1px solid #cbd5e1',
                  background: '#f8fafc',
                  color: '#0f172a',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <ChevronRight size={15} />
              </button>
              <span
                style={{
                  writingMode: 'vertical-rl',
                  fontSize: 11.2,
                  fontWeight: 800,
                  color: '#475569',
                  letterSpacing: 0.4
                }}
              >
                បន្ថែមវត្ថុ
              </span>
            </div>
          ) : (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              height: '100%',
              overflowY: 'auto',
              paddingRight: 2
            }}
          >
            {/* Quick Auto-Arrange Box */}
            <div
              style={{
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: 10,
                padding: 9,
                display: 'flex',
                flexDirection: 'column',
                gap: 6
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Sparkles size={13.5} color="#b45309" />
                  <span>រៀបប្លង់រហ័ស</span>
                </div>
                <button
                  type="button"
                  title="បត់លាក់ផ្ទាំងឆ្វេង"
                  onClick={() => {
                    setLeftDockCollapsed(true);
                    setManualZoom('fit');
                  }}
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 6,
                    border: '1px solid #e2e8f0',
                    background: '#f8fafc',
                    color: '#64748b',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <ChevronLeft size={13} />
                </button>
              </div>
              <button
                type="button"
                onClick={handleToggleSelectAllDesks}
                title="ជ្រើសតុសិស្សទាំងអស់ជាក្រុម ដើម្បីរំកិល ពង្រីក ឬចុច Fit ពេញបន្ទប់ (Ctrl+A)"
                style={{
                  width: '100%',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  padding: '7.5px 8px',
                  borderRadius: 8,
                  border: `1.5px solid ${isAllDesksSelected ? '#1d4ed8' : '#0284c7'}`,
                  background: isAllDesksSelected
                    ? 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)'
                    : 'linear-gradient(135deg, #e0f2fe 0%, #bae6fd 100%)',
                  color: isAllDesksSelected ? '#ffffff' : '#0369a1',
                  fontSize: 11.4,
                  fontWeight: 800,
                  cursor: 'pointer',
                  boxShadow: isAllDesksSelected ? '0 2px 8px rgba(37,99,235,0.32)' : 'none'
                }}
              >
                <CheckSquare size={13.5} />
                <span>
                  {isAllDesksSelected
                    ? `កំពុងជ្រើសតុទាំងអស់ (${toKhmerDigits(deskGroupInfo.count)})`
                    : 'ជ្រើសតុទាំងអស់ (Fit បន្ទប់)'}
                </span>
              </button>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
                <button
                  type="button"
                  onClick={() => setShowAutoGridModal(true)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 4,
                    padding: '6px 6px',
                    borderRadius: 8,
                    border: '1px solid #fcd34d',
                    background: '#fffbeb',
                    color: '#92400e',
                    fontSize: 11.2,
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  <Grid size={13} />
                  <span>រៀបជួរតុ</span>
                </button>
                <button
                  type="button"
                  onClick={handleAutoFillStudents}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 4,
                    padding: '6px 6px',
                    borderRadius: 8,
                    border: '1px solid #86efac',
                    background: '#f0fdf4',
                    color: '#15803d',
                    fontSize: 11.2,
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  <Users size={13} />
                  <span>ដាក់សិស្ស</span>
                </button>
                <button
                  type="button"
                  onClick={handleShuffleSeats}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 4,
                    padding: '6px 6px',
                    borderRadius: 8,
                    border: '1px solid #c7d2fe',
                    background: '#eef2ff',
                    color: '#4338ca',
                    fontSize: 11.2,
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  <Shuffle size={13} />
                  <span>ប្ដូរចៃដន្យ</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearAllStudentNames}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 4,
                    padding: '6px 6px',
                    borderRadius: 8,
                    border: '1px solid #fecaca',
                    background: '#fef2f2',
                    color: '#b91c1c',
                    fontSize: 11.2,
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  <Eraser size={13} />
                  <span>សម្អាតឈ្មោះ</span>
                </button>
              </div>
            </div>

            {/* Unassigned Students Drag-and-Drop List (Elevated right under Quick Tools — Drop here to unassign!) */}
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDropStudentToUnassign}
              style={{
                background: '#ffffff',
                border: `1.5px solid ${seatingStats.unassigned.length > 0 ? '#f59e0b' : '#e2e8f0'}`,
                borderRadius: 11,
                padding: 9,
                display: 'flex',
                flexDirection: 'column',
                gap: 6
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 11.8, fontWeight: 800, color: '#0f172a', lineHeight: 1.65 }}>
                  សិស្សមិនទាន់មានកៅអី
                </span>
                <span
                  style={{
                    fontSize: 10.8,
                    fontWeight: 800,
                    background: seatingStats.unassigned.length > 0 ? '#fef3c7' : '#dcfce7',
                    color: seatingStats.unassigned.length > 0 ? '#b45309' : '#15803d',
                    padding: '1px 7px',
                    borderRadius: 999
                  }}
                >
                  {toKhmerDigits(seatingStats.unassigned.length)}
                </span>
              </div>
              {seatingStats.unassigned.length === 0 ? (
                <div style={{ fontSize: 10.8, color: '#15803d', fontWeight: 600, padding: '2px 2px', lineHeight: 1.6 }}>
                  ✅ សិស្សទាំងអស់មានកៅអីរួចរាល់! (អូសសិស្សពីតុមកទម្លាក់ទីនេះដើម្បីដកចេញ)
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 230, overflowY: 'auto' }}>
                  <div style={{ fontSize: 10.4, color: '#64748b', lineHeight: 1.5 }}>
                    អូស (Drag) ឈ្មោះសិស្សទៅទម្លាក់លើកៅអីណាក៏បាន៖
                  </div>
                  {seatingStats.unassigned.map((stu) => (
                    <div
                      key={stu.id}
                      draggable
                      onDragStart={(e) =>
                        handleSeatDragStart(e, {
                          source: 'unassigned',
                          studentId: stu.id,
                          studentCode: stu.studentId || '',
                          studentName: stu.name,
                          photoUrl: stu.photoUrl || ''
                        })
                      }
                      onClick={() => {
                        if (seatPicker) {
                          assignOrSwapStudentToSeat(seatPicker.deskId, seatPicker.seatIdx, stu, {
                            swapIfAlreadySeated: true
                          });
                        }
                      }}
                      title="អូសទៅដាក់លើកៅអីណាក៏បាន (ឬចុចដើម្បីដាក់ចូលកៅអីដែលកំពុងជ្រើស)"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '4.5px 7px',
                        borderRadius: 7,
                        border: '1px solid #fcd34d',
                        background: '#fffbeb',
                        cursor: 'grab',
                        fontSize: 11.6,
                        fontWeight: 700,
                        color: '#1e293b'
                      }}
                    >
                      {isValidPhotoSrc(stu.photoUrl) ? (
                        <img
                          src={stu.photoUrl}
                          alt=""
                          style={{ width: 22, height: 26, borderRadius: 4, objectFit: 'cover', objectPosition: 'top center', flexShrink: 0 }}
                        />
                      ) : (
                        <span
                          style={{
                            width: 22,
                            height: 22,
                            borderRadius: '50%',
                            background: '#fde68a',
                            color: '#92400e',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: 10,
                            fontWeight: 800,
                            flexShrink: 0
                          }}
                        >
                          {getStudentInitial(stu.name)}
                        </span>
                      )}
                      <div style={{ minWidth: 0 }}>
                        <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', lineHeight: 1.65 }}>
                          {stu.name}
                        </div>
                        {stu.studentId && (
                          <div style={{ fontSize: 9.6, color: '#64748b', fontWeight: 700, lineHeight: 1.2 }}>
                            ID: {stu.studentId}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Object Palette */}
            <div
              style={{
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: 11,
                padding: 10,
                display: 'flex',
                flexDirection: 'column',
                gap: 7
              }}
            >
              <div style={{ fontSize: 12.2, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 5, lineHeight: 1.65 }}>
                <Plus size={14} color="#0f766e" />
                <span>បន្ថែមវត្ថុក្នុងថ្នាក់ (ចុចដើម្បីដាក់)</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
                {availablePaletteItems.map((tpl, idx) => (
                  <button
                    key={`${tpl.type}-${tpl.seatCount || tpl.variant || idx}`}
                    type="button"
                    onClick={() => handleAddPaletteItem(tpl)}
                    title={`បន្ថែម ${tpl.label}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '5px 7px',
                      borderRadius: 8,
                      border: '1px solid #e2e8f0',
                      background: '#f8fafc',
                      color: '#1e293b',
                      fontSize: 11.2,
                      fontWeight: 700,
                      fontFamily: 'inherit',
                      cursor: 'pointer',
                      textAlign: 'left'
                    }}
                  >
                    <PaletteMiniIcon item={tpl} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', lineHeight: 1.68, padding: '1px 0' }}>
                      {tpl.shortLabel}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
          )}

          {/* CENTER STAGE: Full-Visible A4 Landscape Paper (Safe margin:auto centering + Mouse Marquee Multi-Select!) */}
          <div
            ref={stageContainerRef}
            onPointerDown={startMarqueeSelection}
            style={{
              background: '#dbe3ec',
              borderRadius: 10,
              padding: '10px 12px',
              border: '1px solid #cbd5e1',
              overflow: 'auto',
              height: '100%',
              boxSizing: 'border-box',
              cursor: marqueeBox ? 'crosshair' : 'default'
            }}
          >
            <div
              style={{
                width: Math.round(sheetW * activeScale),
                height: Math.round(sheetH * activeScale),
                margin: '0 auto',
                position: 'relative'
              }}
            >
              <div
                style={{
                  width: sheetW,
                  height: sheetH,
                  transform: `scale(${activeScale})`,
                  transformOrigin: 'top left'
                }}
              >
                {renderA4SeatingSheet()}
              </div>
            </div>
          </div>

          {/* RIGHT EDGE DOCK: Collapsible Inspector (Selected Object OR Classroom Size & Theme Settings) */}
          {rightDockCollapsed ? (
            <div
              style={{
                background: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: 10,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                paddingTop: 8,
                gap: 10
              }}
            >
              <button
                type="button"
                title="បើកផ្ទាំងកំណត់ថ្នាក់"
                onClick={() => {
                  setRightDockCollapsed(false);
                  setManualZoom('fit');
                }}
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 7,
                  border: '1px solid #cbd5e1',
                  background: '#f8fafc',
                  color: '#0f172a',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <ChevronLeft size={15} />
              </button>
              <span
                style={{
                  writingMode: 'vertical-rl',
                  fontSize: 11.2,
                  fontWeight: 800,
                  color: '#475569',
                  letterSpacing: 0.4
                }}
              >
                កំណត់ថ្នាក់
              </span>
            </div>
          ) : (
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: 10,
              padding: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 9,
              height: '100%',
              overflowY: 'auto',
              boxSizing: 'border-box'
            }}
          >
            {seatPicker && activeSeatTargetInfo ? (
              /* INLINE NON-BLOCKING STUDENT LIST PANEL (Zero Pop-up! Drag & Drop to ANY seat OR 1-Click Assign!) */
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDropStudentToUnassign}
                style={{ display: 'flex', flexDirection: 'column', gap: 8, height: '100%', minHeight: 0 }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #e2e8f0', paddingBottom: 7, gap: 4 }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 12, fontWeight: 800, color: '#0f172a', lineHeight: 1.65 }}>
                      ដាក់សិស្ស • {activeSeatTargetInfo.desk.label}
                    </div>
                    <div style={{ fontSize: 10.6, color: '#64748b', lineHeight: 1.55 }}>
                      កៅអីទី {toKhmerDigits(seatPicker.seatIdx + 1)}៖{' '}
                      <strong style={{ color: '#b45309' }}>
                        {activeSeatTargetInfo.seat.studentName || 'ទំនេរ'}
                      </strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    title="ត្រឡប់ទៅកែតុ"
                    onClick={() => setSeatPicker(null)}
                    style={{
                      background: '#f1f5f9',
                      border: 'none',
                      borderRadius: 6,
                      padding: '4px 7px',
                      fontSize: 10.8,
                      fontWeight: 700,
                      color: '#475569',
                      cursor: 'pointer',
                      flexShrink: 0
                    }}
                  >
                    បិទ ×
                  </button>
                </div>

                {/* Default Filter: Unassigned Students Only | Toggle All Students */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                  <button
                    type="button"
                    onClick={() => setSeatPickerFilter('unassigned')}
                    style={{
                      padding: '5px 5px',
                      borderRadius: 7,
                      border: `1.5px solid ${seatPickerFilter === 'unassigned' ? '#b45309' : '#cbd5e1'}`,
                      background: seatPickerFilter === 'unassigned' ? '#fef3c7' : '#ffffff',
                      color: seatPickerFilter === 'unassigned' ? '#92400e' : '#475569',
                      fontSize: 10.6,
                      fontWeight: 800,
                      cursor: 'pointer',
                      lineHeight: 1.5
                    }}
                  >
                    មិនទាន់មានតុ ({toKhmerDigits(seatingStats.unassigned.length)})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSeatPickerFilter('all')}
                    style={{
                      padding: '5px 5px',
                      borderRadius: 7,
                      border: `1.5px solid ${seatPickerFilter === 'all' ? '#2563eb' : '#cbd5e1'}`,
                      background: seatPickerFilter === 'all' ? '#eff6ff' : '#ffffff',
                      color: seatPickerFilter === 'all' ? '#1d4ed8' : '#475569',
                      fontSize: 10.6,
                      fontWeight: 800,
                      cursor: 'pointer',
                      lineHeight: 1.5
                    }}
                  >
                    ទាំងអស់ ({toKhmerDigits(classStudents.length)})
                  </button>
                </div>

                <input
                  type="text"
                  value={seatPickerQuery}
                  onChange={(e) => setSeatPickerQuery(e.target.value)}
                  placeholder="ស្វែងរកឈ្មោះសិស្ស..."
                  style={{
                    width: '100%',
                    padding: '6px 8px',
                    borderRadius: 7,
                    border: '1px solid #cbd5e1',
                    fontSize: 11.8,
                    boxSizing: 'border-box'
                  }}
                />

                {activeSeatTargetInfo.seat.studentName && (
                  <button
                    type="button"
                    onClick={() => {
                      assignOrSwapStudentToSeat(seatPicker.deskId, seatPicker.seatIdx, null);
                    }}
                    style={{
                      padding: '5px 8px',
                      borderRadius: 7,
                      border: '1px solid #fecaca',
                      background: '#fef2f2',
                      color: '#b91c1c',
                      fontSize: 11.2,
                      fontWeight: 700,
                      cursor: 'pointer',
                      lineHeight: 1.6
                    }}
                  >
                    × ដក «{activeSeatTargetInfo.seat.studentName}» ចេញពីកៅអីនេះ
                  </button>
                )}

                <div style={{ fontSize: 10.2, color: '#64748b', lineHeight: 1.5 }}>
                  អូស (Drag) ដាក់លើកៅអីណាក៏បាន ឬចុច ១ ដងដាក់ចូលកៅអីនេះ៖
                </div>

                {/* Scrollable Draggable Student List */}
                <div style={{ flex: '1 1 auto', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4.5, minHeight: 120 }}>
                  {seatPickerStudents.length === 0 ? (
                    <div
                      style={{
                        padding: '14px 8px',
                        borderRadius: 8,
                        background: '#f0fdf4',
                        border: '1px dashed #86efac',
                        color: '#15803d',
                        fontSize: 11.2,
                        fontWeight: 700,
                        textAlign: 'center',
                        lineHeight: 1.65
                      }}
                    >
                      {seatPickerFilter === 'unassigned' && !seatPickerQuery.trim()
                        ? '✅ សិស្សទាំងអស់ក្នុងថ្នាក់នេះមានតុអង្គុយអស់ហើយ!'
                        : 'មិនឃើញឈ្មោះសិស្សដែលស្វែងរកទេ'}
                    </div>
                  ) : (
                    seatPickerStudents.map((stu) => (
                      <div
                        key={stu.id}
                        draggable
                        onDragStart={(e) =>
                          handleSeatDragStart(e, {
                            source: stu.seatedAt ? 'sidebar-seated' : 'unassigned',
                            studentId: stu.id,
                            studentCode: stu.studentId || '',
                            studentName: stu.name,
                            photoUrl: stu.photoUrl || ''
                          })
                        }
                        onClick={() => {
                          assignOrSwapStudentToSeat(seatPicker.deskId, seatPicker.seatIdx, stu, {
                            swapIfAlreadySeated: true
                          });
                        }}
                        title="អូសទៅដាក់លើកៅអីណាក៏បាន ឬចុចដាក់ចូលកៅអីដែលបានជ្រើស"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 6,
                          padding: '5px 7px',
                          borderRadius: 8,
                          border: `1px solid ${stu.seatedAt ? '#e2e8f0' : '#fcd34d'}`,
                          background: stu.seatedAt ? '#ffffff' : '#fffbeb',
                          cursor: 'grab',
                          textAlign: 'left'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                          {isValidPhotoSrc(stu.photoUrl) ? (
                            <img
                              src={stu.photoUrl}
                              alt=""
                              style={{ width: 22, height: 27, borderRadius: 4, objectFit: 'cover', objectPosition: 'top center', flexShrink: 0 }}
                            />
                          ) : (
                            <span
                              style={{
                                width: 22,
                                height: 22,
                                borderRadius: '50%',
                                background: '#fef3c7',
                                color: '#92400e',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: 10,
                                fontWeight: 800,
                                flexShrink: 0
                              }}
                            >
                              {getStudentInitial(stu.name)}
                            </span>
                          )}
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 11.6, fontWeight: 700, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', lineHeight: 1.65 }}>
                              {stu.name}
                            </div>
                            {stu.studentId && (
                              <div style={{ fontSize: 9.6, color: '#64748b', fontWeight: 700, lineHeight: 1.2 }}>
                                ID: {stu.studentId}
                              </div>
                            )}
                          </div>
                        </div>
                        {stu.seatedAt ? (
                          <span
                            style={{
                              fontSize: 9.6,
                              fontWeight: 700,
                              padding: '1px 5px',
                              borderRadius: 999,
                              background: '#f1f5f9',
                              color: '#475569',
                              whiteSpace: 'nowrap',
                              flexShrink: 0,
                              lineHeight: 1.5
                            }}
                          >
                            {stu.seatedAt}
                          </span>
                        ) : null}
                      </div>
                    ))
                  )}
                </div>

                {/* Quick Custom Name Entry */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const nm = customGuestName.trim();
                    if (!nm) return;
                    assignOrSwapStudentToSeat(
                      seatPicker.deskId,
                      seatPicker.seatIdx,
                      { id: null, name: nm, photoUrl: '' },
                      { swapIfAlreadySeated: false }
                    );
                    setCustomGuestName('');
                  }}
                  style={{
                    paddingTop: 7,
                    borderTop: '1px solid #e2e8f0',
                    display: 'flex',
                    gap: 4
                  }}
                >
                  <input
                    type="text"
                    value={customGuestName}
                    onChange={(e) => setCustomGuestName(e.target.value)}
                    placeholder="វាយឈ្មោះផ្ទាល់..."
                    style={{
                      flex: 1,
                      minWidth: 0,
                      padding: '5px 7px',
                      borderRadius: 7,
                      border: '1px solid #cbd5e1',
                      fontSize: 11.4
                    }}
                  />
                  <button
                    type="submit"
                    style={{
                      padding: '5px 9px',
                      borderRadius: 7,
                      border: 'none',
                      background: '#0f766e',
                      color: '#ffffff',
                      fontSize: 11.2,
                      fontWeight: 700,
                      cursor: 'pointer',
                      flexShrink: 0
                    }}
                  >
                    ដាក់
                  </button>
                </form>
              </div>
            ) : selectedItem ? (
              <>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #e2e8f0', paddingBottom: 7, gap: 4 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12.2, fontWeight: 800, color: '#0f172a' }}>
                    <SlidersHorizontal size={13.5} color="#2563eb" />
                    <span>កែសម្រួលវត្ថុ</span>
                  </div>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <button
                      type="button"
                      onClick={() => setSelectedIds([])}
                      style={{
                        background: '#f1f5f9',
                        border: 'none',
                        borderRadius: 6,
                        padding: '3px 7px',
                        fontSize: 10.8,
                        fontWeight: 700,
                        color: '#475569',
                        cursor: 'pointer'
                      }}
                    >
                      កំណត់ថ្នាក់
                    </button>
                    <button
                      type="button"
                      title="បត់លាក់ផ្ទាំងស្ដាំ"
                      onClick={() => {
                        setRightDockCollapsed(true);
                        setManualZoom('fit');
                      }}
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 6,
                        border: '1px solid #e2e8f0',
                        background: '#f8fafc',
                        color: '#64748b',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      <ChevronRight size={13} />
                    </button>
                  </div>
                </div>

                {/* Label */}
                <div>
                  <label style={{ display: 'block', fontSize: 11.4, fontWeight: 700, color: '#475569', marginBottom: 4 }}>
                    ឈ្មោះ / ស្លាកវត្ថុ
                  </label>
                  <input
                    type="text"
                    value={selectedItem.label || ''}
                    onChange={(e) => handleUpdateSelectedItem({ label: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '6px 8px',
                      borderRadius: 7,
                      border: '1px solid #cbd5e1',
                      fontSize: 12.2,
                      boxSizing: 'border-box'
                    }}
                  />
                </div>

                {/* Desk-specific Seat Count & Direct Seat Editor */}
                {selectedItem.type === 'desk' && (
                  <>
                    <div>
                      <label style={{ display: 'block', fontSize: 11.4, fontWeight: 700, color: '#475569', marginBottom: 4 }}>
                        ចំនួនអង្គុយក្នុង ១ តុ
                      </label>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 5 }}>
                        {[1, 2, 3].map((sc) => {
                          const active = (selectedItem.seatCount || selectedItem.seats?.length || 2) === sc;
                          return (
                            <button
                              key={sc}
                              type="button"
                              onClick={() => handleUpdateSelectedItem({ seatCount: sc })}
                              style={{
                                padding: '6px 4px',
                                borderRadius: 7,
                                border: `1.5px solid ${active ? '#b45309' : '#cbd5e1'}`,
                                background: active ? '#fef3c7' : '#ffffff',
                                color: active ? '#92400e' : '#334155',
                                fontSize: 11.8,
                                fontWeight: 800,
                                cursor: 'pointer'
                              }}
                            >
                              {toKhmerDigits(sc)} អង្គ
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <label style={{ fontSize: 11.4, fontWeight: 700, color: '#475569' }}>
                        សិស្សអង្គុយលើតុនេះ
                      </label>
                      {(selectedItem.seats || []).map((seat, sIdx) => (
                        <div
                          key={sIdx}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 5,
                            padding: '5px 7px',
                            borderRadius: 7,
                            border: '1px solid #e2e8f0',
                            background: '#f8fafc',
                            fontSize: 11.6
                          }}
                        >
                          <span style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', lineHeight: 1.7, padding: '1px 0' }}>
                            {toKhmerDigits(sIdx + 1)}. {seat.studentName || 'ទំនេរ'}
                          </span>
                          <div style={{ display: 'inline-flex', gap: 3, flexShrink: 0 }}>
                            <button
                              type="button"
                              onClick={() => {
                                setSeatPicker({ deskId: selectedItem.id, seatIdx: sIdx });
                                setSeatPickerFilter('unassigned');
                                setSeatPickerQuery('');
                              }}
                              style={{
                                padding: '2px 6px',
                                borderRadius: 5,
                                border: '1px solid #cbd5e1',
                                background: '#ffffff',
                                fontSize: 10.6,
                                fontWeight: 700,
                                color: '#1d4ed8',
                                cursor: 'pointer'
                              }}
                            >
                              {seat.studentName ? 'ប្ដូរ' : 'ជ្រើស'}
                            </button>
                            {seat.studentName && (
                              <button
                                type="button"
                                onClick={() => assignOrSwapStudentToSeat(selectedItem.id, sIdx, null)}
                                style={{
                                  padding: '2px 5px',
                                  borderRadius: 5,
                                  border: 'none',
                                  background: '#fee2e2',
                                  color: '#b91c1c',
                                  fontSize: 10.6,
                                  fontWeight: 700,
                                  cursor: 'pointer'
                                }}
                              >
                                ×
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {/* Flower Variant Picker */}
                {selectedItem.type === 'flower' && (
                  <div>
                    <label style={{ display: 'block', fontSize: 11.4, fontWeight: 700, color: '#475569', marginBottom: 4 }}>
                      ម៉ូតផើងផ្កា / ដើមឈើ
                    </label>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
                      {FLOWER_VARIANTS.map((fv) => {
                        const active = (selectedItem.variant || 'lotus') === fv.id;
                        return (
                          <button
                            key={fv.id}
                            type="button"
                            onClick={() => handleUpdateSelectedItem({ variant: fv.id, label: fv.label })}
                            style={{
                              padding: '5px 6px',
                              borderRadius: 7,
                              border: `1.5px solid ${active ? '#15803d' : '#cbd5e1'}`,
                              background: active ? '#dcfce7' : '#ffffff',
                              color: active ? '#15803d' : '#334155',
                              fontSize: 11.2,
                              fontWeight: 700,
                              cursor: 'pointer'
                            }}
                          >
                            {fv.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Door Variant Picker (Wall Swing Door vs Front-Wall Tall Wooden Door) */}
                {selectedItem.type === 'door' && (
                  <div>
                    <label style={{ display: 'block', fontSize: 11.4, fontWeight: 700, color: '#475569', marginBottom: 4 }}>
                      ម៉ូតទ្វារ
                    </label>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
                      {DOOR_VARIANTS.map((dv) => {
                        const active = (selectedItem.variant || 'swing') === dv.id;
                        return (
                          <button
                            key={dv.id}
                            type="button"
                            onClick={() =>
                              handleUpdateSelectedItem({
                                variant: dv.id,
                                ...(dv.id === 'front'
                                  ? { w: 54, h: 76, rotation: 0 }
                                  : { w: 58, h: 54 })
                              })
                            }
                            style={{
                              padding: '5px 6px',
                              borderRadius: 7,
                              border: `1.5px solid ${active ? '#b45309' : '#cbd5e1'}`,
                              background: active ? '#fef3c7' : '#ffffff',
                              color: active ? '#92400e' : '#334155',
                              fontSize: 11,
                              fontWeight: 700,
                              cursor: 'pointer'
                            }}
                          >
                            {dv.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Quick 4-Wall Flush Snap Controls for Window & Door */}
                {(selectedItem.type === 'window' || selectedItem.type === 'door') && (
                  <div>
                    <label style={{ display: 'block', fontSize: 11.4, fontWeight: 700, color: '#475569', marginBottom: 4 }}>
                      ដាក់ជាប់គែមជញ្ជាំង (ឬអូសផ្ទាល់លើគែម)
                    </label>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
                      {[
                        { side: 'left', label: '← ជញ្ជាំងឆ្វេង' },
                        { side: 'right', label: 'ជញ្ជាំងស្ដាំ →' },
                        { side: 'top', label: '↑ ជញ្ជាំងលើ' },
                        { side: 'bottom', label: '↓ ជញ្ជាំងក្រោម' }
                      ].map((wbtn) => (
                        <button
                          key={wbtn.side}
                          type="button"
                          onClick={() => handleSnapSelectedItemToWall(wbtn.side)}
                          style={{
                            padding: '5px 6px',
                            borderRadius: 7,
                            border: '1px solid #bae6fd',
                            background: '#f0f9ff',
                            color: '#0369a1',
                            fontSize: 10.8,
                            fontWeight: 700,
                            cursor: 'pointer'
                          }}
                        >
                          {wbtn.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Color Swatches */}
                <div>
                  <label style={{ display: 'block', fontSize: 11.4, fontWeight: 700, color: '#475569', marginBottom: 5 }}>
                    ពណ៌វត្ថុ
                  </label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {OBJECT_COLOR_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => handleUpdateSelectedItem({ color: hex })}
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: '50%',
                          background: hex,
                          border: selectedItem.color === hex ? '2.5px solid #0f172a' : '1.5px solid #ffffff',
                          boxShadow: '0 0 0 1px #cbd5e1',
                          cursor: 'pointer'
                        }}
                      />
                    ))}
                  </div>
                </div>

                {/* Width & Height */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#475569', marginBottom: 3 }}>
                      ទទឹង (px)
                    </label>
                    <input
                      type="number"
                      min={20}
                      max={roomMetrics.canvasW}
                      value={Math.round(selectedItem.w)}
                      onChange={(e) =>
                        handleUpdateSelectedItem({
                          w: clamp(Number(e.target.value) || 40, 20, roomMetrics.canvasW - selectedItem.x)
                        })
                      }
                      style={{ width: '100%', padding: '5px 7px', borderRadius: 7, border: '1px solid #cbd5e1', fontSize: 12, boxSizing: 'border-box' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#475569', marginBottom: 3 }}>
                      កម្ពស់ (px)
                    </label>
                    <input
                      type="number"
                      min={18}
                      max={roomMetrics.canvasH}
                      value={Math.round(selectedItem.h)}
                      onChange={(e) =>
                        handleUpdateSelectedItem({
                          h: clamp(Number(e.target.value) || 40, 18, roomMetrics.canvasH - selectedItem.y)
                        })
                      }
                      style={{ width: '100%', padding: '5px 7px', borderRadius: 7, border: '1px solid #cbd5e1', fontSize: 12, boxSizing: 'border-box' }}
                    />
                  </div>
                </div>

                {/* Rotation & Layer Order */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <button
                    type="button"
                    onClick={() => handleRotateItem(selectedItem.id)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 4,
                      padding: '6px',
                      borderRadius: 7,
                      border: '1px solid #cbd5e1',
                      background: '#f8fafc',
                      fontSize: 11.4,
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    <RotateCw size={13} />
                    <span>បង្វិល ({selectedItem.rotation || 0}°)</span>
                  </button>
                  {!isSingletonType(selectedItem.type) && (
                    <button
                      type="button"
                      onClick={() => handleDuplicateItem(selectedItem.id)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 4,
                        padding: '6px',
                        borderRadius: 7,
                        border: '1px solid #cbd5e1',
                        background: '#f8fafc',
                        fontSize: 11.4,
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      <CopyPlus size={13} />
                      <span>ចម្លង</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleReorderItem(selectedItem.id, 'front')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 4,
                      padding: '6px',
                      borderRadius: 7,
                      border: '1px solid #cbd5e1',
                      background: '#ffffff',
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    <Layers size={12} />
                    <span>ដាក់ខាងលើ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReorderItem(selectedItem.id, 'back')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 4,
                      padding: '6px',
                      borderRadius: 7,
                      border: '1px solid #cbd5e1',
                      background: '#ffffff',
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    <Layers size={12} />
                    <span>ដាក់ខាងក្រោម</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleDeleteItem(selectedItem.id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 5,
                    padding: '7px',
                    borderRadius: 8,
                    border: 'none',
                    background: '#fee2e2',
                    color: '#b91c1c',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  <Trash2 size={13} />
                  <span>លុបវត្ថុនេះ</span>
                </button>
              </>
            ) : isGroupActive ? (
              /* MULTI-SELECT GROUP INSPECTOR (Marquee Row/Column Selection OR All-Desks Fit-to-Room!) */
              <>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #e2e8f0', paddingBottom: 7, gap: 4 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 800, color: '#1d4ed8' }}>
                    <CheckSquare size={14} color="#2563eb" />
                    <span>{isAllDesksSelected ? 'គ្រប់គ្រងតុសិស្សទាំងអស់' : `ក្រុមដែលបានជ្រើស (${toKhmerDigits(selectionGroupInfo.count)})`}</span>
                  </div>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <button
                      type="button"
                      onClick={() => setSelectedIds([])}
                      style={{
                        background: '#f1f5f9',
                        border: 'none',
                        borderRadius: 6,
                        padding: '3px 7px',
                        fontSize: 10.6,
                        fontWeight: 700,
                        color: '#475569',
                        cursor: 'pointer'
                      }}
                    >
                      កំណត់ថ្នាក់
                    </button>
                    <button
                      type="button"
                      title="បត់លាក់ផ្ទាំងស្ដាំ"
                      onClick={() => {
                        setRightDockCollapsed(true);
                        setManualZoom('fit');
                      }}
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 6,
                        border: '1px solid #e2e8f0',
                        background: '#f8fafc',
                        color: '#64748b',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      <ChevronRight size={13} />
                    </button>
                  </div>
                </div>

                {/* Live Selection Summary Card */}
                <div
                  style={{
                    background: '#eff6ff',
                    border: '1.5px solid #bfdbfe',
                    borderRadius: 9,
                    padding: '9px 10px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4
                  }}
                >
                  {selectionGroupInfo.allAreDesks && selectionGroupInfo.grid ? (
                    <>
                      <div style={{ fontSize: 12.6, fontWeight: 800, color: '#1e3a8a' }}>
                        {toKhmerDigits(selectionGroupInfo.grid.maxCols)} ជួរឈរ × {toKhmerDigits(selectionGroupInfo.grid.numRows)} ជួរដេក
                      </div>
                      <div style={{ fontSize: 11.2, color: '#1d4ed8', fontWeight: 600 }}>
                        តុបានជ្រើស {toKhmerDigits(selectionGroupInfo.count)} តុ • អង្គុយ {toKhmerDigits(selectionGroupInfo.grid.occupiedSeats)}/{toKhmerDigits(selectionGroupInfo.grid.totalSeats)} កៅអី
                      </div>
                    </>
                  ) : (
                    <>
                      <div style={{ fontSize: 12.6, fontWeight: 800, color: '#1e3a8a' }}>
                        បានជ្រើស {toKhmerDigits(selectionGroupInfo.count)} វត្ថុព្រមគ្នា
                      </div>
                      <div style={{ fontSize: 11.2, color: '#1d4ed8', fontWeight: 600 }}>
                        អាចលុប ចម្លង រំកិល ឬពង្រីកព្រមគ្នាបានភ្លាមៗ
                      </div>
                    </>
                  )}
                </div>

                {/* All-Desks Fit-to-Room + Gap Sliders */}
                {isAllDesksSelected ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleFitDesksGroup()}
                      style={{
                        width: '100%',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        padding: '9px 10px',
                        borderRadius: 9,
                        border: 'none',
                        background: 'linear-gradient(135deg, #2563eb 0%, #0284c7 100%)',
                        color: '#ffffff',
                        fontSize: 12,
                        fontWeight: 800,
                        cursor: 'pointer',
                        boxShadow: '0 3px 10px rgba(37,99,235,0.28)'
                      }}
                    >
                      <Maximize2 size={14} />
                      <span>Fit ពេញបន្ទប់ (រក្សាជួរដេក × ជួរឈរ)</span>
                    </button>

                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 9,
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        borderRadius: 9,
                        padding: '9px 10px'
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.2, fontWeight: 700, color: '#334155', marginBottom: 4 }}>
                          <span>ចន្លោះផ្លូវដើរឆ្វេង-ស្ដាំ</span>
                          <span style={{ color: '#2563eb', fontWeight: 800 }}>{toKhmerDigits(deskGroupInfo.gapX)} px</span>
                        </div>
                        <input
                          type="range"
                          min={6}
                          max={48}
                          step={2}
                          value={deskGroupInfo.gapX}
                          onPointerDown={handleGroupGapSliderStart}
                          onChange={(e) => handleGroupGapChange('x', e.target.value)}
                          onPointerUp={handleGroupGapSliderEnd}
                          onBlur={handleGroupGapSliderEnd}
                          style={{ width: '100%', accentColor: '#2563eb', cursor: 'pointer' }}
                        />
                      </div>
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.2, fontWeight: 700, color: '#334155', marginBottom: 4 }}>
                          <span>ចន្លោះជួរដេកលើ-ក្រោម</span>
                          <span style={{ color: '#2563eb', fontWeight: 800 }}>{toKhmerDigits(deskGroupInfo.gapY)} px</span>
                        </div>
                        <input
                          type="range"
                          min={4}
                          max={36}
                          step={2}
                          value={deskGroupInfo.gapY}
                          onPointerDown={handleGroupGapSliderStart}
                          onChange={(e) => handleGroupGapChange('y', e.target.value)}
                          onPointerUp={handleGroupGapSliderEnd}
                          onBlur={handleGroupGapSliderEnd}
                          style={{ width: '100%', accentColor: '#2563eb', cursor: 'pointer' }}
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  /* Partial Selection (Row / Column / Custom Marquee Group): Quick Delete + Duplicate */
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <button
                      type="button"
                      onClick={handleDeleteSelectedGroup}
                      style={{
                        width: '100%',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        padding: '9px 10px',
                        borderRadius: 9,
                        border: 'none',
                        background: '#dc2626',
                        color: '#ffffff',
                        fontSize: 12,
                        fontWeight: 800,
                        cursor: 'pointer',
                        boxShadow: '0 3px 10px rgba(220,38,38,0.25)'
                      }}
                    >
                      <Trash2 size={14} />
                      <span>លុបទាំង {toKhmerDigits(selectionGroupInfo.count)} វត្ថុ (Delete)</span>
                    </button>
                    {selectionGroupInfo.hasDuplicatable && (
                      <button
                        type="button"
                        onClick={handleDuplicateSelectedGroup}
                        style={{
                          width: '100%',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 6,
                          padding: '7.5px 10px',
                          borderRadius: 8,
                          border: '1px solid #cbd5e1',
                          background: '#ffffff',
                          color: '#1e293b',
                          fontSize: 11.6,
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        <CopyPlus size={13.5} />
                        <span>ចម្លងក្រុមនេះបន្ថែម</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Friendly Interactive Hints */}
                <div
                  style={{
                    fontSize: 10.8,
                    color: '#475569',
                    lineHeight: 1.55,
                    background: '#fffbeb',
                    border: '1px solid #fde68a',
                    borderRadius: 8,
                    padding: '7px 9px'
                  }}
                >
                  <div>• អូស Mouse លើផ្ទៃទំនេរ ដើម្បីគូសប្រអប់ជ្រើស ១ ជួរ</div>
                  <div>• ចុច Delete ដើម្បីលុបទាំងក្រុម (អាច «ត្រឡប់» វិញបាន)</div>
                  <div>• អូសប្រអប់ខៀវ ដើម្បីរំកិល ឬពង្រីកព្រមគ្នា</div>
                </div>

                {isAllDesksSelected && (
                  <button
                    type="button"
                    onClick={handleDeleteSelectedGroup}
                    style={{
                      width: '100%',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                      padding: '7px 8px',
                      borderRadius: 8,
                      border: 'none',
                      background: '#fee2e2',
                      color: '#b91c1c',
                      fontSize: 11.4,
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    <Trash2 size={13} />
                    <span>លុបតុទាំង {toKhmerDigits(selectionGroupInfo.count)} (Delete)</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  style={{
                    width: '100%',
                    padding: '7px 8px',
                    borderRadius: 8,
                    border: '1px solid #cbd5e1',
                    background: '#f8fafc',
                    color: '#334155',
                    fontSize: 11.4,
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  ដកការជ្រើស (ត្រឡប់ទៅកំណត់ថ្នាក់)
                </button>
              </>
            ) : (
              /* ROOM SETTINGS PANEL (when no object selected) */
              <>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, fontSize: 12.2, fontWeight: 800, color: '#0f172a', borderBottom: '1px solid #e2e8f0', paddingBottom: 7 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Settings size={13.5} color="#b45309" />
                    <span>កំណត់ព័ត៌មានថ្នាក់រៀន</span>
                  </div>
                  <button
                    type="button"
                    title="បត់លាក់ផ្ទាំងស្ដាំ"
                    onClick={() => {
                      setRightDockCollapsed(true);
                      setManualZoom('fit');
                    }}
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 6,
                      border: '1px solid #e2e8f0',
                      background: '#f8fafc',
                      color: '#64748b',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    <ChevronRight size={13} />
                  </button>
                </div>

                {/* Room Title, Code, Teacher */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 11.2, fontWeight: 700, color: '#475569', marginBottom: 3 }}>
                      ចំណងជើងប្លង់
                    </label>
                    <input
                      type="text"
                      value={activeRoom.roomTitle || ''}
                      onChange={(e) => mutateActiveRoom((r) => ({ ...r, roomTitle: e.target.value }), { pushUndo: false })}
                      style={{ width: '100%', padding: '6px 8px', borderRadius: 7, border: '1px solid #cbd5e1', fontSize: 12, boxSizing: 'border-box' }}
                    />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#475569', marginBottom: 3 }}>
                        លេខបន្ទប់
                      </label>
                      <input
                        type="text"
                        value={activeRoom.roomCode || ''}
                        onChange={(e) => mutateActiveRoom((r) => ({ ...r, roomCode: e.target.value }), { pushUndo: false })}
                        placeholder="បន្ទប់លេខ ០១"
                        style={{ width: '100%', padding: '5px 7px', borderRadius: 7, border: '1px solid #cbd5e1', fontSize: 11.8, boxSizing: 'border-box' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#475569', marginBottom: 3 }}>
                        គ្រូបន្ទុកថ្នាក់
                      </label>
                      <input
                        type="text"
                        value={activeRoom.teacherName || ''}
                        onChange={(e) => mutateActiveRoom((r) => ({ ...r, teacherName: e.target.value }), { pushUndo: false })}
                        placeholder="ព្រះនាម/ឈ្មោះគ្រូ"
                        style={{ width: '100%', padding: '5px 7px', borderRadius: 7, border: '1px solid #cbd5e1', fontSize: 11.8, boxSizing: 'border-box' }}
                      />
                    </div>
                  </div>
                </div>

                {/* Paper Orientation Switcher: A4 Landscape vs A4 Portrait */}
                <div>
                  <label style={{ display: 'block', fontSize: 11.4, fontWeight: 800, color: '#0f172a', marginBottom: 5 }}>
                    ទម្រង់ក្រដាស A4 (Print / PDF)
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
                    {[
                      { id: 'landscape', label: 'A4 ផ្ដេក' },
                      { id: 'portrait', label: 'A4 បញ្ឈរ' }
                    ].map((ori) => {
                      const active = roomOrientation === ori.id;
                      return (
                        <button
                          key={ori.id}
                          type="button"
                          onClick={() => handleSwitchPaperOrientation(ori.id)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 5,
                            padding: '6px 6px',
                            borderRadius: 7,
                            border: `1.5px solid ${active ? '#0284c7' : '#cbd5e1'}`,
                            background: active ? '#e0f2fe' : '#ffffff',
                            color: active ? '#0369a1' : '#334155',
                            fontSize: 11.4,
                            fontWeight: 800,
                            cursor: 'pointer'
                          }}
                        >
                          <span
                            style={{
                              width: ori.id === 'landscape' ? 14 : 10,
                              height: ori.id === 'landscape' ? 10 : 14,
                              borderRadius: 2,
                              border: `1.5px solid ${active ? '#0369a1' : '#64748b'}`,
                              background: active ? '#ffffff' : '#f8fafc',
                              display: 'inline-block',
                              flexShrink: 0
                            }}
                          />
                          <span>{ori.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Perimeter Wall Frame Controls (Drag edges left/right/top/bottom on canvas!) */}
                <div
                  style={{
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: 9,
                    padding: '8px 9px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 11.2, fontWeight: 800, color: '#0f172a' }}>
                    <span>ស៊ុមជញ្ជាំងជុំវិញបន្ទប់</span>
                    <span style={{ fontSize: 10.4, color: '#2563eb', fontWeight: 700 }}>
                      {toKhmerDigits(roomMetrics.canvasW)} × {toKhmerDigits(roomMetrics.canvasH)}
                    </span>
                  </div>
                  <div style={{ fontSize: 10.4, color: '#64748b', lineHeight: 1.45 }}>
                    អូសគែមជញ្ជាំងខៀវ ឆ្វេង-ស្ដាំ ឬ លើ-ក្រោម លើប្លង់ផ្ទាល់ ដើម្បីពង្រីកដល់គែមក្រដាស ឬបង្រួមបន្ទប់។
                  </div>
                  {!roomMetrics.isExpandedToEdge && (
                    <button
                      type="button"
                      onClick={handleExpandWallToPaperEdge}
                      style={{
                        width: '100%',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 5,
                        padding: '6px 8px',
                        borderRadius: 7,
                        border: '1.5px solid #0284c7',
                        background: '#e0f2fe',
                        color: '#0369a1',
                        fontSize: 11,
                        fontWeight: 800,
                        cursor: 'pointer'
                      }}
                    >
                      <Maximize2 size={12.5} />
                      <span>ពង្រីកដល់គែមក្រដាស</span>
                    </button>
                  )}
                  {roomMetrics.isCustomWallFrame && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
                      <button
                        type="button"
                        onClick={handleCenterWallFrame}
                        style={{
                          padding: '5px 6px',
                          borderRadius: 7,
                          border: '1px solid #bfdbfe',
                          background: '#eff6ff',
                          color: '#1d4ed8',
                          fontSize: 10.8,
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        តម្រឹមកណ្ដាល
                      </button>
                      <button
                        type="button"
                        onClick={handleResetWallFrame}
                        style={{
                          padding: '5px 6px',
                          borderRadius: 7,
                          border: '1px solid #cbd5e1',
                          background: '#ffffff',
                          color: '#334155',
                          fontSize: 10.8,
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        ទំហំស្តង់ដារ
                      </button>
                    </div>
                  )}
                </div>

                {/* Floor Theme */}
                <div>
                  <label style={{ display: 'block', fontSize: 11.4, fontWeight: 800, color: '#0f172a', marginBottom: 5 }}>
                    ផ្ទៃឥដ្ឋ និងពណ៌ជញ្ជាំង
                  </label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {FLOOR_THEMES.map((th) => {
                      const active = (activeRoom.floorTheme || 'warm_tile') === th.id;
                      return (
                        <button
                          key={th.id}
                          type="button"
                          onClick={() => mutateActiveRoom((r) => ({ ...r, floorTheme: th.id }))}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 7,
                            padding: '5px 8px',
                            borderRadius: 7,
                            border: `1.5px solid ${active ? th.wallColor : '#e2e8f0'}`,
                            background: active ? th.wallInner : '#ffffff',
                            color: '#1e293b',
                            fontSize: 11.4,
                            fontWeight: 700,
                            cursor: 'pointer'
                          }}
                        >
                          <span
                            style={{
                              width: 15,
                              height: 15,
                              borderRadius: 4,
                              background: th.bg,
                              border: `2.5px solid ${th.wallColor}`,
                              flexShrink: 0
                            }}
                          />
                          <span>{th.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Student Name Font & Size Picker (Makes names BIG, BOLD & super readable for A4 printing!) */}
                <div
                  style={{
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: 9,
                    padding: '8px 9px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6
                  }}
                >
                  <label style={{ fontSize: 11.2, fontWeight: 800, color: '#0f172a' }}>
                    ពុម្ពអក្សរ និងទំហំឈ្មោះសិស្ស
                  </label>
                  <select
                    value={activeRoom.studentNameFont || 'kantumruy'}
                    onChange={(e) => mutateActiveRoom((r) => ({ ...r, studentNameFont: e.target.value }))}
                    style={{
                      width: '100%',
                      padding: '5px 7px',
                      borderRadius: 7,
                      border: '1px solid #cbd5e1',
                      background: '#ffffff',
                      fontSize: 11.4,
                      fontWeight: 700,
                      color: '#0f172a',
                      boxSizing: 'border-box'
                    }}
                  >
                    {STUDENT_NAME_FONTS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 4 }}>
                    {STUDENT_NAME_SIZES.map((sz) => {
                      const active = (activeRoom.studentNameSize || 'large') === sz.id;
                      return (
                        <button
                          key={sz.id}
                          type="button"
                          onClick={() => mutateActiveRoom((r) => ({ ...r, studentNameSize: sz.id }))}
                          style={{
                            padding: '5px 4px',
                            borderRadius: 7,
                            border: `1.5px solid ${active ? '#2563eb' : '#cbd5e1'}`,
                            background: active ? '#eff6ff' : '#ffffff',
                            color: active ? '#1d4ed8' : '#334155',
                            fontSize: 11,
                            fontWeight: 800,
                            cursor: 'pointer'
                          }}
                        >
                          {sz.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Display Checkboxes */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5, paddingTop: 4, borderTop: '1px dashed #e2e8f0' }}>
                  {[
                    { key: 'showPhotos', label: 'បង្ហាញរូបថតសិស្ស ៤×៦' },
                    { key: 'showStudentIds', label: 'បង្ហាញលេខ ID សិស្ស' },
                    { key: 'showSeatNumbers', label: 'បង្ហាញលេខកៅអី' },
                    { key: 'showGrid', label: 'បង្ហាញក្រឡា Grid' },
                    { key: 'snapToGrid', label: 'ទាញជាប់ក្រឡាស្វ័យប្រវត្តិ' }
                  ].map((opt) => (
                    <label
                      key={opt.key}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        fontSize: 11.6,
                        fontWeight: 600,
                        color: '#334155',
                        cursor: 'pointer'
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={activeRoom[opt.key] !== false}
                        onChange={(e) => mutateActiveRoom((r) => ({ ...r, [opt.key]: e.target.checked }))}
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleResetDefaultRoom}
                  style={{
                    marginTop: 4,
                    padding: '6px 8px',
                    borderRadius: 7,
                    border: '1px solid #cbd5e1',
                    background: '#f8fafc',
                    color: '#64748b',
                    fontSize: 11.2,
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  ↺ កំណត់ប្លង់ដើមឡើងវិញ
                </button>
              </>
            )}
          </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* PC AUTO-GRID DESK WIZARD MODAL                                    */}
      {/* ================================================================= */}
      {canActuallyEdit && showAutoGridModal && (
        <div
          onClick={() => setShowAutoGridModal(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.45)',
            zIndex: 2500,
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
              borderRadius: 14,
              padding: 18,
              boxShadow: '0 20px 50px rgba(15,23,42,0.28)',
              display: 'flex',
              flexDirection: 'column',
              gap: 12
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <strong style={{ fontSize: 14.5, color: '#0f172a' }}>📐 រៀបជួរតុសិស្សស្វ័យប្រវត្តិ</strong>
              <button
                type="button"
                onClick={() => setShowAutoGridModal(false)}
                style={{ background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>
            <div style={{ fontSize: 11.8, color: '#64748b' }}>
              រក្សាទុកតុគ្រូ ក្ដារខៀន ផើងផ្កា ទ្វារ និងបង្អួចដដែល — បង្កើតតែជួរតុសិស្សថ្មីឱ្យស្មើជួរស្អាត!
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>
                  ចំនួនជួរឈរ (Columns)
                </label>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={autoGridOpts.cols}
                  onChange={(e) =>
                    setAutoGridOpts((o) => ({ ...o, cols: clamp(Number(e.target.value) || 3, 1, 6) }))
                  }
                  style={{ width: '100%', padding: '7px 9px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>
                  ចំនួនជួរដេក (Rows)
                </label>
                <input
                  type="number"
                  min={1}
                  max={8}
                  value={autoGridOpts.rows}
                  onChange={(e) =>
                    setAutoGridOpts((o) => ({ ...o, rows: clamp(Number(e.target.value) || 4, 1, 8) }))
                  }
                  style={{ width: '100%', padding: '7px 9px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>
                ចំនួនអង្គុយក្នុង ១ តុ
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
                {[1, 2, 3].map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    onClick={() => setAutoGridOpts((o) => ({ ...o, seatCount: sc }))}
                    style={{
                      padding: '7px',
                      borderRadius: 8,
                      border: `1.5px solid ${autoGridOpts.seatCount === sc ? '#b45309' : '#cbd5e1'}`,
                      background: autoGridOpts.seatCount === sc ? '#fef3c7' : '#ffffff',
                      color: autoGridOpts.seatCount === sc ? '#92400e' : '#334155',
                      fontWeight: 800,
                      cursor: 'pointer'
                    }}
                  >
                    {toKhmerDigits(sc)} អង្គ/តុ
                  </button>
                ))}
              </div>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12.4, fontWeight: 700, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={autoGridOpts.autoFill}
                onChange={(e) => setAutoGridOpts((o) => ({ ...o, autoFill: e.target.checked }))}
              />
              <span>ដាក់ឈ្មោះសិស្ស {activeClassMeta.label} ចូលតុស្វ័យប្រវត្តិ ({toKhmerDigits(classStudents.length)} អង្គ)</span>
            </label>

            <div style={{ fontSize: 11.6, color: '#0f766e', fontWeight: 700, background: '#f0fdfa', padding: '6px 10px', borderRadius: 8 }}>
              សរុប៖ {toKhmerDigits(autoGridOpts.cols * autoGridOpts.rows)} តុ ={' '}
              {toKhmerDigits(autoGridOpts.cols * autoGridOpts.rows * autoGridOpts.seatCount)} កៅអី
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button
                type="button"
                onClick={() => setShowAutoGridModal(false)}
                style={{
                  padding: '8px 14px',
                  borderRadius: 8,
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                បោះបង់
              </button>
              <button
                type="button"
                onClick={handleApplyAutoGrid}
                style={{
                  padding: '8px 16px',
                  borderRadius: 8,
                  border: 'none',
                  background: '#b45309',
                  color: '#ffffff',
                  fontWeight: 800,
                  cursor: 'pointer'
                }}
              >
                បង្កើតជួរតុឥឡូវនេះ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
