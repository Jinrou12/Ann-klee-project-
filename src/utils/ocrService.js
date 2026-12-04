// Clean "One Door -> Two Isolated Rooms" OCR Orchestrator & Router
// Routes every uploaded document into EITHER:
//   1. `leaveOcrEngine.js`   (100% isolated Student Leave Slip pipeline)
//   2. `financeOcrEngine.js` (100% isolated Finance Receipt pipeline)
// Leaving zero shared prompts, zero cross-crops, and zero cross-regressions.

import { matchStudentName } from './studentMaster';
import {
  DEFAULT_GEMINI_KEYS,
  getStoredApiKey,
  ensureCloudApiKeyPoolLoaded,
  getStoredTrainingDataset,
  fetchTrainingFromCloud,
  isBareGenericCameraFilename,
  normalizeOriginalFilename
} from './storage';
import {
  callGeminiJsonWithResilience,
  GEMINI_ROUTER_MODELS,
  getCandidateApiKeys,
  formatKhmerScanError,
  fileToBase64,
  loadImageElement,
  getImageDimensions,
  rotateImageDataUrl,
  makeRotatedThumbBase64,
  compressImageForOCR,
  computeDocumentLayoutMetrics,
  isSidewaysLayout,
  computeImageFingerprint,
  matchByImageFingerprint
} from './ocrCore';
import {
  runLeaveSlipOcrPipeline,
  runTwoZoneLeaveOcrPipeline,
  createBlankLeaveResult,
  cropLeaveSlipNameLineZone,
  extractMobileHdLeaveCropsFromRaw
} from './leaveOcrEngine';
import {
  runFinanceReceiptOcrPipeline,
  createBlankFinanceResult,
  normalizeFinanceItems
} from './financeOcrEngine';
import {
  ensureFreshCloudHealthLoaded,
  setScanInProgress
} from './geminiKeyMonitor';
import { reportScanDiagnosticIfNeeded } from './scanDiagnostics';

export {
  fileToBase64,
  rotateImageDataUrl,
  compressImageForOCR,
  getImageDimensions,
  computeImageFingerprint,
  matchByImageFingerprint,
  formatKhmerScanError,
  normalizeFinanceItems,
  cropLeaveSlipNameLineZone,
  extractMobileHdLeaveCropsFromRaw
};

// Indoor / evening phone photos of leave slips commonly have mean luminance 60-95,
// so the gate only rejects genuinely black or featureless frames.
export const MOBILE_CAPTURE_MIN_BRIGHTNESS = 55;
export const MOBILE_CAPTURE_MIN_EDGE_FRACTION = 0.012;

/**
 * Lightweight (~14 KB) AI Document Classifier & Upright Orientation Router.
 * Determines in ~0.8s (or ~3s on weak 3G) whether an image is a Student Leave Slip ("leave")
 * or a Finance Receipt ("finance"), plus the clockwise rotation (0/90/180/270) needed to stand upright.
 */
export async function classifyAndOrientDocument(dataUrl, apiKey = '', { onTrace = null } = {}) {
  const img = await loadImageElement(dataUrl);
  if (!img) {
    return { docType: 'leave', degrees: 0, confidence: 0, error: null, attemptsTrace: [] };
  }

  const angles = [0, 90, 180, 270];
  const labels = ['A', 'B', 'C', 'D'];
  let thumbs;
  try {
    thumbs = angles.map(a => makeRotatedThumbBase64(img, a, 256, 0.52));
  } catch {
    thumbs = null;
  }
  if (!thumbs || thumbs.some(t => !t)) {
    return { docType: 'leave', degrees: 0, confidence: 0, error: null, attemptsTrace: [] };
  }

  const prompt = [
    'The next 4 images (A, B, C, D) are the SAME Cambodian school document rotated by 4 angles (A=0°, B=90°, C=180°, D=270°).',
    '1. "docType":',
    '   - "leave": Buddhist monastic school Student Leave Slip (លិខិតសុំច្បាប់ / ពាក្យសុំច្បាប់ / ព្រះរាជាណាចក្រកម្ពុជា / ជាតិ សាសនា ព្រះមហាក្សត្រ / ខ្ញុំបាទ/នាងខ្ញុំឈ្មោះ / មូលហេតុ).',
    '   - "finance": Financial receipt, cash bill, print-shop invoice, purchase slip, or income/expense voucher (វិក្កយបត្រ / INVOICE / ប៉ុង / បង្កាន់ដៃ / តារាង ឈ្មោះទំនិញ ចំនួន តម្លៃរាយ តម្លៃសរុប).',
    '2. "uprightImage": Pick the ONE image ("A", "B", "C", or "D") where the printed Khmer text lines run horizontally upright (header at the TOP, readable normally left-to-right).',
    'Return ONLY JSON: {"docType":"leave"|"finance","uprightImage":"A"|"B"|"C"|"D","confidence":0.99}'
  ].join('\n');

  const parts = [{ text: prompt }];
  labels.forEach((label, i) => {
    parts.push({ text: `Image ${label} (${angles[i]}°):` });
    parts.push({ inlineData: { mimeType: 'image/jpeg', data: thumbs[i] } });
  });

  let latestTrace = [];
  const parsed = await callGeminiJsonWithResilience({
    parts,
    apiKey,
    thinkingBudget: 0,
    thinkingLevel: 'MINIMAL',
    preferQuality: false,
    timeoutMs: 10000,
    hedgeDelayMs: 3500,
    models: GEMINI_ROUTER_MODELS,
    onTrace: (tr) => {
      latestTrace = tr;
      onTrace?.(tr);
    }
  });

  const parsedObj = Array.isArray(parsed) ? (parsed[0] || {}) : (parsed || {});
  const rawType = String(parsedObj?.docType || parsedObj?.detectedType || '').trim().toLowerCase();
  const docType = rawType === 'finance' ? 'finance' : 'leave';

  const pickIdx = labels.indexOf(String(parsedObj?.uprightImage || '').trim().toUpperCase());
  const rawDeg = Number(parsedObj?.rotateClockwiseDegrees) || 0;
  const degrees = pickIdx >= 0
    ? angles[pickIdx]
    : ([0, 90, 180, 270].includes(rawDeg) ? rawDeg : 0);
  const confidence = Number(parsedObj?.confidence) || 0.95;

  return { docType, degrees, confidence, error: null, attemptsTrace: latestTrace };
}

/**
 * 4-Thumbnail Upright Picker (kept for explicit upright check compatibility).
 */
export async function detectUprightRotationWithAI(dataUrl, apiKey = '') {
  const img = await loadImageElement(dataUrl);
  if (!img) return null;

  const angles = [0, 90, 180, 270];
  const labels = ['A', 'B', 'C', 'D'];
  let thumbs;
  try {
    thumbs = angles.map(a => makeRotatedThumbBase64(img, a, 256, 0.52));
  } catch {
    return null;
  }
  if (thumbs.some(t => !t)) return null;

  const instruction = [
    'The next 4 images (A, B, C, D) are the SAME Khmer document rotated by 4 angles.',
    'Pick the ONE image where the printed Khmer text lines run horizontally upright (header at TOP, readable normally).',
    'Return ONLY JSON: {"uprightImage":"A"|"B"|"C"|"D","confidence":0.95}'
  ].join('\n');

  const parts = [{ text: instruction }];
  labels.forEach((label, i) => {
    parts.push({ text: `Image ${label}:` });
    parts.push({ inlineData: { mimeType: 'image/jpeg', data: thumbs[i] } });
  });

  try {
    const parsed = await callGeminiJsonWithResilience({
      parts,
      apiKey,
      thinkingBudget: 0,
      thinkingLevel: 'MINIMAL',
      preferQuality: false,
      timeoutMs: 10000,
      hedgeDelayMs: 3500,
      models: GEMINI_ROUTER_MODELS
    });
    const parsedObj = Array.isArray(parsed) ? (parsed[0] || {}) : (parsed || {});
    const idx = labels.indexOf(String(parsedObj?.uprightImage || '').trim().toUpperCase());
    const confidence = Number(parsedObj?.confidence);
    if (idx >= 0 && (Number.isNaN(confidence) || confidence >= 0.5)) {
      return { degrees: angles[idx], confidence: Number.isNaN(confidence) ? 0.85 : confidence };
    }
  } catch (err) {
    console.warn('4-thumb orientation check failed:', err?.message || err);
  }
  return null;
}

/**
 * Offline local pixel heuristic for document type & sideways leave-slip orientation when no internet is available.
 */
async function classifyAndOrientOfflineHeuristic(dataUrl, docTypeHint = 'auto', fileName = '') {
  const unchanged = {
    dataUrl,
    base64: dataUrl ? dataUrl.split(',')[1] || '' : '',
    rotatedDegrees: 0,
    detectedDocType: docTypeHint === 'finance' ? 'finance' : 'leave',
    method: 'heuristic'
  };
  if (!dataUrl) return unchanged;

  const lowerName = String(fileName || '').toLowerCase();
  const nameSuggestsFinance = /receipt|invoice|bill|finance|expense|ប៉ុង|វិក្កយបត្រ|ចំណាយ/.test(lowerName);
  const nameSuggestsLeave = /leave|student|ច្បាប់|សមណសិស្ស/.test(lowerName);

  const img = await loadImageElement(dataUrl);
  if (!img) return unchanged;

  const m = computeDocumentLayoutMetrics(img);
  if (!m) return unchanged;

  let resolvedType = docTypeHint;
  if (!resolvedType || resolvedType === 'auto') {
    if (nameSuggestsFinance) {
      resolvedType = 'finance';
    } else if (nameSuggestsLeave) {
      resolvedType = 'leave';
    } else {
      // Receipts are commonly narrow vertical slips with strong table column lines (vertLineMod close to horizLineMod)
      const isNarrowPortrait = m.h > m.w * 1.18;
      const hasStrongVerticalGrid = m.vertLineMod > m.horizLineMod * 0.82 && !isSidewaysLayout(m);
      resolvedType = (isNarrowPortrait && hasStrongVerticalGrid) ? 'finance' : 'leave';
    }
  }

  if (resolvedType === 'finance') {
    return { ...unchanged, detectedDocType: 'finance' };
  }

  if (!isSidewaysLayout(m)) {
    return { ...unchanged, detectedDocType: 'leave' };
  }

  const scoreTopOnRight = (m.topRightE * 1.15 + m.bottomRightE * 0.75) - (m.topLeftE * 0.85);
  const scoreTopOnLeft = (m.bottomLeftE * 1.15 + m.topLeftE * 0.75) - (m.bottomRightE * 0.85);
  const degreesToRotate = scoreTopOnLeft > scoreTopOnRight * 1.6 && scoreTopOnLeft > 0 ? 90 : 270;
  const rotated = await rotateImageDataUrl(dataUrl, degreesToRotate);
  return {
    ...rotated,
    detectedDocType: 'leave',
    method: 'heuristic'
  };
}

/**
 * AUTO-ORIENT & PRE-CLASSIFY:
 * Rotates sideways/upside-down documents upright AND detects `detectedDocType` ('leave' | 'finance')
 * in ONE lightweight ~14 KB call so `processUploadedImage` can go straight into the isolated engine.
 */
export async function autoOrientDocumentImage(dataUrl, docTypeHint = 'auto', apiKey = '') {
  const noChange = (method, detectedDocType = docTypeHint, routerError = '') => ({
    dataUrl,
    base64: dataUrl ? dataUrl.split(',')[1] || '' : '',
    rotatedDegrees: 0,
    detectedDocType: detectedDocType === 'finance' ? 'finance' : (detectedDocType === 'leave' ? 'leave' : ''),
    routerError,
    method
  });
  if (!dataUrl) return noChange('none');
  if (docTypeHint === 'finance') return noChange('none', 'finance');

  const online = typeof navigator === 'undefined' ? true : navigator.onLine;
  let candidateKeys = getCandidateApiKeys(apiKey);
  if (online && candidateKeys.length <= 1) {
    await ensureCloudApiKeyPoolLoaded();
    candidateKeys = getCandidateApiKeys(apiKey);
  }
  const key = candidateKeys[0] || getStoredApiKey() || DEFAULT_GEMINI_KEYS[0] || '';

  if (online && key) {
    let routerTrace = [];
    try {
      const routed = await classifyAndOrientDocument(dataUrl, key, {
        onTrace: (tr) => { routerTrace = tr; }
      });
      const finalType = (docTypeHint === 'leave' || docTypeHint === 'finance')
        ? docTypeHint
        : routed.docType;
      console.log(`🧭 [One-Door Router] type=${finalType}, rotate=${routed.degrees}° (confidence ${routed.confidence})`);
      if (routed.degrees === 0 || finalType === 'finance' && routed.degrees === 0) {
        return { ...noChange('ai', finalType), routerTrace };
      }
      const rotated = await rotateImageDataUrl(dataUrl, routed.degrees);
      return {
        ...rotated,
        detectedDocType: finalType,
        routerError: '',
        routerTrace,
        method: 'ai'
      };
    } catch (err) {
      const khmerErr = formatKhmerScanError(err);
      console.warn('Router check failed, falling back to local heuristic:', khmerErr);
      const fallback = await classifyAndOrientOfflineHeuristic(dataUrl, docTypeHint);
      return { ...fallback, routerError: khmerErr, routerTrace: err?.attemptsTrace || routerTrace };
    }
  }

  return classifyAndOrientOfflineHeuristic(dataUrl, docTypeHint);
}

/**
 * MOBILE CAPTURE GUARD (on-device, ~0.08s):
 * Rejects pitch-black / covered-lens / empty frames immediately without wasting network calls.
 * When `docTypeHint === 'leave'`, applies the 2-format rule; when `'auto'`, never blindly rotates receipts 270°.
 */
export async function classifyMobileCapture(dataUrl, docTypeHint = 'auto') {
  const unchanged = (format, metrics = null) => ({
    dataUrl,
    base64: dataUrl ? dataUrl.split(',')[1] || '' : '',
    rotatedDegrees: 0,
    format,
    metrics
  });
  if (!dataUrl) return unchanged('unknown');
  if (docTypeHint === 'finance') return unchanged('finance_skip');

  const img = await loadImageElement(dataUrl);
  if (!img) return unchanged('unknown');

  const m = computeDocumentLayoutMetrics(img);
  if (!m) return unchanged('unknown');

  const roundedMetrics = {
    w: m.w,
    h: m.h,
    hMod: Math.round(m.horizLineMod),
    vMod: Math.round(m.vertLineMod),
    brightness: Math.round(m.meanLum),
    edge: Number(m.edgeFraction.toFixed(3))
  };

  if (m.meanLum < MOBILE_CAPTURE_MIN_BRIGHTNESS || m.edgeFraction < MOBILE_CAPTURE_MIN_EDGE_FRACTION) {
    if (docTypeHint === 'leave') {
      return unchanged('unknown', roundedMetrics);
    }
    if (m.meanLum < 30 || m.edgeFraction < 0.005) {
      return unchanged('unknown', roundedMetrics);
    }
    return unchanged('upright', roundedMetrics);
  }

  // Only auto-rotate 270° locally when explicitly in 'leave' mode or completely offline.
  // In 'auto' mode while online, `autoOrientDocumentImage` classifies 'leave' vs 'finance' cleanly first
  // so receipts with vertical table borders are NEVER falsely rotated sideways!
  const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
  if (docTypeHint === 'leave' || isOffline) {
    if (isSidewaysLayout(m)) {
      const rotated = await rotateImageDataUrl(dataUrl, 270, 1600);
      return { ...rotated, format: 'sideways_half', metrics: roundedMetrics };
    }
  }

  return unchanged('upright', roundedMetrics);
}

/**
 * Main Entry Point ("One Door -> Two 100% Isolated Rooms"):
 *  1. Resolves orientation + document type ('leave' vs 'finance')
 *  2. Checks Cross-Device AI Flywheel Ground-Truth Memory (with 1.2s cloud timeout guard)
 *  3. Compresses image cleanly (~90-120 KB) for fast 3G/4G transmission
 *  4. Dispatches EXCLUSIVELY to `runLeaveSlipOcrPipeline` OR `runFinanceReceiptOcrPipeline`
 */
export async function processUploadedImage(
  file,
  {
    docTypeHint = 'auto',
    resolvedDocType = '',
    preRouterError = '',
    preRouterTrace = [],
    preRouterMs = 0,
    preReadMs = 0,
    preCompressMs = 0,
    precomputedImageHash = '',
    preCompressed = false,
    apiKey = '',
    studentMaster = [],
    preOrientedDataUrl = '',
    skipOrientRetry = false,
    isMobileCapture = false,
    fastGuidedCapture = false,
    preCroppedHdZones = null,
    twoZoneCrops = null,
    prefetchedTrainingDataset = null,
    onStageChange = null,
    onOrientedPreview = null
  } = {}
) {
  setScanInProgress(true);
  const scanStartTime = Date.now();
  const timings = {
    readMs: preReadMs || 0,
    compressMs: preCompressMs || 0,
    routerMs: preRouterMs || 0,
    ocrMs: 0
  };
  let routerTrace = Array.isArray(preRouterTrace) ? [...preRouterTrace] : [];
  try {
  onStageChange?.(fastGuidedCapture ? 'ocr' : 'orient');

  const online = typeof navigator === 'undefined' ? true : navigator.onLine;
  if (online) {
    if (fastGuidedCapture) {
      ensureFreshCloudHealthLoaded(1500).catch(() => {});
    } else {
      await ensureFreshCloudHealthLoaded(1800);
    }
  }
  let candidateKeys = getCandidateApiKeys(apiKey);
  if (online && candidateKeys.length <= 1) {
    await ensureCloudApiKeyPoolLoaded();
    candidateKeys = getCandidateApiKeys(apiKey);
  }
  const effectiveApiKey = candidateKeys[0] || getStoredApiKey() || DEFAULT_GEMINI_KEYS[0] || '';
  let rawDataUrl = preOrientedDataUrl;
  let isAlreadyCompressed = Boolean(preCompressed);
  let targetEngine = (resolvedDocType === 'leave' || resolvedDocType === 'finance')
    ? resolvedDocType
    : ((docTypeHint === 'leave' || docTypeHint === 'finance') ? docTypeHint : '');
  let routerNetworkError = preRouterError || '';

  // Step 0: Read raw image + early camera compression (prevents 6-12MB phone photos from decoding 5x in RAM!)
  if (!rawDataUrl) {
    const tRead0 = Date.now();
    const { dataUrl: initialDataUrl } = await fileToBase64(file);
    timings.readMs += Date.now() - tRead0;
    let workingDataUrl = initialDataUrl;
    if ((file?.size || 0) > 350 * 1024) {
      const tComp0 = Date.now();
      const earlyCompressed = await compressImageForOCR(initialDataUrl, file?.size || 0, file?.type || 'image/jpeg');
      timings.compressMs += Date.now() - tComp0;
      if (earlyCompressed?.dataUrl) {
        workingDataUrl = earlyCompressed.dataUrl;
        isAlreadyCompressed = true;
      }
    }
    if (isMobileCapture) {
      const mobileCheck = await classifyMobileCapture(workingDataUrl, docTypeHint);
      if (mobileCheck.format === 'unknown') {
        const rejectMsg = docTypeHint === 'leave'
          ? 'ប្រព័ន្ធមិនស្គាល់ទម្រង់រូបនេះទេ (រូបងងឹត ព្រិល ឬមិនមែនជាក្រដាសច្បាប់)។ សូមថតម្ដងទៀតតាមទម្រង់ទី ១ ឬទី ២។'
          : 'ប្រព័ន្ធមិនអាចសម្គាល់ឯកសារបានទេ (រូបងងឹតខ្លាំង ឬព្រិលខ្លាំង)។ សូមថតឱ្យច្បាស់ម្ដងទៀត។';
        return {
          id: `scan-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          fileName: file.name,
          fileSize: file.size,
          imageHash: '',
          previewUrl: workingDataUrl,
          processingMode: 'unrecognized_format',
          unrecognizedFormat: true,
          unrecognizedReason: rejectMsg,
          timestamp: new Date().toISOString(),
          result: {
            detectedType: docTypeHint === 'finance' ? 'finance' : 'leave',
            unrecognizedFormat: true,
            unrecognizedReason: rejectMsg,
            leaveItems: [],
            financeItems: []
          }
        };
      }
      rawDataUrl = mobileCheck.dataUrl || workingDataUrl;
      if (mobileCheck.rotatedDegrees) {
        isAlreadyCompressed = false;
      }
    } else {
      rawDataUrl = workingDataUrl;
    }
  }

  // Step 1: Load Training Dataset & Check AI Flywheel Memory BEFORE calling Gemini Router!
  // Gives BOTH Mobile and PC instant 0-API-call hits on previously verified photos (no wasted 2-4s Router call!).
  let trainingDataset = Array.isArray(prefetchedTrainingDataset)
    ? prefetchedTrainingDataset
    : getStoredTrainingDataset();
  if (!fastGuidedCapture && !Array.isArray(prefetchedTrainingDataset) && typeof navigator !== 'undefined' && navigator.onLine) {
    try {
      const cloudMerged = await Promise.race([
        fetchTrainingFromCloud().catch(() => null),
        new Promise(resolve => setTimeout(() => resolve(null), 1200))
      ]);
      if (Array.isArray(cloudMerged) && cloudMerged.length > 0) {
        trainingDataset = cloudMerged;
      }
    } catch {
      // Keep local trainingDataset
    }
  }

  const tryResolveFromAiMemory = (hashToCheck, previewDataUrl) => {
    let matchedSample = matchByImageFingerprint(hashToCheck, trainingDataset);
    if (!matchedSample && file?.name && !isBareGenericCameraFilename(file.name) && Array.isArray(trainingDataset)) {
      const cleanTargetName = normalizeOriginalFilename(file.name)
        .toLowerCase()
        .replace(/\s*\(\d+\)\s*(?=\.[^.]+$|$)/, '')
        .trim();

      matchedSample = trainingDataset.find(s => {
        const sOrig = normalizeOriginalFilename(s.originalFileName || s.fileName || '')
          .toLowerCase()
          .replace(/\s*\(\d+\)\s*(?=\.[^.]+$|$)/, '')
          .trim();
        return sOrig && !isBareGenericCameraFilename(sOrig) && sOrig === cleanTargetName;
      }) || null;
    }

    if (!matchedSample || !matchedSample.groundTruth) {
      return null;
    }

    const gt = matchedSample.groundTruth;
    const isLeave = matchedSample.docType !== 'finance';
    const verifiedMatch = isLeave && gt.name
      ? matchStudentName(gt.name, studentMaster, gt.grade)
      : null;

    if (isLeave && (!verifiedMatch || verifiedMatch.confidence < 0.75)) {
      return null;
    }

    const fallbackOcrYr = String(new Date().getFullYear() >= 2026 ? new Date().getFullYear() : 2026);
    const fallbackOcrYrKh = fallbackOcrYr.replace(/[0-9]/g, d => '០១២៣៤៥៦៧៨៩'[Number(d)]);
    let cleanDate = String(gt.date || '').trim()
      .replace(/2024/g, fallbackOcrYr)
      .replace(/២០២៤/g, fallbackOcrYrKh);
    if (cleanDate.includes('ដល់') || cleanDate.includes('-') || cleanDate.toLowerCase().includes('to')) {
      const parts = cleanDate.split(/ដល់|-|\/to\//i);
      if (parts[0] && parts[0].trim().length >= 6) {
        cleanDate = parts[0].trim();
      }
    }
    const cleanReason = String(gt.reason || 'ការងារផ្ទាល់ខ្លួន').replace(/\s+/g, ' ').trim();

    return {
      id: `scan-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      fileName: file.name,
      fileSize: file.size,
      imageHash: hashToCheck,
      previewUrl: previewDataUrl,
      processingMode: 'ai_flywheel_memory',
      timestamp: new Date().toISOString(),
      result: {
        detectedType: isLeave ? 'leave' : 'finance',
        confidence: 1.0,
        isLearnedMemory: true,
        imageHash: hashToCheck,
        leaveItems: isLeave ? [{
          name: verifiedMatch.student.name,
          grade: verifiedMatch.student.grade || gt.grade || '២',
          reason: cleanReason,
          duration: gt.duration || '១ថ្ងៃ',
          date: cleanDate || new Date().toLocaleDateString('en-GB'),
          note: gt.note || ''
        }] : [],
        financeItems: !isLeave
          ? normalizeFinanceItems(Array.isArray(gt.items) ? gt.items : (Array.isArray(gt) ? gt : [gt]))
          : [],
        seller: !isLeave ? (gt.seller || '') : '',
        invoiceNo: !isLeave ? (gt.invoiceNo || '') : '',
        invoiceDate: !isLeave ? (gt.invoiceDate || '') : '',
        customer: !isLeave ? (gt.customer || '') : '',
        exchangeRate: !isLeave ? (Number(gt.exchangeRate) || 0) : 0,
        grandTotalKhr: !isLeave ? (Number(gt.grandTotalKhr) || 0) : 0,
        grandTotalUsd: !isLeave ? (Number(gt.grandTotalUsd) || 0) : 0,
        subtotal: !isLeave ? (Number(gt.subtotal) || 0) : 0,
        subtotalCurrency: !isLeave ? (gt.subtotalCurrency || 'USD') : ''
      }
    };
  };

  let imageHash = precomputedImageHash || (await computeImageFingerprint(rawDataUrl));
  const preRouterMemoryHit = tryResolveFromAiMemory(imageHash, rawDataUrl);
  if (preRouterMemoryHit) {
    return preRouterMemoryHit;
  }

  // Step 1.5: If docType is still 'auto' (not yet classified by caller), run the lightweight One-Door Router now
  let rotatedByRouter = false;
  if (!targetEngine) {
    const tRouter0 = Date.now();
    const oriented = await autoOrientDocumentImage(rawDataUrl, docTypeHint, effectiveApiKey);
    timings.routerMs += Date.now() - tRouter0;
    if (Array.isArray(oriented?.routerTrace) && oriented.routerTrace.length > 0) {
      routerTrace = oriented.routerTrace;
    }
    if (oriented?.dataUrl) {
      rawDataUrl = oriented.dataUrl;
      onOrientedPreview?.(rawDataUrl);
    }
    if (oriented?.rotatedDegrees) {
      rotatedByRouter = true;
      isAlreadyCompressed = false;
    }
    targetEngine = oriented?.detectedDocType === 'finance' ? 'finance' : 'leave';
    if (oriented?.routerError) {
      routerNetworkError = oriented.routerError;
    }
  } else if (!preOrientedDataUrl && targetEngine === 'leave' && !isMobileCapture) {
    const tRouter0 = Date.now();
    const oriented = await autoOrientDocumentImage(rawDataUrl, 'leave', effectiveApiKey);
    timings.routerMs += Date.now() - tRouter0;
    if (Array.isArray(oriented?.routerTrace) && oriented.routerTrace.length > 0) {
      routerTrace = oriented.routerTrace;
    }
    if (oriented?.dataUrl) {
      rawDataUrl = oriented.dataUrl;
      onOrientedPreview?.(rawDataUrl);
    }
    if (oriented?.rotatedDegrees) {
      rotatedByRouter = true;
      isAlreadyCompressed = false;
    }
    if (oriented?.routerError) {
      routerNetworkError = oriented.routerError;
    }
  }

  // If the router rotated the photo upright, recompute fingerprint once and re-check AI Memory before OCR
  if (rotatedByRouter) {
    imageHash = await computeImageFingerprint(rawDataUrl);
    const postRotateMemoryHit = tryResolveFromAiMemory(imageHash, rawDataUrl);
    if (postRotateMemoryHit) {
      return postRotateMemoryHit;
    }
  }

  // Step 2: Bandwidth-Smart Compression (~90-160 KB JPEG) — skips redundant re-encode when already compressed!
  const currentRawBytes = rawDataUrl
    ? Math.round(((rawDataUrl.split(',')[1] || '').length * 3) / 4)
    : (file?.size || 0);
  let base64;
  let dataUrl;
  let compressedMimeType;
  let compressedSize;

  if (isAlreadyCompressed && rawDataUrl && rawDataUrl.startsWith('data:image/jpeg')) {
    base64 = rawDataUrl.split(',')[1] || '';
    dataUrl = rawDataUrl;
    compressedMimeType = 'image/jpeg';
    compressedSize = currentRawBytes;
  } else {
    const tComp2 = Date.now();
    const compressed = await compressImageForOCR(rawDataUrl, currentRawBytes, 'image/jpeg');
    timings.compressMs += Date.now() - tComp2;
    base64 = compressed.base64;
    dataUrl = compressed.dataUrl;
    compressedMimeType = compressed.mimeType;
    compressedSize = compressed.compressedSize;
  }
  const effectiveCompressedDataUrl = dataUrl || rawDataUrl;

  // Fast-fail guard: if the lightweight router already timed out / failed on a dead connection,
  // return the right blank template immediately in Khmer instead of waiting a second full timeout!
  if (!effectiveApiKey) {
    const missingKeyMsg = 'មិនទាន់មាន AI Key — សូមបញ្ចូល AI Key ដើម្បីដំណើរការស្កេន';
    const blank = targetEngine === 'finance'
      ? createBlankFinanceResult(missingKeyMsg)
      : createBlankLeaveResult(missingKeyMsg);
    blank.imageHash = imageHash;
    return {
      id: `scan-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      fileName: file.name,
      fileSize: file.size,
      imageHash,
      previewUrl: dataUrl || rawDataUrl,
      processingMode: 'missing_api_key',
      timestamp: new Date().toISOString(),
      result: blank
    };
  }

  // Only abort early when the device is truly offline. A hiccup in the lightweight thumbnail router
  // (timeout / single 429 / transient drop) must never block the main OCR engine from running.
  const deviceOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  if (routerNetworkError && !deviceOffline) {
    console.warn('[Router] Thumbnail router failed, continuing with main OCR engine:', routerNetworkError);
    routerNetworkError = '';
  }

  if (routerNetworkError) {
    const fallbackType = (await classifyAndOrientOfflineHeuristic(rawDataUrl, docTypeHint, file?.name)).detectedDocType;
    const blank = fallbackType === 'finance'
      ? createBlankFinanceResult(routerNetworkError)
      : createBlankLeaveResult(routerNetworkError);
    blank.imageHash = imageHash;
    return {
      id: `scan-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      fileName: file.name,
      fileSize: file.size,
      imageHash,
      previewUrl: dataUrl || rawDataUrl,
      processingMode: 'offline_error',
      timestamp: new Date().toISOString(),
      result: blank
    };
  }

  // ============================================================================
  // Step 3: STRICT ISOLATED ENGINE DISPATCH (Zero Shared Logic!)
  // ============================================================================
  let processingMode;
  let extractionResult;
  let ocrTrace = [];
  let ocrErrorKind = '';
  let ocrRawError = '';
  const tOcr0 = Date.now();

  if (targetEngine === 'finance') {
    const finOut = await runFinanceReceiptOcrPipeline({
      base64,
      dataUrl: effectiveCompressedDataUrl,
      mimeType: compressedMimeType || 'image/jpeg',
      apiKey: effectiveApiKey,
      trainingDataset,
      skipCloudHealthWait: Boolean(fastGuidedCapture && isMobileCapture),
      onStageChange
    });
    timings.ocrMs = Date.now() - tOcr0;
    processingMode = finOut.processingMode;
    extractionResult = finOut.extractionResult;
    ocrTrace = finOut.attemptsTrace || [];
    ocrErrorKind = finOut.errorKind || '';
    ocrRawError = finOut.rawError || '';

    // If receipt was sideways/upside-down and not yet rotated, rotate once and re-run Finance Engine
    const finRotate = Number(extractionResult?.rotateClockwiseDegrees) || 0;
    if (!skipOrientRetry && processingMode === 'gemini_cloud' && [90, 180, 270].includes(finRotate)) {
      const fixed = await rotateImageDataUrl(effectiveCompressedDataUrl, finRotate);
      if (fixed?.dataUrl && fixed.rotatedDegrees) {
        return processUploadedImage(file, {
          docTypeHint: 'finance',
          resolvedDocType: 'finance',
          apiKey: effectiveApiKey,
          studentMaster,
          preOrientedDataUrl: fixed.dataUrl,
          skipOrientRetry: true,
          isMobileCapture,
          prefetchedTrainingDataset: trainingDataset,
          onStageChange
        });
      }
    }
  } else if (isMobileCapture && twoZoneCrops?.nameZoneBase64 && twoZoneCrops?.reasonZoneBase64) {
    const twoZoneOut = await runTwoZoneLeaveOcrPipeline({
      nameZoneBase64: twoZoneCrops.nameZoneBase64,
      reasonZoneBase64: twoZoneCrops.reasonZoneBase64,
      apiKey: effectiveApiKey,
      studentMaster,
      trainingDataset,
      onStageChange
    });
    timings.ocrMs = Date.now() - tOcr0;
    processingMode = twoZoneOut.processingMode;
    extractionResult = twoZoneOut.extractionResult;
    ocrTrace = twoZoneOut.attemptsTrace || [];
    ocrErrorKind = twoZoneOut.errorKind || '';
    ocrRawError = twoZoneOut.rawError || '';
  } else {
    const leaveOut = await runLeaveSlipOcrPipeline({
      base64,
      dataUrl: effectiveCompressedDataUrl,
      mimeType: compressedMimeType || 'image/jpeg',
      apiKey: effectiveApiKey,
      studentMaster,
      trainingDataset,
      fastGuidedLeave: Boolean(fastGuidedCapture && isMobileCapture),
      preCroppedHdZones: (isMobileCapture && preCroppedHdZones) ? preCroppedHdZones : null,
      onStageChange
    });
    timings.ocrMs = Date.now() - tOcr0;
    processingMode = leaveOut.processingMode;
    extractionResult = leaveOut.extractionResult;
    ocrTrace = leaveOut.attemptsTrace || [];
    ocrErrorKind = leaveOut.errorKind || '';
    ocrRawError = leaveOut.rawError || '';

    // Post-OCR orientation guard for Leave Slips (both Mobile and PC)
    let leaveRotate = Number(extractionResult?.rotateClockwiseDegrees) || 0;
    if (!skipOrientRetry && processingMode === 'gemini_cloud' && [90, 180, 270].includes(leaveRotate)) {
      if (leaveRotate === 90) {
        const imgCheck = await loadImageElement(effectiveCompressedDataUrl);
        const mCheck = imgCheck ? computeDocumentLayoutMetrics(imgCheck) : null;
        if (mCheck && isSidewaysLayout(mCheck)) {
          leaveRotate = 270;
        }
      }
      const fixed = await rotateImageDataUrl(effectiveCompressedDataUrl, leaveRotate);
      if (fixed?.dataUrl && fixed.rotatedDegrees) {
        return processUploadedImage(file, {
          docTypeHint: 'leave',
          resolvedDocType: 'leave',
          apiKey: effectiveApiKey,
          studentMaster,
          preOrientedDataUrl: fixed.dataUrl,
          skipOrientRetry: true,
          isMobileCapture: false,
          prefetchedTrainingDataset: trainingDataset,
          onStageChange
        });
      }
    }
  }

  // Silent Black-Box Telemetry: notify Owner Telegram ONLY on scan errors or slow scans (>= 18s)
  const totalElapsedMs = Date.now() - scanStartTime + (preReadMs || 0) + (preCompressMs || 0) + (preRouterMs || 0);
  const scanSucceeded = processingMode === 'gemini_cloud' && !extractionResult?.isOfflineNoScan;
  reportScanDiagnosticIfNeeded({
    ok: scanSucceeded,
    isMobile: isMobileCapture,
    fileName: file?.name || '',
    mimeType: file?.type || compressedMimeType || 'image/jpeg',
    originalBytes: file?.size || currentRawBytes,
    compressedBytes: compressedSize || currentRawBytes,
    docType: targetEngine,
    processingMode,
    totalMs: totalElapsedMs,
    timings,
    routerTrace,
    ocrTrace,
    errorKind: ocrErrorKind,
    userErrorMessage: extractionResult?.scanError || '',
    rawError: ocrRawError
  });

  extractionResult.imageHash = imageHash;
  extractionResult.initialOcrName = extractionResult.leaveItems?.[0]?.initialOcrName || '';

  return {
    id: `scan-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    fileName: file.name,
    fileSize: file.size,
    imageHash,
    previewUrl: effectiveCompressedDataUrl,
    processingMode,
    timestamp: new Date().toISOString(),
    result: extractionResult
  };
  } finally {
    setScanInProgress(false);
  }
}
