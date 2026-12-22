// Dedicated 4x6 Portrait Auto-Detection & Precision Cropping Utility
// Extracts crisp 4x6 (13:16 / 390x480) student ID portraits directly from scanned
// Cambodian Enrollment Forms (ពាក្យសុំចុះឈ្មោះ) with CORS-safe loading, paper-border
// trimming, blank-box protection, and fine tilt correction.

export const PORTRAIT_TARGET_WIDTH = 390;
export const PORTRAIT_TARGET_HEIGHT = 480;
export const PORTRAIT_ASPECT_RATIO = PORTRAIT_TARGET_WIDTH / PORTRAIT_TARGET_HEIGHT; // 0.8125 (matches 312x384 / 4x6)

// Calibrated default top-right 4x6 photo slot [ymin, xmin, ymax, xmax] (0..1000) on A4 enrollment forms
export const DEFAULT_ENROLL_PORTRAIT_BOX = [46, 735, 208, 916];

/**
 * Validate and clamp a normalized [ymin, xmin, ymax, xmax] (0..1000) portrait photo box.
 * Rejects malformed values, thin text strips, or overly huge non-portrait boxes.
 */
export function sanitizePortraitPhotoBox(rawBox) {
  if (!Array.isArray(rawBox) || rawBox.length !== 4) return null;
  const nums = rawBox.map((v) => Number(v));
  if (nums.some((n) => !Number.isFinite(n))) return null;
  let [y0, x0, y1, x1] = nums;
  if (y1 < y0) [y0, y1] = [y1, y0];
  if (x1 < x0) [x0, x1] = [x1, x0];
  if (y0 < -10 || x0 < -10 || y1 > 1010 || x1 > 1010) return null;

  y0 = Math.max(0, Math.min(990, Math.round(y0)));
  x0 = Math.max(0, Math.min(990, Math.round(x0)));
  y1 = Math.max(y0 + 1, Math.min(1000, Math.round(y1)));
  x1 = Math.max(x0 + 1, Math.min(1000, Math.round(x1)));

  const h = y1 - y0;
  const w = x1 - x0;
  // Reasonable pasted 4x6 photo bounds on an A4/portrait enrollment form
  if (h < 55 || h > 420 || w < 55 || w > 440) return null;
  const ratio = w / h;
  if (ratio < 0.42 || ratio > 1.65) return null;
  // Physical portrait photos live in the upper half of enrollment forms
  if (y0 > 440 || y1 > 620) return null;

  return [y0, x0, y1, x1];
}

/**
 * Load either a local DataURL / BlobURL or a remote Supabase HTTPS photo URL into an HTMLImageElement
 * safely so HTML5 Canvas export (`toDataURL`) NEVER throws a CORS SecurityError.
 */
export async function loadCorsSafeImage(src) {
  const url = String(src || '').trim();
  if (!url) return null;

  const isLocal = url.startsWith('data:') || url.startsWith('blob:');
  const loadDirect = (targetUrl, useCors) =>
    new Promise((resolve) => {
      const img = new Image();
      if (useCors) img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = targetUrl;
    });

  if (isLocal) {
    const img = await loadDirect(url, false);
    if (!img) return null;
    return {
      img,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      cleanup: () => {}
    };
  }

  // Remote HTTPS image: try anonymous CORS load first
  const corsImg = await loadDirect(url, true);
  if (corsImg && (corsImg.naturalWidth || corsImg.width)) {
    return {
      img: corsImg,
      width: corsImg.naturalWidth || corsImg.width,
      height: corsImg.naturalHeight || corsImg.height,
      cleanup: () => {}
    };
  }

  // Fallback: fetch as Blob -> local ObjectURL (bypasses browser image-cache CORS mismatch)
  try {
    const resp = await fetch(url, { mode: 'cors', cache: 'no-store' });
    if (!resp.ok) return null;
    const blob = await resp.blob();
    const objUrl = URL.createObjectURL(blob);
    const blobImg = await loadDirect(objUrl, false);
    if (!blobImg) {
      URL.revokeObjectURL(objUrl);
      return null;
    }
    return {
      img: blobImg,
      width: blobImg.naturalWidth || blobImg.width,
      height: blobImg.naturalHeight || blobImg.height,
      cleanup: () => {
        try {
          URL.revokeObjectURL(objUrl);
        } catch {
          // ignore
        }
      }
    };
  } catch {
    return null;
  }
}

/**
 * Analyze pixel statistics of a candidate portrait region to:
 *  1. Reject empty white boxes / printed blank frames ("រូបថត ៤×៦")
 *  2. Trim residual outer white-paper margins / glue lines around a pasted photo
 */
function inspectAndRefineCandidateBox(img, natW, natH, box, { insetPct = 0.022, maxEdgeTrimFrac = 0.14 } = {}) {
  if (!img || !natW || !natH || !Array.isArray(box) || box.length !== 4) {
    return { valid: false, isBlank: true, box: null, stats: null };
  }

  const [y0, x0, y1, x1] = box;
  const sx = Math.max(0, Math.floor((x0 / 1000) * natW));
  const sy = Math.max(0, Math.floor((y0 / 1000) * natH));
  const sw = Math.max(4, Math.min(natW - sx, Math.ceil(((x1 - x0) / 1000) * natW)));
  const sh = Math.max(4, Math.min(natH - sy, Math.ceil(((y1 - y0) / 1000) * natH)));

  const sampleW = Math.min(180, Math.max(48, sw));
  const sampleH = Math.min(220, Math.max(60, Math.round((sh / sw) * sampleW)));

  const canvas = document.createElement('canvas');
  canvas.width = sampleW;
  canvas.height = sampleH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sampleW, sampleH);
  let data;
  try {
    data = ctx.getImageData(0, 0, sampleW, sampleH).data;
  } catch {
    canvas.width = 0;
    canvas.height = 0;
    // If canvas read is somehow restricted, accept the box safely without crashing
    return { valid: true, isBlank: false, box, stats: null };
  }
  canvas.width = 0;
  canvas.height = 0;

  const isPaperPixel = (idx) => {
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const chroma = maxC - minC;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    return lum > 196 && chroma < 24;
  };

  const rowPaperFraction = (y) => {
    let paper = 0;
    for (let x = 0; x < sampleW; x += 1) {
      if (isPaperPixel((y * sampleW + x) * 4)) paper += 1;
    }
    return paper / sampleW;
  };

  const colPaperFraction = (x, topY, botY) => {
    let paper = 0;
    const span = Math.max(1, botY - topY + 1);
    for (let y = topY; y <= botY; y += 1) {
      if (isPaperPixel((y * sampleW + x) * 4)) paper += 1;
    }
    return paper / span;
  };

  // Gently strip outer white paper borders (capped at maxEdgeTrimFrac so white-bg portraits keep headroom)
  const maxTrimY = Math.floor(sampleH * maxEdgeTrimFrac);
  const maxTrimX = Math.floor(sampleW * maxEdgeTrimFrac);

  let trimTop = 0;
  while (trimTop < maxTrimY && rowPaperFraction(trimTop) > 0.84) trimTop += 1;
  let trimBot = 0;
  while (trimBot < maxTrimY && rowPaperFraction(sampleH - 1 - trimBot) > 0.84) trimBot += 1;

  const effTop = trimTop;
  const effBot = Math.max(effTop + 10, sampleH - 1 - trimBot);

  let trimLeft = 0;
  while (trimLeft < maxTrimX && colPaperFraction(trimLeft, effTop, effBot) > 0.84) trimLeft += 1;
  let trimRight = 0;
  while (trimRight < maxTrimX && colPaperFraction(sampleW - 1 - trimRight, effTop, effBot) > 0.84) trimRight += 1;

  const effLeft = trimLeft;
  const effRight = Math.max(effLeft + 10, sampleW - 1 - trimRight);

  // Measure real photographic richness inside the trimmed rectangle
  let total = 0;
  let colorful = 0;
  let nonPaper = 0;
  let midDark = 0;
  for (let y = effTop; y <= effBot; y += 1) {
    for (let x = effLeft; x <= effRight; x += 1) {
      const i = (y * sampleW + x) * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const chroma = Math.max(r, g, b) - Math.min(r, g, b);
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      total += 1;
      if (chroma >= 24) colorful += 1;
      if (lum < 192 || chroma >= 24) nonPaper += 1;
      if (lum < 165) midDark += 1;
    }
  }

  const colorfulRatio = total ? colorful / total : 0;
  const nonPaperRatio = total ? nonPaper / total : 0;
  const midDarkRatio = total ? midDark / total : 0;

  // A genuine photo (even a white-background ID photo) has clear colorful clothing/skin/backdrop OR rich dark/mid-tone fill.
  // An empty printed box ("រូបថត ៤×៦") is almost entirely pale paper with < 8% thin dark strokes & ~0% color.
  const isBlank = colorfulRatio < 0.08 && nonPaperRatio < 0.2 && midDarkRatio < 0.14;
  if (isBlank) {
    return {
      valid: false,
      isBlank: true,
      box: null,
      stats: { colorfulRatio, nonPaperRatio, midDarkRatio }
    };
  }

  // Convert trimmed edges back to normalized 0..1000 coords + tiny inward inset to avoid glue/tilt border slivers
  const boxH = y1 - y0;
  const boxW = x1 - x0;
  let ny0 = y0 + (effTop / sampleH) * boxH;
  let ny1 = y0 + ((effBot + 1) / sampleH) * boxH;
  let nx0 = x0 + (effLeft / sampleW) * boxW;
  let nx1 = x0 + ((effRight + 1) / sampleW) * boxW;

  const curH = ny1 - ny0;
  const curW = nx1 - nx0;
  ny0 += curH * insetPct;
  ny1 -= curH * insetPct;
  nx0 += curW * insetPct;
  nx1 -= curW * insetPct;

  const refined = [
    Math.max(0, Math.round(ny0)),
    Math.max(0, Math.round(nx0)),
    Math.min(1000, Math.round(ny1)),
    Math.min(1000, Math.round(nx1))
  ];

  return {
    valid: refined[2] - refined[0] >= 40 && refined[3] - refined[1] >= 40,
    isBlank: false,
    box: refined,
    stats: { colorfulRatio, nonPaperRatio, midDarkRatio }
  };
}

/**
 * Fast local top-right 4x6 portrait detector (~15ms, zero AI call, works offline too!).
 * Scans the top-right quadrant of an upright Cambodian Enrollment Form for the dense
 * rectangular portrait block, cleanly ignoring Khmer printed text and gray CamScanner watermarks.
 */
export function detectPortraitBoxFromImageElement(img, natW, natH) {
  if (!img || !natW || !natH) return null;

  // Search strictly in the top-right portrait zone (avoids center Royal Emblem & left text)
  const searchX0 = 0.56;
  const searchX1 = 0.99;
  const searchY0 = 0.015;
  const searchY1 = 0.35;

  const sx = Math.floor(natW * searchX0);
  const sy = Math.floor(natH * searchY0);
  const sw = Math.max(16, Math.floor(natW * (searchX1 - searchX0)));
  const sh = Math.max(16, Math.floor(natH * (searchY1 - searchY0)));

  const gw = 160;
  const gh = Math.max(60, Math.round((sh / sw) * gw));

  const canvas = document.createElement('canvas');
  canvas.width = gw;
  canvas.height = gh;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, gw, gh);
  let data;
  try {
    data = ctx.getImageData(0, 0, gw, gh).data;
  } catch {
    canvas.width = 0;
    canvas.height = 0;
    return null;
  }
  canvas.width = 0;
  canvas.height = 0;

  // Build coarse cell grid (4x4 pixels per cell) to separate dense photo blocks from thin text/watermarks
  const cell = 4;
  const cols = Math.floor(gw / cell);
  const rows = Math.floor(gh / cell);
  const grid = new Uint8Array(rows * cols);

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      let colorHits = 0;
      let darkHits = 0;
      const total = cell * cell;
      for (let dy = 0; dy < cell; dy += 1) {
        for (let dx = 0; dx < cell; dx += 1) {
          const i = ((r * cell + dy) * gw + (c * cell + dx)) * 4;
          const R = data[i];
          const G = data[i + 1];
          const B = data[i + 2];
          const chroma = Math.max(R, G, B) - Math.min(R, G, B);
          const lum = 0.299 * R + 0.587 * G + 0.114 * B;
          if (chroma >= 26) colorHits += 1;
          if (lum < 178) darkHits += 1;
        }
      }
      // Solid colored photo cell (blue/red/orange/skin) OR solid dark/mid-tone photo fill (hair/suit/B&W photo)
      if (colorHits >= total * 0.45 || darkHits >= total * 0.72) {
        grid[r * cols + c] = 1;
      }
    }
  }

  // Find largest 4-connected dense photo component
  const visited = new Uint8Array(rows * cols);
  let bestComp = null;

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const startIdx = r * cols + c;
      if (!grid[startIdx] || visited[startIdx]) continue;
      const stack = [startIdx];
      visited[startIdx] = 1;
      let count = 0;
      let minR = r;
      let maxR = r;
      let minC = c;
      let maxC = c;

      while (stack.length > 0) {
        const cur = stack.pop();
        const cr = Math.floor(cur / cols);
        const cc = cur % cols;
        count += 1;
        if (cr < minR) minR = cr;
        if (cr > maxR) maxR = cr;
        if (cc < minC) minC = cc;
        if (cc > maxC) maxC = cc;

        const neighbors = [
          [cr - 1, cc],
          [cr + 1, cc],
          [cr, cc - 1],
          [cr, cc + 1]
        ];
        for (const [nr, nc] of neighbors) {
          if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
          const nIdx = nr * cols + nc;
          if (grid[nIdx] && !visited[nIdx]) {
            visited[nIdx] = 1;
            stack.push(nIdx);
          }
        }
      }

      const compH = maxR - minR + 1;
      const compW = maxC - minC + 1;
      const bboxArea = compH * compW;
      const fillRatio = count / Math.max(1, bboxArea);

      // Convert component bbox back to normalized 0..1000 full-page coords
      const normX0 = Math.round((searchX0 + ((minC * cell) / gw) * (searchX1 - searchX0)) * 1000);
      const normX1 = Math.round((searchX0 + (((maxC + 1) * cell) / gw) * (searchX1 - searchX0)) * 1000);
      const normY0 = Math.round((searchY0 + ((minR * cell) / gh) * (searchY1 - searchY0)) * 1000);
      const normY1 = Math.round((searchY0 + (((maxR + 1) * cell) / gh) * (searchY1 - searchY0)) * 1000);

      const normW = normX1 - normX0;
      const normH = normY1 - normY0;
      const aspect = normW / Math.max(1, normH);

      // Must look like a solid rectangular portrait photo (not thin Khmer header lines or watermark text)
      if (
        normW >= 80 &&
        normH >= 85 &&
        normW <= 340 &&
        normH <= 320 &&
        aspect >= 0.5 &&
        aspect <= 1.35 &&
        fillRatio >= 0.45
      ) {
        const score = count * fillRatio;
        if (!bestComp || score > bestComp.score) {
          bestComp = {
            score,
            box: [normY0, normX0, normY1, normX1]
          };
        }
      }
    }
  }

  if (!bestComp) return null;
  const refined = inspectAndRefineCandidateBox(img, natW, natH, bestComp.box, {
    insetPct: 0.022,
    maxEdgeTrimFrac: 0.12
  });
  if (!refined.valid || refined.isBlank) return null;
  return { box: refined.box, stats: refined.stats };
}

/**
 * Render a crisp 4x6 portrait DataURL (390x480 / 13:16 exact ratio) from an image & normalized box,
 * supporting fine tilt correction (`tiltDeg`) and top-biased framing so the head is never clipped.
 */
export function renderPortrait4x6FromImageElement(
  img,
  natW,
  natH,
  box,
  {
    tiltDeg = 0,
    targetWidth = PORTRAIT_TARGET_WIDTH,
    targetHeight = PORTRAIT_TARGET_HEIGHT,
    quality = 0.9
  } = {}
) {
  if (!img || !natW || !natH || !Array.isArray(box) || box.length !== 4) return '';
  const [y0, x0, y1, x1] = box;
  const sx = (x0 / 1000) * natW;
  const sy = (y0 / 1000) * natH;
  const sw = Math.max(8, ((x1 - x0) / 1000) * natW);
  const sh = Math.max(8, ((y1 - y0) / 1000) * natH);

  const cx = sx + sw / 2;
  const cy = sy + sh / 2;

  // Cover scale to fill exact 4x6 (390x480) frame cleanly with zero letterboxing
  const scale = Math.max(targetWidth / sw, targetHeight / sh);
  const visibleSrcH = targetHeight / scale;
  // Gentle top-bias when trimming vertically so top of head keeps comfortable breathing room
  const topBiasShiftY = sh > visibleSrcH ? (sh - visibleSrcH) * 0.24 : 0;

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  ctx.save();
  ctx.translate(targetWidth / 2, targetHeight / 2);
  if (tiltDeg) {
    ctx.rotate((Number(tiltDeg) * Math.PI) / 180);
  }
  ctx.scale(scale, scale);
  ctx.drawImage(img, -cx, -(cy - topBiasShiftY));
  ctx.restore();

  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  canvas.width = 0;
  canvas.height = 0;
  return dataUrl;
}

/**
 * Convenience async wrapper to render a cropped 4x6 portrait DataURL from any image URL/DataURL.
 */
export async function cropPortrait4x6FromSource(src, box, opts = {}) {
  const loaded = await loadCorsSafeImage(src);
  if (!loaded) return '';
  try {
    return renderPortrait4x6FromImageElement(loaded.img, loaded.width, loaded.height, box, opts);
  } finally {
    loaded.cleanup();
  }
}

/**
 * Master auto-extractor for Enrollment Form scans:
 * - Uses Gemini's `aiPortraitBox` first (with paper-border trimming & blank-box verification)
 * - Falls back to local dense-photo detector if Gemini omitted the box on an unmistakably colored photo
 * - Returns `{ dataUrl, box, source }` or `null` when the enrollment form has no pasted photo.
 */
export async function extractAutoPortrait4x6FromEnrollDoc(src, { aiPortraitBox = undefined, allowLocalFallback = true } = {}) {
  const loaded = await loadCorsSafeImage(src);
  if (!loaded) return null;

  try {
    const { img, width, height } = loaded;

    // 1. Prefer Gemini's semantic portrait box when present
    const validAiBox = sanitizePortraitPhotoBox(aiPortraitBox);
    if (validAiBox) {
      const refined = inspectAndRefineCandidateBox(img, width, height, validAiBox, {
        insetPct: 0.022,
        maxEdgeTrimFrac: 0.14
      });
      if (refined.valid && !refined.isBlank && refined.box) {
        const dataUrl = renderPortrait4x6FromImageElement(img, width, height, refined.box);
        if (dataUrl) {
          return { dataUrl, box: refined.box, source: 'auto_crop' };
        }
      }
    }

    // 2. Smart local detector fallback (catches unmistakable pasted photos even if AI omitted the box,
    //    or when invoked directly on an already-saved Enrollment Form without running AI again!)
    if (allowLocalFallback) {
      const localHit = detectPortraitBoxFromImageElement(img, width, height);
      // If AI explicitly said `null` (blank box), only override if local detector found an unmistakably rich colored photo
      const explicitAiNull = aiPortraitBox === null;
      const strongEnough =
        localHit &&
        (!explicitAiNull || (localHit.stats && localHit.stats.colorfulRatio >= 0.42));

      if (strongEnough && localHit.box) {
        const dataUrl = renderPortrait4x6FromImageElement(img, width, height, localHit.box);
        if (dataUrl) {
          return { dataUrl, box: localHit.box, source: 'auto_crop' };
        }
      }
    }

    return null;
  } finally {
    loaded.cleanup();
  }
}

/**
 * Detect initial crop box for the interactive `PortraitCropModal` (fast local detection -> default top-right slot).
 */
export async function suggestInitialPortraitBox(src, preferredBox = null) {
  const cleanPreferred = sanitizePortraitPhotoBox(preferredBox);
  if (cleanPreferred) {
    return { box: cleanPreferred, detected: true };
  }
  const loaded = await loadCorsSafeImage(src);
  if (!loaded) {
    return { box: [...DEFAULT_ENROLL_PORTRAIT_BOX], detected: false };
  }
  try {
    const hit = detectPortraitBoxFromImageElement(loaded.img, loaded.width, loaded.height);
    if (hit?.box) {
      return { box: hit.box, detected: true };
    }
    return { box: [...DEFAULT_ENROLL_PORTRAIT_BOX], detected: false };
  } finally {
    loaded.cleanup();
  }
}
