// 24/7 Cloud-Shared 2-Level "Fruit Caretaker" Health Monitor (Models + API Keys):
//   Level 1 — Model Baskets:
//     Pool 1 (🟢 Healthy Models):    Verified 200 OK multimodal models sorted fastest-first.
//     Pool 2 (🔒 Quarantined Models): 503 / Timeout / 404 models — automatically isolated so scans
//                                     NEVER loop on a broken model (preview OR GA)!
//   Level 2 — API Key Baskets:
//     Pool 1 (🟢 Healthy Keys):      Verified 200 OK keys sorted fastest-first (round-robin balanced).
//     Pool 2 (🔒 Quarantined Keys):  429 / 401 / 403 / failed keys — locked away until a real 200 OK probe!
//
// Synced with 24/7 server endpoint `/api/key-health` via Supabase (`app_state` id='gemini_key_health').
// Never stores raw API keys in Supabase (non-reversible fingerprint + masked label only).

import { supabase } from './supabaseClient';
import {
  getGeminiKeyPool,
  parseApiKeyList,
  ensureCloudApiKeyPoolLoaded
} from './storage';
import { DEFAULT_TELEGRAM_CONFIG, getTelegramConfig } from './telegramService';

export const ADMIN_ALERT_CHAT_ID = '1379643928';
export const HEALTH_MONITOR_MODEL = 'gemini-3.5-flash-lite';

export const CANDIDATE_GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3-flash-preview',
  'gemini-3.5-flash',
  'gemini-3.6-flash',
  'gemini-3.7-flash',
  'gemini-3.8-flash'
];

// Valid 1x1 PNG (67 bytes) to test REAL multimodal vision endpoints during model health checks
const TINY_PROBE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==';

const HEALTH_CLOUD_ROW_ID = 'gemini_key_health';
const HEALTH_STORAGE_KEY = 'ann_klee_gemini_key_health_v3';
const HEALTH_CHECK_TTL_MS = 10 * 60 * 1000; // 10 minutes shared cloud TTL (matches 10-min /api/key-health Cron)
const QUARANTINE_PROBE_INTERVAL_MS = 3 * 60 * 1000; // 3 minutes Auto-Heal check for quarantined items
const ALERT_COOLDOWN_MS = 60 * 60 * 1000; // Max 1 Telegram failure alert per key per hour
const RPM_HEAL_WAIT_MS = 65 * 1000; // 65s wait before auto-heal probe on 429 RPM
const DAILY_QUOTA_HEAL_WAIT_MS = 30 * 60 * 1000; // 30m wait before re-probing daily quota 429
const TRANSIENT_FIRST_HEAL_WAIT_MS = 20 * 1000; // 20s wait on first transient failure
const TRANSIENT_REPEAT_HEAL_WAIT_MS = 2 * 60 * 1000; // 2m wait between repeated quarantine probes
const MODEL_QUARANTINE_REPROBE_MS = 90 * 1000; // 90s before re-testing a quarantined model
const FAST_KEY_LATENCY_THRESHOLD_MS = 4000; // Keys <= 4s get top priority over slower keys
const LITE_QUALITY_PENALTY_MS = 0; // Pure fastest-first: 1.9s gemini-3.5-flash-lite beats slow 11s preview!

const healthStore = {
  checkedAt: 0,
  source: 'browser', // 'server_24x7' | 'browser'
  activeModel: HEALTH_MONITOR_MODEL,
  isChecking: false,
  isHealingQuarantine: false,
  models: {}, // modelName -> { model, status, latencyMs, statusCode, errorDetail, consecutiveFailures, nextHealProbeAt, lastCheckedAt }
  keys: {} // keyId -> { masked, status, latencyMs, errorDetail, statusCode, isDailyQuota, nextHealProbeAt, consecutiveFailures, lastCheckedAt, lastAlertedAt, alertedDown }
};

const listeners = new Set();
const scheduledHealTimers = new Map();
let roundRobinCursor = 0;
let healthyTimerId = null;
let quarantineTimerId = null;
let inflightFullCheck = null;
let inflightQuarantineHeal = null;
let inflightCloudHydration = null;
let cloudHydratedOnce = false;
let lastCloudHydrationAttemptAt = 0;
let lastCloudHydrationWaitedAt = 0;
let cloudSyncDebounceTimer = null;
let activeScanCount = 0;

export function setScanInProgress(active) {
  if (active) {
    activeScanCount += 1;
  } else {
    activeScanCount = Math.max(0, activeScanCount - 1);
  }
}

export function isScanInProgress() {
  return activeScanCount > 0;
}

/**
 * Deterministic short non-reversible key fingerprint (never stores raw API key in cloud health row).
 */
export function getKeyHealthId(rawKey) {
  const s = String(rawKey || '').trim();
  if (!s) return '';
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `k_${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export function maskApiKey(rawKey) {
  const s = String(rawKey || '').trim();
  if (!s) return '—';
  if (s.length <= 12) return `${s.slice(0, 4)}...`;
  return `${s.slice(0, 6)}...${s.slice(-4)}`;
}

function notifyListeners() {
  listeners.forEach(fn => {
    try {
      fn();
    } catch {
      // ignore subscriber errors
    }
  });
}

export function subscribeGeminiKeyHealth(listener) {
  if (typeof listener !== 'function') return () => {};
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function saveHealthLocal() {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(
        HEALTH_STORAGE_KEY,
        JSON.stringify({
          checkedAt: healthStore.checkedAt,
          source: healthStore.source,
          activeModel: healthStore.activeModel,
          models: healthStore.models,
          keys: healthStore.keys
        })
      );
    }
  } catch {
    // ignore storage quota errors
  }
}

function hydrateHealthLocal() {
  try {
    if (typeof localStorage === 'undefined') return;
    const raw = localStorage.getItem(HEALTH_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      if (Number(parsed.checkedAt) > healthStore.checkedAt) {
        healthStore.checkedAt = Number(parsed.checkedAt) || 0;
        if (parsed.source) healthStore.source = parsed.source;
        if (parsed.activeModel) healthStore.activeModel = parsed.activeModel;
      }
      if (parsed.models && typeof parsed.models === 'object') {
        Object.entries(parsed.models).forEach(([m, entry]) => {
          if (!entry || typeof entry !== 'object') return;
          const prev = healthStore.models[m];
          if (!prev || (Number(entry.lastCheckedAt) || 0) >= (Number(prev.lastCheckedAt) || 0)) {
            healthStore.models[m] = { ...entry, model: m };
          }
        });
      }
      if (parsed.keys && typeof parsed.keys === 'object') {
        Object.entries(parsed.keys).forEach(([id, entry]) => {
          if (!entry || typeof entry !== 'object') return;
          const prev = healthStore.keys[id];
          if (!prev || (Number(entry.lastCheckedAt) || 0) >= (Number(prev.lastCheckedAt) || 0)) {
            healthStore.keys[id] = { ...entry };
          }
        });
      }
    }
  } catch {
    // ignore malformed storage
  }
}

hydrateHealthLocal();

async function fetchCloudKeyHealth() {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase
      .from('app_state')
      .select('data, updated_at')
      .eq('id', HEALTH_CLOUD_ROW_ID)
      .maybeSingle();
    if (error || !data?.data) return null;
    return data.data;
  } catch {
    return null;
  }
}

function mergeCloudHealthPayload(cloudPayload) {
  if (!cloudPayload || typeof cloudPayload !== 'object') return;
  const cloudCheckedAt = Number(cloudPayload.checkedAt) || 0;
  if (cloudCheckedAt >= healthStore.checkedAt) {
    healthStore.checkedAt = cloudCheckedAt;
    if (cloudPayload.source) {
      healthStore.source = cloudPayload.source;
    }
    if (cloudPayload.model) {
      healthStore.activeModel = cloudPayload.model;
    }
  }

  const cloudModels = cloudPayload.models || {};
  Object.entries(cloudModels).forEach(([m, entry]) => {
    if (!entry || typeof entry !== 'object') return;
    const prev = healthStore.models[m];
    const prevTs = Number(prev?.lastCheckedAt) || 0;
    const nextTs = Number(entry.lastCheckedAt) || 0;
    if (!prev || nextTs >= prevTs) {
      healthStore.models[m] = { ...entry, model: m };
    }
  });

  const cloudKeys = cloudPayload.keys || {};
  const cloudKeyIds = Object.keys(cloudKeys);
  if (cloudKeyIds.length > 0) {
    // Prune stale keys that the authoritative Server Caretaker no longer tracks (e.g. removed 13th key)
    const allowedSet = new Set(cloudKeyIds);
    Object.keys(healthStore.keys).forEach(existingId => {
      if (!allowedSet.has(existingId)) {
        delete healthStore.keys[existingId];
      }
    });
  }
  Object.entries(cloudKeys).forEach(([id, entry]) => {
    if (!entry || typeof entry !== 'object') return;
    const prev = healthStore.keys[id];
    const prevTs = Number(prev?.lastCheckedAt) || 0;
    const nextTs = Number(entry.lastCheckedAt) || 0;
    if (!prev || nextTs >= prevTs) {
      healthStore.keys[id] = {
        ...entry,
        lastAlertedAt: Math.max(Number(prev?.lastAlertedAt) || 0, Number(entry.lastAlertedAt) || 0)
      };
    } else if (prev && (Number(entry.lastAlertedAt) || 0) > (Number(prev.lastAlertedAt) || 0)) {
      healthStore.keys[id] = {
        ...prev,
        lastAlertedAt: Number(entry.lastAlertedAt) || 0
      };
    }
  });
  saveHealthLocal();
  notifyListeners();
}

function scheduleCloudHealthSync() {
  if (!supabase) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  // Never allow an unhydrated or partial browser tab to overwrite the 24/7 Server Caretaker's
  // complete Model + Key baskets in Supabase!
  if (!cloudHydratedOnce) return;
  if (Object.keys(healthStore.models).length < 2 || Object.keys(healthStore.keys).length === 0) return;
  if (cloudSyncDebounceTimer) clearTimeout(cloudSyncDebounceTimer);
  cloudSyncDebounceTimer = setTimeout(async () => {
    cloudSyncDebounceTimer = null;
    try {
      const topModel = getOrderedHealthyModels({ preferQuality: true })[0] || HEALTH_MONITOR_MODEL;
      await supabase.from('app_state').upsert(
        {
          id: HEALTH_CLOUD_ROW_ID,
          data: {
            source: healthStore.source || 'browser',
            model: topModel,
            checkedAt: healthStore.checkedAt,
            models: healthStore.models,
            keys: healthStore.keys
          },
          updated_at: new Date().toISOString()
        },
        { onConflict: 'id' }
      );
    } catch {
      // non-blocking cloud sync
    }
  }, 600);
}

/**
 * Cold-start cloud hydration (0ms for returning devices, max 1800ms once for brand-new/cleared devices):
 * Ensures even a brand-new phone gets the 24/7 Server Caretaker's Model + Key baskets
 * from Supabase BEFORE picking a model/key for its very first scan!
 */
export async function ensureFreshCloudHealthLoaded(maxWaitMs = 1800) {
  if (cloudHydratedOnce) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  if (!supabase) return;

  const now = Date.now();
  if (!inflightCloudHydration && (now - lastCloudHydrationAttemptAt) >= 15000) {
    lastCloudHydrationAttemptAt = now;
    inflightCloudHydration = fetchCloudKeyHealth()
      .then(cloud => {
        if (cloud) {
          mergeCloudHealthPayload(cloud);
          cloudHydratedOnce = true;
        }
      })
      .catch(() => {})
      .finally(() => {
        inflightCloudHydration = null;
      });
  }

  // Returning devices with recent localStorage health baskets proceed in 0ms while cloud refreshes silently.
  const hasLocalModels = Object.keys(healthStore.models).length > 0;
  const localAgeMs = healthStore.checkedAt > 0 ? (now - healthStore.checkedAt) : Infinity;
  if (hasLocalModels && localAgeMs < 30 * 60 * 1000) {
    return;
  }

  if (maxWaitMs > 0 && inflightCloudHydration && (now - lastCloudHydrationWaitedAt) >= 15000) {
    lastCloudHydrationWaitedAt = now;
    await Promise.race([
      inflightCloudHydration,
      new Promise(resolve => setTimeout(resolve, maxWaitMs))
    ]);
  }
}

function getAllConfiguredKeys(explicitApiKey = '') {
  const pool = getGeminiKeyPool();
  const explicitList = parseApiKeyList(explicitApiKey);
  const customFirst = explicitList.filter(k => !pool.includes(k));
  const merged = Array.from(new Set([
    ...customFirst,
    ...pool
  ])).filter(Boolean);
  const modern = merged.filter(k => k.startsWith('AQ.'));
  const legacy = merged.filter(k => !k.startsWith('AQ.'));
  return [...modern, ...legacy];
}

/**
 * STRICT 2-POOL STATUS RESOLVER:
 * A quarantined key or model NEVER auto-promotes back to healthy just because time passed —
 * ONLY a real HTTP 200 OK probe or successful live OCR response unlocks it!
 */
function resolveStrictStatus(entry) {
  if (!entry || !entry.status) return 'unknown';
  if (entry.status === 'ok') return 'ok';
  if (entry.status === 'invalid') return 'invalid';
  if (entry.status === 'quota') return 'quota';
  if (entry.status === 'unstable') return 'unstable';
  return 'unknown';
}

/**
 * Dynamic 2-Pool Model Selector (breaks the static model loop forever!):
 *  - Pool 1 (🟢 Healthy Models): verified 200 OK models sorted fastest-first (with gentle quality
 *    preference for full models over lite during deep OCR), followed by untested 'unknown' models.
 *  - Pool 2 (🔒 Quarantined Models): 503 / Timeout / 404 models — STRICTLY EXCLUDED whenever Pool 1
 *    has >= 1 healthy model!
 */
export function getOrderedHealthyModels({
  preferQuality = true,
  candidates = CANDIDATE_GEMINI_MODELS
} = {}) {
  const list = Array.isArray(candidates) && candidates.length > 0
    ? Array.from(new Set(candidates.filter(Boolean)))
    : CANDIDATE_GEMINI_MODELS;

  const okModels = [];
  const unknownModels = [];
  const quarantineFallback = [];

  list.forEach((model, idx) => {
    const entry = healthStore.models[model];
    const st = resolveStrictStatus(entry);
    if (st === 'invalid') return;

    if (st === 'ok') {
      const lat = Number(entry?.latencyMs) || 2500;
      const qualityOffset = (preferQuality && model.includes('lite')) ? LITE_QUALITY_PENALTY_MS : 0;
      okModels.push({ model, score: lat + qualityOffset, lat, idx });
    } else if (st === 'unknown') {
      unknownModels.push({ model, idx });
    } else {
      quarantineFallback.push({
        model,
        priority: st === 'unstable' ? 1 : 2,
        fails: Number(entry?.consecutiveFailures) || 1,
        idx
      });
    }
  });

  okModels.sort((a, b) => a.score - b.score || a.idx - b.idx);

  const healthyPool = [
    ...okModels.map(x => x.model),
    ...unknownModels.map(x => x.model)
  ];

  if (healthyPool.length > 0) {
    return healthyPool;
  }

  quarantineFallback.sort((a, b) => a.priority - b.priority || a.fails - b.fails || a.idx - b.idx);
  const emergency = quarantineFallback.map(x => x.model);
  return emergency.length > 0 ? emergency : [HEALTH_MONITOR_MODEL];
}

/**
 * Record live runtime result for a Gemini Model (separates model outages from innocent API keys!).
 */
export function reportModelRuntimeResult(model, outcome = {}) {
  if (!model) return;
  const now = Date.now();
  const prev = healthStore.models[model] || {};

  if (outcome.ok) {
    healthStore.models[model] = {
      model,
      status: 'ok',
      latencyMs: Number(outcome.latencyMs) || prev.latencyMs || 2000,
      statusCode: 200,
      errorDetail: '',
      consecutiveFailures: 0,
      nextHealProbeAt: 0,
      lastCheckedAt: now
    };
    const topModel = getOrderedHealthyModels({ preferQuality: true })[0];
    if (topModel) healthStore.activeModel = topModel;
    saveHealthLocal();
    scheduleCloudHealthSync();
    notifyListeners();
    return;
  }

  const kind = outcome.kind || 'server_error';
  if (kind === 'network' || kind === 'quota' || kind === 'daily_quota' || kind === 'invalid_key') {
    // Network drop or key-level quota/auth error — NEVER blame the model!
    return;
  }

  const failures = (Number(prev.consecutiveFailures) || 0) + 1;
  const status = kind === 'model_not_found' ? 'invalid' : 'unstable';
  const errorDetail = outcome.errorDetail || (
    kind === 'model_not_found'
      ? 'Model មិនដំណើរការ (HTTP 404)'
      : kind === 'timeout'
        ? 'Model គាំង/យឺតលើសម៉ោង (Timeout)'
        : `Google AI រវល់ (HTTP ${outcome.statusCode || 503})`
  );

  healthStore.models[model] = {
    model,
    status,
    latencyMs: 0,
    statusCode: Number(outcome.statusCode) || 0,
    errorDetail,
    consecutiveFailures: failures,
    nextHealProbeAt: status === 'invalid' ? 0 : now + MODEL_QUARANTINE_REPROBE_MS,
    lastCheckedAt: now
  };
  const topModel = getOrderedHealthyModels({ preferQuality: true })[0];
  if (topModel) healthStore.activeModel = topModel;
  saveHealthLocal();
  scheduleCloudHealthSync();
  notifyListeners();
}

/**
 * True ONLY for keys in Pool 1 (Healthy Pool: verified 'ok' or untested 'unknown').
 * Strictly FALSE for every key locked in Pool 2 (Quarantine: unstable / quota / invalid).
 */
export function isKeyHealthyNow(key) {
  const id = getKeyHealthId(key);
  if (!id) return false;
  const st = resolveStrictStatus(healthStore.keys[id]);
  return st === 'ok' || st === 'unknown';
}

/**
 * Strict 2-Pool Key Selector for user scans (0ms, zero probing):
 *  - Pool 1 (Healthy Pool):
 *      1. Fast verified keys (<= 4s latency) — round-robin balanced so all fast keys share load evenly
 *      2. Unchecked ('unknown') keys (before first check finishes)
 *      3. Slow verified keys (> 4s latency) sorted fastest-first
 *  - Pool 2 (Quarantine):
 *      STRICTLY EXCLUDED whenever Pool 1 has >= 1 healthy key!
 *  - Revoked ('invalid' 401/403): NEVER returned.
 */
export function getOrderedHealthyKeys(allKeys = []) {
  const list = Array.isArray(allKeys) ? allKeys.filter(Boolean) : [];
  if (list.length === 0) return [];

  const fastOk = [];
  const unknownKeys = [];
  const slowOk = [];
  const quarantineFallback = [];

  list.forEach(key => {
    const id = getKeyHealthId(key);
    const entry = healthStore.keys[id];
    const st = resolveStrictStatus(entry);
    if (st === 'invalid') return;

    if (st === 'ok') {
      const lat = Number(entry?.latencyMs) || 1500;
      if (lat <= FAST_KEY_LATENCY_THRESHOLD_MS) {
        fastOk.push({ key, lat });
      } else {
        slowOk.push({ key, lat });
      }
    } else if (st === 'unknown') {
      unknownKeys.push(key);
    } else {
      quarantineFallback.push({
        key,
        priority: st === 'unstable' ? 1 : (entry?.isDailyQuota ? 3 : 2),
        nextProbe: Number(entry?.nextHealProbeAt) || 0
      });
    }
  });

  fastOk.sort((a, b) => a.lat - b.lat);
  slowOk.sort((a, b) => a.lat - b.lat);

  let rotatedFast = fastOk.map(x => x.key);
  if (rotatedFast.length > 1) {
    const offset = roundRobinCursor % rotatedFast.length;
    roundRobinCursor = (roundRobinCursor + 1) % rotatedFast.length;
    rotatedFast = [...rotatedFast.slice(offset), ...rotatedFast.slice(0, offset)];
  }

  const healthyPool = [...rotatedFast, ...unknownKeys, ...slowOk.map(x => x.key)];

  if (healthyPool.length > 0) {
    return healthyPool;
  }

  quarantineFallback.sort((a, b) => a.priority - b.priority || a.nextProbe - b.nextProbe);
  return quarantineFallback.map(x => x.key);
}

/**
 * Build a complete live 2-Level 2-Pool UI snapshot (Models + Keys) for ApiKeyModal & diagnostics.
 */
export function getGeminiKeyHealthSnapshot(explicitApiKey = '') {
  const allKeys = getAllConfiguredKeys(explicitApiKey);
  const now = Date.now();
  let healthyCount = 0;
  let quotaCount = 0;
  let unstableCount = 0;
  let invalidCount = 0;
  let unknownCount = 0;

  const healthyItems = [];
  const quarantineItems = [];

  const items = allKeys.map((key, idx) => {
    const id = getKeyHealthId(key);
    const masked = maskApiKey(key);
    const entry = healthStore.keys[id] || null;
    const st = resolveStrictStatus(entry);
    const nextProbeAt = Number(entry?.nextHealProbeAt) || 0;
    const nextProbeInSec = nextProbeAt > now ? Math.ceil((nextProbeAt - now) / 1000) : 0;
    const latencyMs = Number(entry?.latencyMs) || 0;

    let pool = 'healthy';
    let statusLabel = 'រួចរាល់ (មិនទាន់តេស្ត)';

    if (st === 'ok') {
      healthyCount++;
      pool = 'healthy';
      if (latencyMs > FAST_KEY_LATENCY_THRESHOLD_MS) {
        statusLabel = `ល្អ តែយឺត (${(latencyMs / 1000).toFixed(1)}s)`;
      } else if (latencyMs > 0) {
        statusLabel = `ល្អ • លឿន (${(latencyMs / 1000).toFixed(1)}s)`;
      } else {
        statusLabel = 'ដំណើរការល្អ';
      }
    } else if (st === 'quota') {
      quotaCount++;
      pool = 'quarantine';
      statusLabel = entry?.isDailyQuota
        ? 'អស់កូតាប្រចាំថ្ងៃ (ដាក់ដាច់)'
        : (nextProbeInSec > 0
          ? `អស់កូតា 429 • តេស្តវិញក្នុង ${nextProbeInSec}s`
          : 'អស់កូតា 429 (រង់ចាំ Auto-Heal)');
    } else if (st === 'unstable') {
      unstableCount++;
      pool = 'quarantine';
      statusLabel = nextProbeInSec > 0
        ? `គាំង/Timeout (ដាក់ដាច់ • តេស្តវិញ ${nextProbeInSec}s)`
        : 'គាំង/Timeout (ដាក់ដាច់ • កំពុងតាមដាន)';
    } else if (st === 'invalid') {
      invalidCount++;
      pool = 'quarantine';
      statusLabel = 'ខូច / ផុតកំណត់ (401/403)';
    } else {
      unknownCount++;
      pool = 'healthy';
      statusLabel = 'រួចរាល់ (កំពុងរង់ចាំតេស្ត)';
    }

    const row = {
      index: idx + 1,
      id,
      masked,
      pool,
      status: st,
      statusLabel,
      latencyMs,
      isSlow: st === 'ok' && latencyMs > FAST_KEY_LATENCY_THRESHOLD_MS,
      errorDetail: entry?.errorDetail || '',
      isDailyQuota: Boolean(entry?.isDailyQuota),
      nextProbeInSec,
      consecutiveFailures: Number(entry?.consecutiveFailures) || 0,
      lastCheckedAt: Number(entry?.lastCheckedAt) || 0,
      lastAlertedAt: Number(entry?.lastAlertedAt) || 0
    };

    if (pool === 'healthy') {
      healthyItems.push(row);
    } else {
      quarantineItems.push(row);
    }
    return row;
  });

  healthyItems.sort((a, b) => {
    const la = a.status === 'ok' ? (a.latencyMs || 1500) : 5000;
    const lb = b.status === 'ok' ? (b.latencyMs || 1500) : 5000;
    return la - lb;
  });

  // Level 1: Model Baskets snapshot
  const healthyModelItems = [];
  const quarantineModelItems = [];
  const modelItems = CANDIDATE_GEMINI_MODELS.map(model => {
    const entry = healthStore.models[model] || null;
    const st = resolveStrictStatus(entry);
    const latencyMs = Number(entry?.latencyMs) || 0;
    let pool = 'healthy';
    let statusLabel = 'មិនទាន់តេស្ត';

    if (st === 'ok') {
      pool = 'healthy';
      statusLabel = latencyMs > 0 ? `ល្អ (${(latencyMs / 1000).toFixed(1)}s)` : 'ដំណើរការល្អ';
    } else if (st === 'invalid') {
      pool = 'quarantine';
      statusLabel = 'មិនដំណើរការ (404)';
    } else if (st === 'unstable' || st === 'quota') {
      pool = 'quarantine';
      statusLabel = entry?.errorDetail || 'គាំង / 503 (ដាក់ដាច់)';
    } else {
      pool = 'healthy';
      statusLabel = 'រង់ចាំតេស្ត';
    }

    const row = {
      model,
      pool,
      status: st,
      statusLabel,
      latencyMs,
      isLite: model.includes('lite'),
      errorDetail: entry?.errorDetail || '',
      lastCheckedAt: Number(entry?.lastCheckedAt) || 0
    };
    if (pool === 'healthy') {
      healthyModelItems.push(row);
    } else {
      quarantineModelItems.push(row);
    }
    return row;
  });

  healthyModelItems.sort((a, b) => {
    const sa = a.status === 'ok' ? (a.latencyMs + (a.isLite ? LITE_QUALITY_PENALTY_MS : 0)) : 99999;
    const sb = b.status === 'ok' ? (b.latencyMs + (b.isLite ? LITE_QUALITY_PENALTY_MS : 0)) : 99999;
    return sa - sb;
  });

  const activePrimaryModel = getOrderedHealthyModels({ preferQuality: true })[0] || HEALTH_MONITOR_MODEL;
  const usableCount = healthyCount + unknownCount;

  return {
    checkedAt: healthStore.checkedAt,
    source: healthStore.source || 'browser',
    activePrimaryModel,
    isChecking: healthStore.isChecking,
    isHealingQuarantine: healthStore.isHealingQuarantine,
    total: allKeys.length,
    usableCount,
    healthyCount,
    quarantineCount: quarantineItems.length,
    quotaCount,
    unstableCount,
    invalidCount,
    unknownCount,
    healthyItems,
    quarantineItems,
    items,
    totalModels: CANDIDATE_GEMINI_MODELS.length,
    healthyModelsCount: healthyModelItems.filter(m => m.status === 'ok').length,
    usableModelsCount: healthyModelItems.length,
    quarantineModelsCount: quarantineModelItems.length,
    healthyModelItems,
    quarantineModelItems,
    modelItems
  };
}

/**
 * Send a direct Telegram Bot text alert to Admin (chatId: 1379643928).
 */
export async function sendAdminTelegramHealthAlert(htmlMessage) {
  if (!htmlMessage) return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;

  const cfg = getTelegramConfig();
  const botToken = String(cfg?.botToken || DEFAULT_TELEGRAM_CONFIG.botToken || '').trim();
  if (!botToken || !botToken.includes(':')) return false;

  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: ADMIN_ALERT_CHAT_ID,
        text: htmlMessage,
        parse_mode: 'HTML',
        disable_web_page_preview: true
      })
    });
    const data = await res.json().catch(() => null);
    return Boolean(res.ok && data?.ok);
  } catch (err) {
    console.warn('[GeminiKeyMonitor] Admin Telegram alert failed:', err?.message || err);
    return false;
  }
}

function formatNowKhmerTime() {
  try {
    const d = new Date();
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    return `${dd}/${mm}/${yyyy} ${hh}:${mi}`;
  } catch {
    return new Date().toISOString();
  }
}

function findKeyDisplayIndex(key) {
  const all = getAllConfiguredKeys();
  const idx = all.indexOf(key);
  return idx >= 0 ? idx + 1 : 0;
}

/**
 * Lightweight probe of a single Gemini key against a chosen healthy model (optional tiny PNG vision probe).
 */
export async function pingSingleGeminiKey(
  key,
  { model = '', timeoutMs = 6000, withImage = false } = {}
) {
  const targetModel = model || getOrderedHealthyModels({ preferQuality: true })[0] || HEALTH_MONITOR_MODEL;
  const isLite = targetModel.includes('lite');
  const t0 = Date.now();
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const parts = withImage
    ? [
        { text: 'Return ONLY JSON: {"ok":1}' },
        { inlineData: { mimeType: 'image/png', data: TINY_PROBE_PNG_BASE64 } }
      ]
    : [{ text: 'Return ONLY JSON: {"ok":1}' }];

  const generationConfig = isLite
    ? {
        temperature: 0,
        maxOutputTokens: 16,
        responseMimeType: 'application/json'
      }
    : {
        temperature: 0,
        maxOutputTokens: 16,
        responseMimeType: 'application/json',
        thinkingConfig: { thinkingBudget: 0 }
      };

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent?key=${key}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig
        })
      }
    );
    const latencyMs = Date.now() - t0;
    if (res.ok) {
      return { ok: true, latencyMs, statusCode: res.status, model: targetModel };
    }
    const errText = await res.text().catch(() => '');
    const lower = errText.toLowerCase();
    if (res.status === 429) {
      const isDailyQuota =
        lower.includes('perday') ||
        lower.includes('per_day') ||
        /retry in \d+h/i.test(lower) ||
        /retry in [5-9]\dm/i.test(lower);
      return {
        ok: false,
        kind: isDailyQuota ? 'daily_quota' : 'quota',
        statusCode: 429,
        latencyMs,
        model: targetModel,
        errorDetail: isDailyQuota ? 'អស់កូតាប្រចាំថ្ងៃ (HTTP 429 Daily)' : 'អស់កូតាបណ្ដោះអាសន្ន (HTTP 429 RPM)'
      };
    }
    if (
      res.status === 401 ||
      res.status === 403 ||
      (res.status === 400 && (
        lower.includes('api_key_invalid') ||
        lower.includes('api key not valid') ||
        lower.includes('key not valid') ||
        lower.includes('api key expired')
      ))
    ) {
      return {
        ok: false,
        kind: 'invalid',
        statusCode: res.status,
        latencyMs,
        model: targetModel,
        errorDetail: `Key មិនត្រឹមត្រូវ ឬផុតកំណត់ (HTTP ${res.status})`
      };
    }
    if (res.status === 404) {
      return {
        ok: false,
        kind: 'model_not_found',
        statusCode: 404,
        latencyMs,
        model: targetModel,
        errorDetail: 'Model មិនដំណើរការ (HTTP 404)'
      };
    }
    return {
      ok: false,
      kind: 'server_error',
      statusCode: res.status,
      latencyMs,
      model: targetModel,
      errorDetail: `Google AI រវល់ (HTTP ${res.status})`
    };
  } catch (err) {
    const latencyMs = Date.now() - t0;
    const isAbort = err?.name === 'AbortError' || String(err?.message || '').toLowerCase().includes('abort');
    return {
      ok: false,
      kind: isAbort ? 'timeout' : 'network',
      statusCode: 0,
      latencyMs,
      model: targetModel,
      errorDetail: isAbort ? `គាំងផុតម៉ោង (${Math.round(timeoutMs / 1000)}s Timeout)` : 'ដាច់ការតភ្ជាប់អ៊ីនធឺណិត'
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

async function alertUnfixableKeysToAdmin(unfixableItems = []) {
  if (!Array.isArray(unfixableItems) || unfixableItems.length === 0) return;
  const now = Date.now();
  const toNotify = unfixableItems.filter(item => {
    const entry = healthStore.keys[item.id];
    const lastAlert = Number(entry?.lastAlertedAt) || 0;
    return (now - lastAlert) >= ALERT_COOLDOWN_MS;
  });
  if (toNotify.length === 0) return;

  const snapshot = getGeminiKeyHealthSnapshot();
  const lines = toNotify.map(it => {
    const keyTag = it.index ? `Key #${it.index}` : 'Key';
    return `• <b>${keyTag}</b> (<code>${it.masked}</code>) — ${it.reason}`;
  });

  const msg = [
    '🚨 <b>[ប្រព័ន្ធស្កេន OCR] API Key ជាប់គាំង / ជួសជុលមិនបាន (ដាក់ចូលកន្ត្រកដាច់)</b>',
    '',
    ...lines,
    '',
    `🤖 <b>Model ល្អកំពុងប្រើ៖</b> <code>${snapshot.activePrimaryModel}</code>`,
    `🟢 <b>កន្ត្រក Key ល្អ៖</b> ${snapshot.usableCount} / ${snapshot.total} Key`,
    `🔒 <b>កន្ត្រកដាក់ដាច់៖</b> ${snapshot.quarantineCount} Key`,
    `🕒 <b>ម៉ោងពិនិត្យ៖</b> ${formatNowKhmerTime()}`
  ].join('\n');

  const sent = await sendAdminTelegramHealthAlert(msg);
  if (sent) {
    toNotify.forEach(it => {
      if (healthStore.keys[it.id]) {
        healthStore.keys[it.id].lastAlertedAt = now;
        healthStore.keys[it.id].alertedDown = true;
      }
    });
    saveHealthLocal();
    scheduleCloudHealthSync();
    notifyListeners();
  }
}

function scheduleSingleKeyAutoHeal(key, delayMs) {
  const id = getKeyHealthId(key);
  if (!id || scheduledHealTimers.has(id)) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

  const timer = setTimeout(async () => {
    scheduledHealTimers.delete(id);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    if (activeScanCount > 0) {
      scheduleSingleKeyAutoHeal(key, 15000);
      return;
    }
    const probe = await pingSingleGeminiKey(key, { timeoutMs: 6000 });
    if (probe.ok) {
      reportKeyRuntimeResult(key, { ok: true, latencyMs: probe.latencyMs });
    } else if (probe.kind !== 'network' && probe.kind !== 'model_not_found') {
      reportKeyRuntimeResult(key, {
        ok: false,
        kind: probe.kind,
        statusCode: probe.statusCode,
        errorDetail: probe.errorDetail,
        fromAutoHeal: true
      });
    }
  }, delayMs);

  scheduledHealTimers.set(id, timer);
}

/**
 * Record live runtime result for an API Key from OCR calls or background probes.
 */
export function reportKeyRuntimeResult(key, outcome = {}) {
  const id = getKeyHealthId(key);
  if (!id) return;
  const now = Date.now();
  const masked = maskApiKey(key);
  const prev = healthStore.keys[id] || {};

  if (outcome.ok) {
    const wasAlertedDown = Boolean(prev.alertedDown);
    if (scheduledHealTimers.has(id)) {
      clearTimeout(scheduledHealTimers.get(id));
      scheduledHealTimers.delete(id);
    }
    healthStore.keys[id] = {
      masked,
      status: 'ok',
      latencyMs: Number(outcome.latencyMs) || prev.latencyMs || 0,
      errorDetail: '',
      statusCode: 200,
      isDailyQuota: false,
      nextHealProbeAt: 0,
      consecutiveFailures: 0,
      lastCheckedAt: now,
      lastAlertedAt: prev.lastAlertedAt || 0,
      alertedDown: false
    };
    saveHealthLocal();
    scheduleCloudHealthSync();
    notifyListeners();

    if (wasAlertedDown) {
      const keyIdx = findKeyDisplayIndex(key);
      const snap = getGeminiKeyHealthSnapshot();
      sendAdminTelegramHealthAlert(
        `✅ <b>[ប្រព័ន្ធស្កេន OCR] Key ជួសជុលបាន និងត្រឡប់ចូលកន្ត្រកល្អវិញហើយ</b>\n` +
        `• <b>Key #${keyIdx || '?'}</b> (<code>${masked}</code>) ដំណើរការធម្មតា (${((Number(outcome.latencyMs) || 1000) / 1000).toFixed(1)}s)\n` +
        `🟢 <b>កន្ត្រក Key ល្អសរុប៖</b> ${snap.usableCount} / ${snap.total} Key`
      );
    }
    return;
  }

  const kind = outcome.kind || 'server_error';
  if (kind === 'network' || kind === 'model_not_found') {
    return;
  }

  const failures = (Number(prev.consecutiveFailures) || 0) + 1;
  let status = 'unstable';
  let isDailyQuota = false;
  let nextHealProbeAt = now + (failures >= 2 ? TRANSIENT_REPEAT_HEAL_WAIT_MS : TRANSIENT_FIRST_HEAL_WAIT_MS);
  let errorDetail = outcome.errorDetail || 'មានបញ្ហាបណ្ដោះអាសន្ន';

  if (kind === 'invalid') {
    status = 'invalid';
    nextHealProbeAt = 0;
    errorDetail = outcome.errorDetail || `Key ខូច / ផុតកំណត់ (HTTP ${outcome.statusCode || 403})`;
  } else if (kind === 'daily_quota') {
    status = 'quota';
    isDailyQuota = true;
    nextHealProbeAt = now + DAILY_QUOTA_HEAL_WAIT_MS;
    errorDetail = outcome.errorDetail || 'អស់កូតាប្រចាំថ្ងៃ (HTTP 429 Daily)';
  } else if (kind === 'quota') {
    status = 'quota';
    isDailyQuota = false;
    nextHealProbeAt = now + RPM_HEAL_WAIT_MS;
    errorDetail = outcome.errorDetail || 'អស់កូតាបណ្ដោះអាសន្ន (HTTP 429 RPM)';
  } else {
    status = 'unstable';
    nextHealProbeAt = now + (failures >= 2 ? TRANSIENT_REPEAT_HEAL_WAIT_MS : TRANSIENT_FIRST_HEAL_WAIT_MS);
    errorDetail = outcome.errorDetail || (kind === 'timeout' ? 'គាំងផុតម៉ោង (Timeout)' : `Google AI រវល់ (HTTP ${outcome.statusCode || 503})`);
  }

  healthStore.keys[id] = {
    masked,
    status,
    latencyMs: 0,
    errorDetail,
    statusCode: Number(outcome.statusCode) || 0,
    isDailyQuota,
    nextHealProbeAt,
    consecutiveFailures: failures,
    lastCheckedAt: now,
    lastAlertedAt: prev.lastAlertedAt || 0,
    alertedDown: Boolean(prev.alertedDown)
  };
  saveHealthLocal();
  scheduleCloudHealthSync();
  notifyListeners();

  const isUnfixableNow =
    kind === 'invalid' ||
    kind === 'daily_quota' ||
    Boolean(outcome.fromAutoHeal) ||
    failures >= 2;

  if (isUnfixableNow && !outcome.suppressAlert) {
    alertUnfixableKeysToAdmin([
      {
        id,
        index: findKeyDisplayIndex(key),
        masked,
        reason: errorDetail
      }
    ]);
  } else if (!outcome.fromAutoHeal && !outcome.skipAutoHeal && kind !== 'invalid') {
    const healDelay = kind === 'quota' ? RPM_HEAL_WAIT_MS : TRANSIENT_FIRST_HEAL_WAIT_MS;
    scheduleSingleKeyAutoHeal(key, healDelay);
  }
}

/**
 * Call the 24/7 Server Caretaker endpoint (`/api/key-health`) so the server does all 19 probes
 * cleanly off the user's phone/4G connection and persists to Supabase!
 */
async function triggerServerHealthCheck({ force = false } = {}) {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return null;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;

  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), 16000);
  try {
    const res = await fetch(`/api/key-health${force ? '?force=1' : ''}`, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal
    });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    if (data?.ok && data?.health) {
      mergeCloudHealthPayload(data.health);
      cloudHydratedOnce = true;
      return data.health;
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timerId);
  }
}

/**
 * Dedicated Quarantine Auto-Heal Cycle (runs every 2 minutes ONLY on quarantined Models & Keys!).
 * Defers politely if a user scan is actively uploading.
 */
export async function runQuarantineAutoHealCycle({ explicitApiKey = '' } = {}) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  if (activeScanCount > 0) return;
  if (inflightQuarantineHeal || inflightFullCheck) return;

  inflightQuarantineHeal = (async () => {
    try {
      const allKeys = getAllConfiguredKeys(explicitApiKey);
      const now = Date.now();

      const dueModels = CANDIDATE_GEMINI_MODELS.filter(m => {
        const entry = healthStore.models[m];
        const st = resolveStrictStatus(entry);
        if (st !== 'unstable' && st !== 'quota') return false;
        return (Number(entry?.nextHealProbeAt) || 0) <= now;
      });

      const dueKeys = allKeys.filter(key => {
        const entry = healthStore.keys[getKeyHealthId(key)];
        const st = resolveStrictStatus(entry);
        if (st !== 'unstable' && st !== 'quota') return false;
        return (Number(entry?.nextHealProbeAt) || 0) <= now;
      });

      if (dueModels.length === 0 && dueKeys.length === 0) return;

      healthStore.isHealingQuarantine = true;
      notifyListeners();

      // Re-probe quarantined models using a verified healthy key
      const probeKeys = getOrderedHealthyKeys(allKeys);
      for (let i = 0; i < dueModels.length; i++) {
        if (activeScanCount > 0) break;
        const m = dueModels[i];
        const k = probeKeys[i % probeKeys.length];
        if (!k) break;
        const probe = await pingSingleGeminiKey(k, { model: m, timeoutMs: 5500, withImage: true });
        if (probe.ok) {
          reportModelRuntimeResult(m, { ok: true, latencyMs: probe.latencyMs });
        } else if (probe.kind !== 'network' && probe.kind !== 'quota' && probe.kind !== 'daily_quota' && probe.kind !== 'invalid') {
          reportModelRuntimeResult(m, {
            ok: false,
            kind: probe.kind,
            statusCode: probe.statusCode,
            errorDetail: probe.errorDetail
          });
        }
      }

      // Re-probe quarantined keys against fastest verified healthy model
      const activeModel = getOrderedHealthyModels({ preferQuality: true })[0] || HEALTH_MONITOR_MODEL;
      for (const key of dueKeys) {
        if (activeScanCount > 0) break;
        const probe = await pingSingleGeminiKey(key, { model: activeModel, timeoutMs: 5500 });
        if (probe.ok) {
          reportKeyRuntimeResult(key, { ok: true, latencyMs: probe.latencyMs });
        } else if (probe.kind !== 'network' && probe.kind !== 'model_not_found') {
          reportKeyRuntimeResult(key, {
            ok: false,
            kind: probe.kind,
            statusCode: probe.statusCode,
            errorDetail: probe.errorDetail,
            fromAutoHeal: true
          });
        }
      }
    } finally {
      healthStore.isHealingQuarantine = false;
      inflightQuarantineHeal = null;
      notifyListeners();
    }
  })();

  return inflightQuarantineHeal;
}

/**
 * Cloud-Shared + Server-First Health Check of ALL Candidate Models (6) + ALL Configured Gemini Keys.
 *  1. When `force === false`: reads Supabase first — if the 24/7 Server Cron checked within 5 min,
 *     hydrates BOTH Model Baskets & Key Baskets with ZERO Gemini calls from the browser!
 *  2. When stale or `force === true`: prefers calling `/api/key-health` so Vercel runs all probes
 *     off the phone's bandwidth!
 *  3. Graceful browser fallback ONLY when `/api/key-health` is unreachable (defers if user is actively scanning).
 */
export async function runFullKeyPoolHealthCheck({
  explicitApiKey = '',
  force = false,
  notifyAdmin = true
} = {}) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return getGeminiKeyHealthSnapshot(explicitApiKey);
  }
  if (inflightFullCheck) {
    return inflightFullCheck;
  }

  inflightFullCheck = (async () => {
    try {
      await ensureCloudApiKeyPoolLoaded().catch(() => []);
      const allKeys = getAllConfiguredKeys(explicitApiKey);
      if (allKeys.length === 0) {
        return getGeminiKeyHealthSnapshot(explicitApiKey);
      }

      if (!force) {
        const cloud = await fetchCloudKeyHealth();
        if (cloud) {
          mergeCloudHealthPayload(cloud);
          cloudHydratedOnce = true;
        }
        const now = Date.now();
        const ageMs = now - (Number(healthStore.checkedAt) || 0);
        const allKeysKnown = allKeys.every(k => Boolean(healthStore.keys[getKeyHealthId(k)]));
        const hasModels = Object.keys(healthStore.models).length > 0;
        if (allKeysKnown && hasModels && ageMs < HEALTH_CHECK_TTL_MS) {
          return getGeminiKeyHealthSnapshot(explicitApiKey);
        }
      }

      // If a user scan is actively uploading and this is a background check, defer cleanly!
      if (!force && activeScanCount > 0) {
        return getGeminiKeyHealthSnapshot(explicitApiKey);
      }

      healthStore.isChecking = true;
      notifyListeners();

      // Primary path: delegate to 24/7 Server Caretaker (`/api/key-health`) so phone does 1 lightweight GET
      const serverPayload = await triggerServerHealthCheck({ force });
      if (serverPayload) {
        return getGeminiKeyHealthSnapshot(explicitApiKey);
      }

      // Fallback path (when running static build without /api/key-health): probe Models then Keys in browser
      if (!force && activeScanCount > 0) {
        return getGeminiKeyHealthSnapshot(explicitApiKey);
      }

      const probeKeyOrder = getOrderedHealthyKeys(allKeys);
      await Promise.all(
        CANDIDATE_GEMINI_MODELS.map(async (model, idx) => {
          const k = probeKeyOrder[idx % probeKeyOrder.length] || allKeys[0];
          const probe = await pingSingleGeminiKey(k, { model, timeoutMs: 5500, withImage: true });
          if (probe.ok) {
            reportModelRuntimeResult(model, { ok: true, latencyMs: probe.latencyMs });
          } else if (probe.kind !== 'network' && probe.kind !== 'quota' && probe.kind !== 'daily_quota' && probe.kind !== 'invalid') {
            reportModelRuntimeResult(model, {
              ok: false,
              kind: probe.kind,
              statusCode: probe.statusCode,
              errorDetail: probe.errorDetail
            });
          }
        })
      );

      const bestModel = getOrderedHealthyModels({ preferQuality: false })[0] || HEALTH_MONITOR_MODEL;
      const keyProbeModel =
        getOrderedHealthyModels({ preferQuality: false }).find(m => m.includes('lite')) ||
        bestModel;
      const unfixableToAlert = [];
      const BATCH_SIZE = 4;

      for (let i = 0; i < allKeys.length; i += BATCH_SIZE) {
        if (!force && activeScanCount > 0) break;
        const batch = allKeys.slice(i, i + BATCH_SIZE);
        await Promise.all(
          batch.map(async (key, bIdx) => {
            const keyIdx = i + bIdx + 1;
            const id = getKeyHealthId(key);
            const masked = maskApiKey(key);
            const probe = await pingSingleGeminiKey(key, { model: keyProbeModel, timeoutMs: 5500 });

            if (probe.ok) {
              reportKeyRuntimeResult(key, { ok: true, latencyMs: probe.latencyMs });
            } else if (probe.kind !== 'network' && probe.kind !== 'model_not_found') {
              reportKeyRuntimeResult(key, {
                ok: false,
                kind: probe.kind,
                statusCode: probe.statusCode,
                errorDetail: probe.errorDetail,
                skipAutoHeal: true,
                suppressAlert: true
              });
              if (probe.kind === 'invalid' || probe.kind === 'daily_quota') {
                unfixableToAlert.push({
                  id,
                  index: keyIdx,
                  masked,
                  reason: probe.errorDetail
                });
              } else if (probe.kind === 'quota') {
                scheduleSingleKeyAutoHeal(key, RPM_HEAL_WAIT_MS);
              }
            }
          })
        );
      }

      healthStore.source = 'browser';
      healthStore.activeModel = bestModel;
      healthStore.checkedAt = Date.now();
      healthStore.isChecking = false;
      cloudHydratedOnce = true;
      saveHealthLocal();
      scheduleCloudHealthSync();
      notifyListeners();

      if (notifyAdmin && unfixableToAlert.length > 0) {
        await alertUnfixableKeysToAdmin(unfixableToAlert);
      }

      return getGeminiKeyHealthSnapshot(explicitApiKey);
    } finally {
      healthStore.isChecking = false;
      inflightFullCheck = null;
      notifyListeners();
    }
  })();

  return inflightFullCheck;
}

/**
 * Start background hydration & 5-minute Cloud Sync:
 *  - Hydrates 24/7 Server Caretaker baskets from Supabase immediately (0ms delay on mount!)
 *  - Re-syncs every 5 minutes (0 Gemini calls on client when 24/7 Cron is active!)
 *  - Runs Quarantine Auto-Heal every 2 minutes ONLY when no scan is actively running.
 */
export function ensurePeriodicKeyHealthMonitor(explicitApiKey = '') {
  if (typeof window === 'undefined') return;

  ensureFreshCloudHealthLoaded(0).catch(() => {});
  runFullKeyPoolHealthCheck({ explicitApiKey, force: false, notifyAdmin: true }).catch(() => {});

  if (!healthyTimerId) {
    healthyTimerId = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (activeScanCount > 0) return;
      runFullKeyPoolHealthCheck({ explicitApiKey, force: false, notifyAdmin: true }).catch(() => {});
    }, HEALTH_CHECK_TTL_MS);
  }

  if (!quarantineTimerId) {
    quarantineTimerId = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (activeScanCount > 0) return;
      runQuarantineAutoHealCycle({ explicitApiKey }).catch(() => {});
    }, QUARANTINE_PROBE_INTERVAL_MS);
  }
}
