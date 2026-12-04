// Pure Document-Agnostic Image, Fingerprint & Network-Resilient Gemini Transport Layer
// Features:
//  - Dynamic 2-Pool Model + Key routing (auto-skips quarantined preview/GA models & broken keys)
//  - Hedged Parallel Racing (if Model #1 stalls > hedgeDelayMs, races Model #2 + Key #2 in parallel!)
//  - 100% Honest Khmer Error Classification (separates Offline / Network Drop vs Google AI Timeout / 503 / 429)
// Zero Leave-Slip rules and Zero Finance-Receipt rules live here.

import {
  DEFAULT_GEMINI_KEYS,
  getGeminiKeyPool,
  parseApiKeyList,
  ensureCloudApiKeyPoolLoaded
} from './storage';
import {
  CANDIDATE_GEMINI_MODELS,
  ensureFreshCloudHealthLoaded,
  getOrderedHealthyKeys,
  getOrderedHealthyModels,
  isKeyHealthyNow,
  maskApiKey,
  reportKeyRuntimeResult,
  reportModelRuntimeResult
} from './geminiKeyMonitor';
import { isWeakNetworkConnection } from './scanDiagnostics';

const sessionBadKeys = new Set();
const sessionRateLimitedKeys = new Map(); // `${model}:${key}` -> { ts: number, ttl: number }
const RATE_LIMIT_STORAGE_KEY = 'ann_klee_rate_limited_keys_v2';
const RATE_LIMIT_RPM_COOLDOWN_MS = 60 * 1000;
const RATE_LIMIT_DAILY_COOLDOWN_MS = 30 * 60 * 1000;

try {
  if (typeof sessionStorage !== 'undefined') {
    const raw = sessionStorage.getItem(RATE_LIMIT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const now = Date.now();
      Object.entries(parsed || {}).forEach(([k, entry]) => {
        const ts = typeof entry === 'number' ? entry : entry?.ts;
        const ttl = typeof entry === 'object' && entry?.ttl ? entry.ttl : RATE_LIMIT_RPM_COOLDOWN_MS;
        if (typeof ts === 'number' && (now - ts) < ttl) {
          sessionRateLimitedKeys.set(k, { ts, ttl });
        }
      });
    }
  }
} catch {
  // Ignore sessionStorage errors in private/restricted contexts
}

function markKeyRateLimited(model, key, errorBodyText = '') {
  const now = Date.now();
  const lower = String(errorBodyText || '').toLowerCase();
  const isDailyQuota =
    lower.includes('perday') ||
    lower.includes('per_day') ||
    /retry in \d+h/i.test(lower) ||
    /retry in [5-9]\dm/i.test(lower);
  const ttl = isDailyQuota ? RATE_LIMIT_DAILY_COOLDOWN_MS : RATE_LIMIT_RPM_COOLDOWN_MS;
  const compositeKey = `${model}:${key}`;
  sessionRateLimitedKeys.set(compositeKey, { ts: now, ttl });
  try {
    if (typeof sessionStorage !== 'undefined') {
      const obj = {};
      sessionRateLimitedKeys.forEach((val, k) => {
        if (val && typeof val.ts === 'number' && (now - val.ts) < (val.ttl || RATE_LIMIT_RPM_COOLDOWN_MS)) {
          obj[k] = val;
        }
      });
      sessionStorage.setItem(RATE_LIMIT_STORAGE_KEY, JSON.stringify(obj));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export const GEMINI_VISION_MODELS = CANDIDATE_GEMINI_MODELS;
export const GEMINI_ROUTER_MODELS = CANDIDATE_GEMINI_MODELS;

export function isKeyUsable(key, model = '') {
  if (!key || sessionBadKeys.has(key)) return false;
  if (!isKeyHealthyNow(key)) return false;
  if (model) {
    const entry = sessionRateLimitedKeys.get(`${model}:${key}`);
    if (entry && typeof entry.ts === 'number') {
      const ttl = entry.ttl || RATE_LIMIT_RPM_COOLDOWN_MS;
      if ((Date.now() - entry.ts) < ttl) {
        return false;
      }
    }
  }
  return true;
}

export function getCandidateApiKeys(explicitApiKey = '', targetModel = '') {
  const pool = getGeminiKeyPool();
  const explicitList = parseApiKeyList(explicitApiKey);
  const customFirst = explicitList.filter(k => !pool.includes(k));
  const merged = Array.from(new Set([
    ...customFirst,
    ...pool,
    ...explicitList,
    ...DEFAULT_GEMINI_KEYS
  ])).filter(k => k && !sessionBadKeys.has(k));

  const monitorOrdered = getOrderedHealthyKeys(merged);
  const primaryModel = targetModel || getOrderedHealthyModels({ preferQuality: true })[0] || GEMINI_VISION_MODELS[0];
  const readyKeys = monitorOrdered.filter(k => isKeyUsable(k, primaryModel));
  const coolingKeys = monitorOrdered.filter(k => !isKeyUsable(k, primaryModel));

  return [...readyKeys, ...coolingKeys];
}

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

function createStructuredScanError(kind, message) {
  const err = new Error(message);
  err.scanErrorKind = kind;
  return err;
}

/**
 * 100% Honest Khmer Error Translator:
 * Strictly separates genuine device Offline / Network Drops from Google AI Server Timeout / 503 / 429
 * so the user is NEVER misled into thinking their Wi-Fi/4G is broken when Google AI stalls!
 */
export function formatKhmerScanError(err) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'គ្មានសេវាអ៊ីនធឺណិត (Offline) — សូមភ្ជាប់ Wi-Fi ឬទិន្នន័យចល័ត រួចសាកល្បងម្ដងទៀត';
  }
  if (!err) {
    return 'ប្រព័ន្ធ Google AI កំពុងមមាញឹកបណ្ដោះអាសន្ន — សូមចុចស្កេនម្ដងទៀត';
  }

  const kind = err.scanErrorKind || '';
  if (kind === 'offline') {
    return 'គ្មានសេវាអ៊ីនធឺណិត (Offline) — សូមភ្ជាប់ Wi-Fi ឬទិន្នន័យចល័ត រួចសាកល្បងម្ដងទៀត';
  }
  if (kind === 'network') {
    return 'ការតភ្ជាប់អ៊ីនធឺណិតដាច់រអាក់រអួល — សូមពិនិត្យសេវាអ៊ីនធឺណិត រួចសាកល្បងម្ដងទៀត';
  }
  if (kind === 'ai_overloaded') {
    return 'ប្រព័ន្ធ Google AI កំពុងមមាញឹកខ្លាំង (Server 503) — សូមរង់ចាំបន្តិច រួចចុចស្កេនម្ដងទៀត';
  }
  if (kind === 'ai_quota') {
    return 'ប្រព័ន្ធ AI អស់កូតាបណ្ដោះអាសន្ន (429) — សូមរង់ចាំប្រមាណ ១ នាទី រួចចុចស្កេនម្ដងទៀត';
  }
  if (kind === 'ai_timeout') {
    return 'ប្រព័ន្ធ Google AI ឆ្លើយតបយឺតបណ្ដោះអាសន្ន (ផុតម៉ោងរង់ចាំ) — មិនមែនដាច់អ៊ីនធឺណិតទេ សូមចុចស្កេនម្ដងទៀត';
  }
  if (kind === 'ai_key') {
    return 'AI Key មិនត្រឹមត្រូវ ឬផុតកំណត់ — សូមពិនិត្យការកំណត់ AI Key';
  }

  // If already a clear Khmer message, preserve it as-is
  if (/[\u1780-\u17FF]/.test(String(err.message || ''))) {
    return String(err.message);
  }

  const msg = String(err.message || err || '').toLowerCase();
  const isAbort = err.name === 'AbortError' || msg.includes('aborted') || msg.includes('timeout');
  if (isAbort) {
    return 'ប្រព័ន្ធ Google AI ឆ្លើយតបយឺតបណ្ដោះអាសន្ន (ផុតម៉ោងរង់ចាំ) — មិនមែនដាច់អ៊ីនធឺណិតទេ សូមចុចស្កេនម្ដងទៀត';
  }
  if (msg.includes('failed to fetch') || msg.includes('network') || msg.includes('load failed')) {
    return 'ការតភ្ជាប់អ៊ីនធឺណិតដាច់រអាក់រអួល — សូមពិនិត្យសេវាអ៊ីនធឺណិត រួចសាកល្បងម្ដងទៀត';
  }
  if (msg.includes('503') || msg.includes('500') || msg.includes('overloaded') || msg.includes('high demand')) {
    return 'ប្រព័ន្ធ Google AI កំពុងមមាញឹកខ្លាំង (Server 503) — សូមរង់ចាំបន្តិច រួចចុចស្កេនម្ដងទៀត';
  }
  if (msg.includes('429') || msg.includes('quota') || msg.includes('rate')) {
    return 'ប្រព័ន្ធ AI អស់កូតាបណ្ដោះអាសន្ន (429) — សូមរង់ចាំប្រមាណ ១ នាទី រួចចុចស្កេនម្ដងទៀត';
  }
  if (msg.includes('401') || msg.includes('403') || msg.includes('api key')) {
    return 'AI Key មិនត្រឹមត្រូវ ឬផុតកំណត់ — សូមពិនិត្យការកំណត់ AI Key';
  }
  return 'មិនអាចស្កេនដោយ Google AI បានបណ្ដោះអាសន្ន — សូមចុចស្កេនម្ដងទៀត';
}

function unwrapTopLevelJsonEnvelope(parsed) {
  let current = parsed;
  while (Array.isArray(current) && current.length > 0) {
    const first = current[0];
    if (
      current.length === 1 &&
      first &&
      typeof first === 'object' &&
      !Array.isArray(first)
    ) {
      current = first;
    } else if (
      first &&
      typeof first === 'object' &&
      !Array.isArray(first) &&
      ('leaveItems' in first ||
        'financeItems' in first ||
        'detectedType' in first ||
        'docType' in first ||
        'uprightImage' in first)
    ) {
      current = first;
    } else {
      break;
    }
  }
  return current;
}

/**
 * Extract JSON payload from Gemini response parts, safely skipping internal `{ thought: true }` parts
 * and unwrapping top-level `[ {...} ]` array envelopes.
 */
function parseGeminiJsonCandidate(result) {
  const parts = result?.candidates?.[0]?.content?.parts || [];
  const nonThoughtText = parts
    .filter(p => !p?.thought && typeof p?.text === 'string')
    .map(p => p.text)
    .join('\n')
    .trim();
  const rawText = nonThoughtText || parts.map(p => p?.text || '').join('\n').trim();
  if (!rawText) {
    throw new Error('Empty Gemini response');
  }
  const cleaned = rawText.replace(/```json/gi, '').replace(/```/g, '').trim();
  try {
    return unwrapTopLevelJsonEnvelope(JSON.parse(cleaned));
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return unwrapTopLevelJsonEnvelope(JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)));
    }
    throw new Error('Invalid JSON from Gemini');
  }
}

function buildGenerationConfig(model, { thinkingBudget = 0, thinkingLevel = '', stripThinking = false } = {}) {
  const supportsThinking = !stripThinking && !model.includes('lite');
  if (!supportsThinking) {
    return {
      temperature: 0.0,
      responseMimeType: 'application/json'
    };
  }
  const supportsThinkingLevel = Boolean(thinkingLevel) && model === 'gemini-3-flash-preview';
  return {
    temperature: 0.0,
    responseMimeType: 'application/json',
    thinkingConfig: supportsThinkingLevel
      ? { thinkingLevel }
      : { thinkingBudget }
  };
}

/**
 * Execute one isolated Gemini Vision JSON attempt with clean external-cancel vs timeout distinction.
 * Never falsely quarantines a key when aborted by a faster hedged racer!
 */
async function executeSingleGeminiAttempt({
  model,
  activeKey,
  parts,
  thinkingBudget = 0,
  thinkingLevel = '',
  timeoutMs = 16000,
  cancelSignal = null,
  stripThinking = false
}) {
  const attemptStart = Date.now();
  const attemptCtrl = new AbortController();
  let timedOut = false;
  let cancelledByWinner = false;

  const onExternalCancel = () => {
    cancelledByWinner = true;
    attemptCtrl.abort();
  };

  if (cancelSignal?.aborted) {
    return { ok: false, kind: 'cancelled', model, key: activeKey, latencyMs: 0 };
  }
  cancelSignal?.addEventListener('abort', onExternalCancel, { once: true });

  const timeoutId = setTimeout(() => {
    timedOut = true;
    attemptCtrl.abort();
  }, timeoutMs);

  const generationConfig = buildGenerationConfig(model, {
    thinkingBudget,
    thinkingLevel,
    stripThinking
  });

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${activeKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: attemptCtrl.signal,
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig
        })
      }
    );

    const latencyMs = Date.now() - attemptStart;

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      const lowerErr = errText.toLowerCase();

      if (response.status === 429) {
        markKeyRateLimited(model, activeKey, errText);
        const isDailyQuota =
          lowerErr.includes('perday') ||
          lowerErr.includes('per_day') ||
          /retry in \d+h/i.test(lowerErr) ||
          /retry in [5-9]\dm/i.test(lowerErr);
        // Only quarantine the key GLOBALLY if 429 happens on a high-quota lite/non-preview model!
        // `gemini-3-flash-preview` has a tiny 20-RPD limit per key — exhausting it MUST NOT block
        // that same key from running 200 OK on `gemini-3.5-flash-lite`!
        if (model !== 'gemini-3-flash-preview') {
          reportKeyRuntimeResult(activeKey, {
            ok: false,
            kind: isDailyQuota ? 'daily_quota' : 'quota',
            statusCode: 429,
            latencyMs
          });
        }
        return { ok: false, kind: isDailyQuota ? 'daily_quota' : 'quota', statusCode: 429, model, key: activeKey, latencyMs };
      }

      if (response.status === 400 || response.status === 401 || response.status === 403) {
        const isKeyProblem =
          response.status === 401 ||
          response.status === 403 ||
          lowerErr.includes('api_key_invalid') ||
          lowerErr.includes('api key not valid') ||
          lowerErr.includes('key not valid') ||
          lowerErr.includes('api key expired');
        if (isKeyProblem) {
          sessionBadKeys.add(activeKey);
          reportKeyRuntimeResult(activeKey, {
            ok: false,
            kind: 'invalid',
            statusCode: response.status,
            latencyMs
          });
          return { ok: false, kind: 'invalid_key', statusCode: response.status, model, key: activeKey, latencyMs };
        }
        // Request-level 400 (e.g. model doesn't support thinkingConfig): retry once cleanly without thinkingConfig
        if (!stripThinking && generationConfig.thinkingConfig && !cancelSignal?.aborted) {
          console.warn(`⚠️ [400 Retry] ${model} rejected thinkingConfig → retrying cleanly without thinkingConfig...`);
          clearTimeout(timeoutId);
          cancelSignal?.removeEventListener('abort', onExternalCancel);
          return executeSingleGeminiAttempt({
            model,
            activeKey,
            parts,
            thinkingBudget: 0,
            thinkingLevel: '',
            timeoutMs: Math.max(6000, timeoutMs - latencyMs),
            cancelSignal,
            stripThinking: true
          });
        }
        return { ok: false, kind: 'bad_request', statusCode: response.status, model, key: activeKey, latencyMs };
      }

      if (response.status === 404) {
        reportModelRuntimeResult(model, {
          ok: false,
          kind: 'model_not_found',
          statusCode: 404
        });
        return { ok: false, kind: 'model_not_found', statusCode: 404, model, key: activeKey, latencyMs };
      }

      if (response.status === 503 || response.status >= 500) {
        // Server 503/500 is a MODEL overload — quarantine the Model, NEVER blame the innocent API key!
        reportModelRuntimeResult(model, {
          ok: false,
          kind: 'server_error',
          statusCode: response.status
        });
        return { ok: false, kind: 'server_error', statusCode: response.status, model, key: activeKey, latencyMs };
      }

      return { ok: false, kind: 'server_error', statusCode: response.status, model, key: activeKey, latencyMs };
    }

    const result = await response.json();
    const parsedOut = parseGeminiJsonCandidate(result);
    reportModelRuntimeResult(model, { ok: true, latencyMs });
    reportKeyRuntimeResult(activeKey, { ok: true, latencyMs });
    return { ok: true, data: parsedOut, model, key: activeKey, latencyMs };
  } catch (err) {
    const latencyMs = Date.now() - attemptStart;
    if (cancelledByWinner) {
      return { ok: false, kind: 'cancelled', model, key: activeKey, latencyMs };
    }
    const msg = String(err?.message || err || '').toLowerCase();
    const isAbort = timedOut || err?.name === 'AbortError' || msg.includes('aborted');
    if (isAbort) {
      // Model tail-latency hang — quarantine the Model so subsequent scans skip it, NEVER poison the innocent Key!
      reportModelRuntimeResult(model, {
        ok: false,
        kind: 'timeout',
        statusCode: 0
      });
      console.warn(`⏱️ [OCR Model Timeout] ${model} timed out after ${latencyMs}ms`);
      return { ok: false, kind: 'timeout', statusCode: 0, model, key: activeKey, latencyMs, error: err };
    }
    const isBadJson = err?.name === 'SyntaxError' || msg.includes('empty gemini response') || msg.includes('invalid json');
    if (isBadJson) {
      return { ok: false, kind: 'bad_json', statusCode: 200, model, key: activeKey, latencyMs, error: err };
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return { ok: false, kind: 'offline', statusCode: 0, model, key: activeKey, latencyMs, error: err };
    }
    return { ok: false, kind: 'network', statusCode: 0, model, key: activeKey, latencyMs, error: err };
  } finally {
    clearTimeout(timeoutId);
    cancelSignal?.removeEventListener('abort', onExternalCancel);
  }
}

function summarizeFailuresToStructuredError(failures = []) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return createStructuredScanError('offline', formatKhmerScanError({ scanErrorKind: 'offline' }));
  }
  const meaningful = failures.filter(f => f && f.kind !== 'cancelled');
  if (meaningful.length === 0) {
    return createStructuredScanError('ai_timeout', formatKhmerScanError({ scanErrorKind: 'ai_timeout' }));
  }
  const hasKind = (k) => meaningful.some(f => f.kind === k);
  const allKind = (k) => meaningful.every(f => f.kind === k);

  if (allKind('offline')) {
    return createStructuredScanError('offline', formatKhmerScanError({ scanErrorKind: 'offline' }));
  }
  if (allKind('network')) {
    return createStructuredScanError('network', formatKhmerScanError({ scanErrorKind: 'network' }));
  }
  if (allKind('invalid_key')) {
    return createStructuredScanError('ai_key', formatKhmerScanError({ scanErrorKind: 'ai_key' }));
  }
  if (allKind('quota') || allKind('daily_quota') || (hasKind('quota') && !hasKind('server_error') && !hasKind('timeout'))) {
    return createStructuredScanError('ai_quota', formatKhmerScanError({ scanErrorKind: 'ai_quota' }));
  }
  if (hasKind('server_error')) {
    return createStructuredScanError('ai_overloaded', formatKhmerScanError({ scanErrorKind: 'ai_overloaded' }));
  }
  if (hasKind('timeout')) {
    return createStructuredScanError('ai_timeout', formatKhmerScanError({ scanErrorKind: 'ai_timeout' }));
  }
  if (hasKind('network')) {
    return createStructuredScanError('network', formatKhmerScanError({ scanErrorKind: 'network' }));
  }
  return createStructuredScanError('ai_unknown', formatKhmerScanError({}));
}

/**
 * Dynamic 2-Pool + Hedged Parallel Racing Gemini Multimodal JSON Caller:
 *  1. Hydrates the 24/7 Server Caretaker's Model + Key Baskets from Supabase (0ms after first load).
 *  2. Picks the fastest verified Healthy Model + fastest Healthy Key (never hardcoded to 1 preview model!).
 *  3. Launches Attempt 1 at t=0. If it succeeds in 2–5s -> returns immediately (only 1 API call!).
 *  4. If Attempt 1 stalls past `hedgeDelayMs` (e.g. 6s Google tail-latency spike), launches Attempt 2
 *     on a DIFFERENT Healthy Model + DIFFERENT Healthy Key in parallel — first 200 OK wins and aborts the slow one!
 *  5. Fast errors (429 / 503 / 401 / 403 / 404) switch immediately with zero wasted waiting!
 */
export async function callGeminiJsonWithResilience({
  parts,
  apiKey = '',
  thinkingBudget = 0,
  thinkingLevel = '',
  preferQuality = true,
  timeoutMs = 16000,
  hedgeDelayMs = 6000,
  models = null,
  skipCloudHealthWait = false,
  onTrace = null
}) {
  // On congested 2G/3G/weak-4G mobile connections, give the first upload more breathing room
  // so we don't prematurely double-upload on top of a slow cellular uplink!
  const weakNet = isWeakNetworkConnection();
  const effectiveTimeoutMs = weakNet ? timeoutMs + 5000 : timeoutMs;
  const effectiveHedgeDelayMs = weakNet ? hedgeDelayMs + 3000 : hedgeDelayMs;

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw createStructuredScanError('offline', formatKhmerScanError({ scanErrorKind: 'offline' }));
  }

  // Ensure brand-new devices immediately see the 24/7 Server Caretaker's Healthy Models & Keys
  // (Mobile guided fast-path pre-warms in camera modal and refreshes non-blocking for 0ms wait!)
  if (skipCloudHealthWait) {
    ensureFreshCloudHealthLoaded(1500).catch(() => {});
  } else {
    await ensureFreshCloudHealthLoaded(1800);
  }

  const orderedModels = getOrderedHealthyModels({
    preferQuality,
    candidates: Array.isArray(models) && models.length > 0 ? models : CANDIDATE_GEMINI_MODELS
  });

  let candidateKeys = getCandidateApiKeys(apiKey, orderedModels[0]);
  if (candidateKeys.length <= 1 && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
    const hydratedPool = await ensureCloudApiKeyPoolLoaded();
    if (hydratedPool.length > 0) {
      candidateKeys = getCandidateApiKeys(apiKey, orderedModels[0]);
    }
  }
  if (candidateKeys.length === 0) {
    throw createStructuredScanError('ai_key', 'មិនទាន់មាន AI Key — សូមបញ្ចូល AI Key ដើម្បីដំណើរការស្កេន');
  }

  const failures = [];
  const attemptsTrace = [];
  const pushTrace = (res) => {
    if (!res) return;
    attemptsTrace.push({
      model: res.model,
      keyMasked: maskApiKey(res.key),
      ok: Boolean(res.ok),
      kind: res.ok ? 'ok' : (res.kind || 'err'),
      statusCode: Number(res.statusCode) || (res.ok ? 200 : 0),
      latencyMs: Number(res.latencyMs) || 0,
      rawError: res.error?.message || ''
    });
    try {
      onTrace?.(attemptsTrace);
    } catch {
      // ignore trace callback errors
    }
  };
  const usedPairs = new Set();
  const blockedModelsThisCall = new Set();
  const blockedKeysThisCall = new Set();

  const pickNextPair = ({ excludeModels = new Set(), excludeKeys = new Set() } = {}) => {
    const freshModels = getOrderedHealthyModels({
      preferQuality,
      candidates: Array.isArray(models) && models.length > 0 ? models : CANDIDATE_GEMINI_MODELS
    }).filter(m => !blockedModelsThisCall.has(m));

    const modelChoices = freshModels.length > 0 ? freshModels : orderedModels;
    const keyChoices = candidateKeys.filter(k => !sessionBadKeys.has(k) && !blockedKeysThisCall.has(k));
    const usableKeys = keyChoices.length > 0 ? keyChoices : candidateKeys;

    // 1st priority: distinct healthy model + distinct healthy key
    for (const m of modelChoices) {
      if (excludeModels.has(m)) continue;
      for (const k of usableKeys) {
        if (excludeKeys.has(k)) continue;
        if (!isKeyUsable(k, m)) continue;
        const pairId = `${m}::${k}`;
        if (!usedPairs.has(pairId)) {
          usedPairs.add(pairId);
          return { model: m, key: k };
        }
      }
    }
    // 2nd priority: any distinct healthy model with any un-tried key
    for (const m of modelChoices) {
      if (excludeModels.has(m)) continue;
      for (const k of usableKeys) {
        const pairId = `${m}::${k}`;
        if (!usedPairs.has(pairId)) {
          usedPairs.add(pairId);
          return { model: m, key: k };
        }
      }
    }
    // 3rd priority: same model with a different healthy key
    for (const m of modelChoices) {
      for (const k of usableKeys) {
        if (excludeKeys.has(k)) continue;
        const pairId = `${m}::${k}`;
        if (!usedPairs.has(pairId)) {
          usedPairs.add(pairId);
          return { model: m, key: k };
        }
      }
    }
    return null;
  };

  const recordOutcomeFailure = (res) => {
    if (!res || res.ok || res.kind === 'cancelled') return;
    failures.push(res);
    if (res.kind === 'invalid_key') {
      blockedKeysThisCall.add(res.key);
    } else if ((res.kind === 'quota' || res.kind === 'daily_quota') && res.model !== 'gemini-3-flash-preview') {
      blockedKeysThisCall.add(res.key);
    } else if (res.kind === 'server_error' || res.kind === 'model_not_found' || res.kind === 'timeout') {
      blockedModelsThisCall.add(res.model);
    }
  };

  // =========================================================================
  // WAVE 1: PRIMARY ATTEMPT + HEDGED PARALLEL RACER (at t = hedgeDelayMs)
  // =========================================================================
  let fastSkipCount = 0;
  const MAX_FAST_SKIPS = 4;

  while (fastSkipCount <= MAX_FAST_SKIPS) {
    const pair1 = pickNextPair();
    if (!pair1) break;

    const raceCtrl = new AbortController();
    let hedgeTimerId = null;
    let p2Promise = null;
    let p2Started = false;
    let p1Settled = false;

    const p1Promise = executeSingleGeminiAttempt({
      model: pair1.model,
      activeKey: pair1.key,
      parts,
      thinkingBudget,
      thinkingLevel,
      timeoutMs: effectiveTimeoutMs,
      cancelSignal: raceCtrl.signal
    }).then(res => {
      p1Settled = true;
      pushTrace(res);
      return res;
    });

    const launchHedge = () => {
      if (p1Settled || p2Started || raceCtrl.signal.aborted) return null;
      const pair2 = pickNextPair({
        excludeModels: new Set([pair1.model]),
        excludeKeys: new Set([pair1.key])
      });
      if (!pair2) return null;
      p2Started = true;
      console.warn(`⚡ [Hedged Race] ${pair1.model} > ${effectiveHedgeDelayMs}ms → racing ${pair2.model} in parallel...`);
      p2Promise = executeSingleGeminiAttempt({
        model: pair2.model,
        activeKey: pair2.key,
        parts,
        thinkingBudget,
        thinkingLevel,
        timeoutMs: effectiveTimeoutMs,
        cancelSignal: raceCtrl.signal
      }).then(res => {
        pushTrace(res);
        return res;
      });
      return p2Promise;
    };

    const hedgeTrigger = new Promise(resolve => {
      hedgeTimerId = setTimeout(() => resolve('HEDGE_NOW'), effectiveHedgeDelayMs);
    });

    const firstEvent = await Promise.race([
      p1Promise.then(res => ({ type: 'P1', res })),
      hedgeTrigger.then(() => ({ type: 'HEDGE' }))
    ]);
    clearTimeout(hedgeTimerId);

    // Case 1: Primary attempt finished BEFORE hedgeDelayMs!
    if (firstEvent.type === 'P1') {
      const r1 = firstEvent.res;
      if (r1.ok) {
        return r1.data;
      }
      recordOutcomeFailure(r1);
      // Fast network packet drop: brief 350ms pause and retry once
      if (r1.kind === 'network' && fastSkipCount === 0 && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
        fastSkipCount++;
        await sleep(350);
        continue;
      }
      // Fast server/key error (429 / 503 / 401 / 403 / 404 / bad_json): immediately switch to next healthy pair!
      if (['quota', 'daily_quota', 'invalid_key', 'server_error', 'model_not_found', 'bad_json'].includes(r1.kind)) {
        fastSkipCount++;
        continue;
      }
      break;
    }

    // Case 2: Primary exceeded hedgeDelayMs → race Primary + Hedge in parallel!
    const hedged = launchHedge();
    if (!hedged) {
      const r1 = await p1Promise;
      if (r1.ok) return r1.data;
      recordOutcomeFailure(r1);
      break;
    }

    // Wait for whichever of p1 / p2 succeeds FIRST (if one fails early, still let the other finish!)
    const winner = await new Promise(resolve => {
      let remaining = 2;
      let settled = false;
      const results = [];

      const onOne = (res) => {
        if (settled) return;
        results.push(res);
        if (res.ok) {
          settled = true;
          raceCtrl.abort(); // Cancel the slower sibling cleanly!
          resolve({ ok: true, winner: res, results });
          return;
        }
        remaining -= 1;
        if (remaining <= 0) {
          settled = true;
          resolve({ ok: false, results });
        }
      };

      p1Promise.then(onOne);
      p2Promise.then(onOne);
    });

    if (winner.ok) {
      return winner.winner.data;
    }

    winner.results.forEach(recordOutcomeFailure);

    // If the hedged backup failed fast on 429/503/404 (not timeout), give 1 final clean fallback attempt
    const canQuickRetry = winner.results.some(r =>
      ['quota', 'daily_quota', 'invalid_key', 'server_error', 'model_not_found', 'bad_json'].includes(r.kind)
    );
    if (canQuickRetry && fastSkipCount < 2) {
      const pair3 = pickNextPair();
      if (pair3) {
        const r3 = await executeSingleGeminiAttempt({
          model: pair3.model,
          activeKey: pair3.key,
          parts,
          thinkingBudget,
          thinkingLevel,
          timeoutMs: Math.min(12000, effectiveTimeoutMs)
        });
        pushTrace(r3);
        if (r3.ok) return r3.data;
        recordOutcomeFailure(r3);
      }
    }
    break;
  }

  const finalErr = summarizeFailuresToStructuredError(failures);
  finalErr.attemptsTrace = attemptsTrace;
  throw finalErr;
}

/**
 * Convert browser File or Blob to base64 string + dataUrl
 */
export function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const resultStr = String(reader.result || '');
      const base64String = resultStr.split(',')[1] || '';
      resolve({ base64: base64String, dataUrl: resultStr });
    };
    reader.onerror = (error) => reject(error);
    reader.readAsDataURL(file);
  });
}

export function loadImageElement(dataUrl) {
  return new Promise((resolve) => {
    if (!dataUrl) return resolve(null);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

export async function getImageDimensions(dataUrl) {
  const img = await loadImageElement(dataUrl);
  if (!img) return { width: 0, height: 0 };
  return { width: img.naturalWidth || img.width, height: img.naturalHeight || img.height };
}

/**
 * Rotate a dataUrl image by 90, 180, or 270 degrees clockwise on an HTML5 Canvas.
 */
export async function rotateImageDataUrl(dataUrl, degreesClockwise = 0, maxEdge = 1500) {
  const normDeg = ((degreesClockwise % 360) + 360) % 360;
  if (!dataUrl || normDeg === 0) {
    const base64 = dataUrl ? dataUrl.split(',')[1] || '' : '';
    return { dataUrl, base64, rotatedDegrees: 0 };
  }

  const img = await loadImageElement(dataUrl);
  if (!img) {
    return { dataUrl, base64: dataUrl.split(',')[1] || '', rotatedDegrees: 0 };
  }

  try {
    const rawW = img.naturalWidth || img.width;
    const rawH = img.naturalHeight || img.height;
    if (!rawW || !rawH) {
      return { dataUrl, base64: dataUrl.split(',')[1] || '', rotatedDegrees: 0 };
    }

    const longEdge = Math.max(rawW, rawH);
    const scale = (maxEdge && longEdge > maxEdge) ? (maxEdge / longEdge) : 1;
    const w = Math.max(1, Math.round(rawW * scale));
    const h = Math.max(1, Math.round(rawH * scale));

    const swapDims = normDeg === 90 || normDeg === 270;
    const canvas = document.createElement('canvas');
    canvas.width = swapDims ? h : w;
    canvas.height = swapDims ? w : h;

    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((normDeg * Math.PI) / 180);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);

    const outW = canvas.width;
    const outH = canvas.height;
    const rotatedDataUrl = canvas.toDataURL('image/jpeg', 0.80);
    canvas.width = 0;
    canvas.height = 0;
    const rotatedBase64 = rotatedDataUrl.split(',')[1] || '';
    if (!rotatedBase64 || rotatedBase64.length < 100) {
      return { dataUrl, base64: dataUrl.split(',')[1] || '', rotatedDegrees: 0 };
    }
    return {
      dataUrl: rotatedDataUrl,
      base64: rotatedBase64,
      width: outW,
      height: outH,
      rotatedDegrees: normDeg
    };
  } catch (e) {
    console.warn('Image rotation failed:', e);
    return { dataUrl, base64: dataUrl.split(',')[1] || '', rotatedDegrees: 0 };
  }
}

/**
 * Build a lightweight JPEG thumbnail rotated by `degreesClockwise`.
 */
export function makeRotatedThumbBase64(img, degreesClockwise = 0, maxEdge = 320, quality = 0.54) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const scale = Math.min(1, maxEdge / Math.max(w, h));
  const tw = Math.max(1, Math.round(w * scale));
  const th = Math.max(1, Math.round(h * scale));
  const swap = degreesClockwise === 90 || degreesClockwise === 270;

  const canvas = document.createElement('canvas');
  canvas.width = swap ? th : tw;
  canvas.height = swap ? tw : th;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((degreesClockwise * Math.PI) / 180);
  ctx.drawImage(img, -tw / 2, -th / 2, tw, th);
  const out = canvas.toDataURL('image/jpeg', quality).split(',')[1] || '';
  canvas.width = 0;
  canvas.height = 0;
  return out;
}

/**
 * Bandwidth-Smart Image Compressor — Preserves crisp Khmer cursive strokes while trimming heavy camera JPEG bloat
 * (~40% lighter than previous 1440px/0.80 setting so 4G mobile uploads finish much faster).
 */
export async function compressImageForOCR(dataUrl, originalFileSizeBytes = 0, mimeType = 'image/jpeg') {
  const MAX_LONG_EDGE = 1280;
  const QUALITY = 0.76;
  const SIZE_THRESHOLD_BYTES = 180 * 1024;

  const img = await loadImageElement(dataUrl);
  if (!img) {
    const base64 = dataUrl ? dataUrl.split(',')[1] || '' : '';
    return {
      base64,
      dataUrl,
      mimeType,
      wasCompressed: false,
      originalSize: originalFileSizeBytes,
      compressedSize: originalFileSizeBytes
    };
  }

  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const longEdge = Math.max(w, h);
  const currentBase64 = dataUrl.split(',')[1] || '';
  const estimatedBytes = originalFileSizeBytes || Math.round((currentBase64.length * 3) / 4);

  if (longEdge <= MAX_LONG_EDGE && estimatedBytes <= SIZE_THRESHOLD_BYTES && mimeType === 'image/jpeg') {
    return {
      base64: currentBase64,
      dataUrl,
      mimeType: 'image/jpeg',
      wasCompressed: false,
      originalSize: estimatedBytes,
      compressedSize: estimatedBytes
    };
  }

  let targetW = w;
  let targetH = h;
  if (longEdge > MAX_LONG_EDGE) {
    const ratio = MAX_LONG_EDGE / longEdge;
    targetW = Math.max(1, Math.round(w * ratio));
    targetH = Math.max(1, Math.round(h * ratio));
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const compressedDataUrl = canvas.toDataURL('image/jpeg', QUALITY);
  canvas.width = 0;
  canvas.height = 0;
  const compressedBase64 = compressedDataUrl.split(',')[1] || '';
  const compressedSize = Math.round((compressedBase64.length * 3) / 4);

  if (longEdge <= MAX_LONG_EDGE && compressedSize >= estimatedBytes && mimeType === 'image/jpeg') {
    return {
      base64: currentBase64,
      dataUrl,
      mimeType: 'image/jpeg',
      wasCompressed: false,
      originalSize: estimatedBytes,
      compressedSize: estimatedBytes
    };
  }

  return {
    base64: compressedBase64,
    dataUrl: compressedDataUrl,
    mimeType: 'image/jpeg',
    wasCompressed: true,
    originalSize: estimatedBytes,
    compressedSize
  };
}

/**
 * Downsampled 240x240 pixel layout metrics for instant local blank-frame & orientation heuristics.
 */
export function computeDocumentLayoutMetrics(img) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return null;

  const S = 240;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, S, S);
  const pixels = ctx.getImageData(0, 0, S, S).data;
  canvas.width = 0;
  canvas.height = 0;

  const lum = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) {
    const p = i * 4;
    lum[i] = pixels[p] * 0.299 + pixels[p + 1] * 0.587 + pixels[p + 2] * 0.114;
  }

  const start = Math.round(S * 0.12);
  const end = Math.round(S * 0.88);
  const span = end - start;

  const rowAvg = new Float32Array(S);
  const colAvg = new Float32Array(S);
  let lumSum = 0;
  for (let y = start; y < end; y++) {
    let rSum = 0;
    for (let x = start; x < end; x++) {
      rSum += lum[y * S + x];
    }
    rowAvg[y] = rSum / span;
    lumSum += rSum;
  }
  for (let x = start; x < end; x++) {
    let cSum = 0;
    for (let y = start; y < end; y++) {
      cSum += lum[y * S + x];
    }
    colAvg[x] = cSum / span;
  }

  let horizLineMod = 0;
  let vertLineMod = 0;
  for (let i = start + 1; i < end; i++) {
    horizLineMod += Math.abs(rowAvg[i] - rowAvg[i - 1]);
    vertLineMod += Math.abs(colAvg[i] - colAvg[i - 1]);
  }

  const quadEnergy = (x0, x1, y0, y1) => {
    let energy = 0;
    for (let y = y0 + 1; y < y1; y++) {
      for (let x = x0 + 1; x < x1; x++) {
        const idx = y * S + x;
        const dx = Math.abs(lum[idx] - lum[idx - 1]);
        const dy = Math.abs(lum[idx] - lum[idx - S]);
        if (dx + dy > 22) {
          energy += dx + dy;
        }
      }
    }
    return energy;
  };

  let strongEdges = 0;
  let edgeSamples = 0;
  for (let y = start + 1; y < end; y++) {
    for (let x = start + 1; x < end; x++) {
      const idx = y * S + x;
      const dx = Math.abs(lum[idx] - lum[idx - 1]);
      const dy = Math.abs(lum[idx] - lum[idx - S]);
      if (dx + dy > 22) strongEdges++;
      edgeSamples++;
    }
  }

  return {
    w,
    h,
    horizLineMod,
    vertLineMod,
    topLeftE: quadEnergy(20, 110, 20, 110),
    topRightE: quadEnergy(130, 220, 20, 110),
    bottomLeftE: quadEnergy(20, 110, 130, 220),
    bottomRightE: quadEnergy(130, 220, 130, 220),
    meanLum: lumSum / (span * span),
    edgeFraction: edgeSamples ? strongEdges / edgeSamples : 0
  };
}

export function isSidewaysLayout(m) {
  if (!m) return false;
  const isPortraitFrame = m.h > m.w * 1.05;
  if (!isPortraitFrame) return false;
  const rightSideEnergy = (m.topRightE || 0) + (m.bottomRightE || 0);
  const leftSideEnergy = (m.topLeftE || 0) + (m.bottomLeftE || 0);
  const hasStrongRightHeader = rightSideEnergy > leftSideEnergy * 1.15;
  const stronglyVerticalText = m.vertLineMod > m.horizLineMod * 1.25;
  return stronglyVerticalText && hasStrongRightHeader;
}

/**
 * 512-bit Perceptual Visual Fingerprint (dHash) for Cross-Device AI Flywheel Recognition.
 */
export async function computeImageFingerprint(dataUrl) {
  const img = await loadImageElement(dataUrl);
  if (!img) return '';
  try {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return '';

    const computeRegionDHash = (sx, sy, sw, sh) => {
      const canvas = document.createElement('canvas');
      canvas.width = 17;
      canvas.height = 16;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, 17, 16);
      const pixels = ctx.getImageData(0, 0, 17, 16).data;
      canvas.width = 0;
      canvas.height = 0;

      let hex = '';
      let nibble = 0;
      let bitCount = 0;

      for (let row = 0; row < 16; row++) {
        for (let col = 0; col < 16; col++) {
          const idx1 = (row * 17 + col) * 4;
          const idx2 = (row * 17 + col + 1) * 4;
          const lum1 = pixels[idx1] * 0.299 + pixels[idx1 + 1] * 0.587 + pixels[idx1 + 2] * 0.114;
          const lum2 = pixels[idx2] * 0.299 + pixels[idx2 + 1] * 0.587 + pixels[idx2 + 2] * 0.114;
          nibble = (nibble << 1) | (lum1 > lum2 ? 1 : 0);
          bitCount++;
          if (bitCount === 4) {
            hex += nibble.toString(16);
            nibble = 0;
            bitCount = 0;
          }
        }
      }
      return hex;
    };

    const fullHash = computeRegionDHash(0, 0, w, h);
    const centerHash = computeRegionDHash(
      Math.round(w * 0.15),
      Math.round(h * 0.20),
      Math.max(1, Math.round(w * 0.70)),
      Math.max(1, Math.round(h * 0.55))
    );
    const aspect = Math.round((w / h) * 100);
    return `${fullHash}:${centerHash}:${aspect}`;
  } catch (e) {
    console.warn('Fingerprint computation error:', e);
    return '';
  }
}

function hexHammingDistance(hex1, hex2) {
  if (!hex1 || !hex2 || hex1.length !== hex2.length) return 999;
  const popcount = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4];
  let dist = 0;
  for (let i = 0; i < hex1.length; i++) {
    const v1 = parseInt(hex1[i], 16);
    const v2 = parseInt(hex2[i], 16);
    if (Number.isNaN(v1) || Number.isNaN(v2)) return 999;
    dist += popcount[v1 ^ v2];
  }
  return dist;
}

export function matchByImageFingerprint(targetHash, trainingDataset = []) {
  if (!targetHash || !Array.isArray(trainingDataset) || trainingDataset.length === 0) return null;
  const [tFull, tCenter, tAspectStr] = targetHash.split(':');
  const tAspect = Number(tAspectStr) || 0;
  if (!tFull || !tCenter) return null;

  let bestSample = null;
  let bestScore = 999;

  for (const s of trainingDataset) {
    if (!s?.imageHash || !s?.groundTruth) continue;
    if (s.imageHash === targetHash) {
      return s;
    }
    const [sFull, sCenter, sAspectStr] = String(s.imageHash).split(':');
    const sAspect = Number(sAspectStr) || 0;
    if (!sFull || !sCenter) continue;
    if (tAspect && sAspect && Math.abs(tAspect - sAspect) > 5) continue;

    const fullDist = hexHammingDistance(tFull, sFull);
    const centerDist = hexHammingDistance(tCenter, sCenter);
    const totalDist = fullDist + centerDist;

    if (fullDist <= 16 && centerDist <= 16 && totalDist < bestScore) {
      bestScore = totalDist;
      bestSample = s;
    }
  }

  return bestSample;
}
