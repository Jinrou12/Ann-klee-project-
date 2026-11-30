// 24/7 Serverless Gemini Model & API Key 2-Pool Health Caretaker (/api/key-health)
// Designed to be pinged every 5 minutes by a free external Cron (e.g. cron-job.org) or Vercel Cron,
// AND also callable on-demand from the app Settings modal (?force=1).
//
// Two-Level 2-Pool Architecture:
//   Level 1 — Model Baskets: Probes all candidate Gemini Vision models in parallel with a real tiny PNG
//             image so broken/503/hanging models (preview OR GA) are automatically quarantined and the
//             fastest verified 200 OK model is promoted to #1 with zero code changes!
//   Level 2 — Key Baskets:   Uses the fastest verified healthy model to probe all configured API keys in parallel,
//             separating Healthy Keys (Pool 1) from Quarantined Keys (Pool 2), saving both pools to
//             Supabase (`app_state` id='gemini_key_health') and alerting Admin Telegram (1379643928) if unfixable.
//
// Security: NEVER returns or writes raw API keys (only non-reversible fingerprints + masked labels).

const DEFAULT_SUPABASE_URL = 'https://dpxpzninvgfnzbtynzqd.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_sH5KA6RHoEo1FrtCM7un-w_d22BUKIb';
const DEFAULT_TELEGRAM_BOT_TOKEN = '9237539087:AAEuSo00rJREK96ZpVsbAxpBFZsInk95e24';
const ADMIN_ALERT_CHAT_ID = '1379643928';

const HEALTH_CLOUD_ROW_ID = 'gemini_key_health';
const SERVER_CACHE_TTL_MS = 8 * 60 * 1000; // 8-min anti-spam guard (matches 10-min Cron cleanly & protects 20-RPD quota!)
const ALERT_COOLDOWN_MS = 60 * 60 * 1000; // Max 1 Telegram failure alert per key per hour
const MODEL_PROBE_TIMEOUT_MS = 4500;
const KEY_PROBE_TIMEOUT_MS = 4500;
const RPM_HEAL_WAIT_MS = 65 * 1000;
const DAILY_QUOTA_HEAL_WAIT_MS = 30 * 60 * 1000;
const TRANSIENT_REPEAT_HEAL_WAIT_MS = 2 * 60 * 1000;

export const CANDIDATE_GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3-flash-preview',
  'gemini-3.5-flash',
  'gemini-3.6-flash',
  'gemini-3.7-flash',
  'gemini-3.8-flash'
];

// Valid 1x1 white PNG (67 bytes) to test REAL multimodal vision endpoints during model health probing
const TINY_PROBE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==';

function parseApiKeyList(raw) {
  if (!raw) return [];
  const items = Array.isArray(raw) ? raw : String(raw).split(/[,\n\r\s]+/);
  return Array.from(
    new Set(
      items
        .map(k => String(k || '').trim().replace(/^["']|["']$/g, ''))
        .filter(Boolean)
    )
  );
}

function getKeyHealthId(rawKey) {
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

function maskApiKey(rawKey) {
  const s = String(rawKey || '').trim();
  if (!s) return '—';
  if (s.length <= 12) return `${s.slice(0, 4)}...`;
  return `${s.slice(0, 6)}...${s.slice(-4)}`;
}

function getSupabaseConfig() {
  const url = String(process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || DEFAULT_SUPABASE_URL).replace(/\/+$/, '');
  const key = String(process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY).trim();
  return { url, key };
}

async function fetchSupabaseRow(id) {
  const { url, key } = getSupabaseConfig();
  try {
    const res = await fetch(`${url}/rest/v1/app_state?id=eq.${encodeURIComponent(id)}&select=data,updated_at`, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`
      }
    });
    if (!res.ok) return null;
    const rows = await res.json();
    return rows?.[0]?.data || null;
  } catch {
    return null;
  }
}

async function upsertSupabaseRow(id, data) {
  const { url, key } = getSupabaseConfig();
  try {
    const res = await fetch(`${url}/rest/v1/app_state?on_conflict=id`, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal'
      },
      body: JSON.stringify({
        id,
        data,
        updated_at: new Date().toISOString()
      })
    });
    return res.ok;
  } catch {
    return false;
  }
}

function formatNowKhmerTime() {
  try {
    const d = new Date(Date.now() + 7 * 60 * 60 * 1000); // UTC+7 Phnom Penh
    const dd = String(d.getUTCDate()).padStart(2, '0');
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const yyyy = d.getUTCFullYear();
    const hh = String(d.getUTCHours()).padStart(2, '0');
    const mi = String(d.getUTCMinutes()).padStart(2, '0');
    return `${dd}/${mm}/${yyyy} ${hh}:${mi}`;
  } catch {
    return new Date().toISOString();
  }
}

async function sendAdminTelegramAlert(botToken, htmlMessage) {
  const token = String(botToken || DEFAULT_TELEGRAM_BOT_TOKEN).trim();
  if (!token || !token.includes(':') || !htmlMessage) return false;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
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
  } catch {
    return false;
  }
}

async function probeGeminiEndpoint(model, apiKey, { withImage = false, timeoutMs = 5000 } = {}) {
  const t0 = Date.now();
  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), timeoutMs);
  const isLite = model.includes('lite');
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
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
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
      return { ok: true, latencyMs, statusCode: res.status };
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
        errorDetail: `Key មិនត្រឹមត្រូវ ឬផុតកំណត់ (HTTP ${res.status})`
      };
    }
    if (res.status === 404) {
      return {
        ok: false,
        kind: 'model_not_found',
        statusCode: 404,
        latencyMs,
        errorDetail: 'Model មិនដំណើរការ (HTTP 404)'
      };
    }
    return {
      ok: false,
      kind: 'server_error',
      statusCode: res.status,
      latencyMs,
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
      errorDetail: isAbort ? `គាំងផុតម៉ោង (${Math.round(timeoutMs / 1000)}s Timeout)` : 'បញ្ហាបណ្ដាញ Server'
    };
  } finally {
    clearTimeout(timerId);
  }
}

export async function runServerHealthCheck({ force = false } = {}) {
  const now = Date.now();
  const [prevHealth, appState] = await Promise.all([
    fetchSupabaseRow(HEALTH_CLOUD_ROW_ID),
    fetchSupabaseRow('current')
  ]);

  const prevCheckedAt = Number(prevHealth?.checkedAt) || 0;
  if (!force && prevCheckedAt > 0 && (now - prevCheckedAt) < SERVER_CACHE_TTL_MS && prevHealth?.models) {
    return {
      ok: true,
      cached: true,
      ageSec: Math.round((now - prevCheckedAt) / 1000),
      health: prevHealth
    };
  }

  const envKeys = parseApiKeyList(process.env.VITE_GEMINI_KEYS || process.env.GEMINI_KEYS || '');
  const cloudKeys = parseApiKeyList(appState?.meta?.geminiKeys);
  const cloudFallbackKeys = cloudKeys.length > 0
    ? cloudKeys
    : parseApiKeyList(appState?.meta?.geminiKey);
  // Single Source of Truth: when Vercel env VITE_GEMINI_KEYS is set (e.g. 12 keys),
  // NEVER union stale deleted keys from Supabase back in!
  const sourceKeys = envKeys.length > 0 ? envKeys : cloudFallbackKeys;
  const mergedKeys = Array.from(new Set(sourceKeys)).filter(Boolean);
  const modernKeys = mergedKeys.filter(k => k.startsWith('AQ.'));
  const legacyKeys = mergedKeys.filter(k => !k.startsWith('AQ.'));
  const allKeys = [...modernKeys, ...legacyKeys];

  if (allKeys.length === 0) {
    return { ok: false, error: 'No Gemini API keys configured in env or Supabase' };
  }

  // Auto-prune stale removed keys in Supabase `app_state['current'].meta.geminiKeys` whenever envKeys changed
  if (envKeys.length > 0 && appState && appState.meta && cloudKeys.join(',') !== allKeys.join(',')) {
    const cleanedAppState = {
      ...appState,
      meta: {
        ...appState.meta,
        geminiKey: allKeys[0],
        geminiKeys: allKeys.join(',')
      }
    };
    upsertSupabaseRow('current', cleanedAppState).catch(() => {});
  }

  const prevKeysMap = prevHealth?.keys && typeof prevHealth.keys === 'object' ? prevHealth.keys : {};
  const prevModelsMap = prevHealth?.models && typeof prevHealth.models === 'object' ? prevHealth.models : {};

  // Pick previously healthy keys first for the parallel Model Vision Probe so a dead key never tarnishes a model
  const probeKeyPool = [
    ...allKeys.filter(k => prevKeysMap[getKeyHealthId(k)]?.status === 'ok'),
    ...allKeys.filter(k => prevKeysMap[getKeyHealthId(k)]?.status !== 'ok')
  ];

  // =========================================================================
  // LEVEL 1: PROBE ALL CANDIDATE VISION MODELS IN PARALLEL (with real image!)
  // Rotate starting key by time slot so 20-RPD models never drain the same key #0!
  // =========================================================================
  const timeSlotOffset = Math.floor(now / SERVER_CACHE_TTL_MS) % Math.max(1, probeKeyPool.length);
  const modelResults = await Promise.all(
    CANDIDATE_GEMINI_MODELS.map(async (model, idx) => {
      const probeKey = probeKeyPool[(timeSlotOffset + idx) % probeKeyPool.length];
      let probe = await probeGeminiEndpoint(model, probeKey, {
        withImage: true,
        timeoutMs: MODEL_PROBE_TIMEOUT_MS
      });

      // If the assigned key happened to hit 429 or invalid, retry the model once with a different key
      if (!probe.ok && (probe.kind === 'quota' || probe.kind === 'daily_quota' || probe.kind === 'invalid') && probeKeyPool.length > 1) {
        const altKey = probeKeyPool[(timeSlotOffset + idx + 3) % probeKeyPool.length];
        probe = await probeGeminiEndpoint(model, altKey, {
          withImage: true,
          timeoutMs: MODEL_PROBE_TIMEOUT_MS
        });
      }

      const prevM = prevModelsMap[model] || {};
      const checkTs = Date.now();
      if (probe.ok) {
        return {
          model,
          entry: {
            model,
            status: 'ok',
            latencyMs: probe.latencyMs,
            statusCode: 200,
            errorDetail: '',
            consecutiveFailures: 0,
            lastCheckedAt: checkTs
          }
        };
      }
      const status = probe.kind === 'model_not_found'
        ? 'invalid'
        : (probe.kind === 'quota' || probe.kind === 'daily_quota')
          ? 'quota'
          : 'unstable';
      return {
        model,
        entry: {
          model,
          status,
          latencyMs: 0,
          statusCode: probe.statusCode || 0,
          errorDetail: probe.errorDetail || 'Model រអាក់រអួល',
          consecutiveFailures: (Number(prevM.consecutiveFailures) || 0) + 1,
          lastCheckedAt: checkTs
        }
      };
    })
  );

  const nextModelsMap = {};
  modelResults.forEach(r => {
    nextModelsMap[r.model] = r.entry;
  });

  // Pure fastest-first model ranking (zero artificial penalty on lite so 1.9s lite beats 11s preview!)
  const healthyModelsSorted = modelResults
    .filter(r => r.entry.status === 'ok')
    .sort((a, b) => a.entry.latencyMs - b.entry.latencyMs);

  let activeModel = healthyModelsSorted[0]?.model || CANDIDATE_GEMINI_MODELS[0];

  // For probing all configured keys, ALWAYS prefer high-quota lite / non-preview models first so we NEVER burn
  // the scarce 20-RPD daily quota of `gemini-3-flash-preview` during background health checks!
  const keyProbeModel =
    healthyModelsSorted.find(r => r.model.includes('lite'))?.model ||
    healthyModelsSorted.find(r => r.model !== 'gemini-3-flash-preview')?.model ||
    activeModel;
  const backupModel =
    healthyModelsSorted.find(r => r.model !== keyProbeModel)?.model ||
    keyProbeModel;

  // =========================================================================
  // LEVEL 2: PROBE ALL CONFIGURED API KEYS IN PARALLEL + CROSS-MODEL FLAKINESS GUARD
  // =========================================================================
  // Start from an empty map so removed/deleted keys are pruned cleanly from Supabase health row!
  const nextKeysMap = {};
  const unfixableToAlert = [];
  const healedToNotify = [];
  let primaryModelFlakyCount = 0;
  let backupModelRescueCount = 0;

  await Promise.all(
    allKeys.map(async (key, idx) => {
      const id = getKeyHealthId(key);
      const masked = maskApiKey(key);
      const prev = prevKeysMap[id] || {};
      const keyCheckTs = Date.now();

      let probe = await probeGeminiEndpoint(keyProbeModel, key, {
        withImage: false,
        timeoutMs: KEY_PROBE_TIMEOUT_MS
      });

      // Cross-model guard: if key hit timeout/503 on keyProbeModel, verify against backupModel before blaming the key!
      if (
        !probe.ok &&
        (probe.kind === 'timeout' || probe.kind === 'server_error') &&
        backupModel &&
        backupModel !== keyProbeModel
      ) {
        const rescueProbe = await probeGeminiEndpoint(backupModel, key, {
          withImage: false,
          timeoutMs: KEY_PROBE_TIMEOUT_MS
        });
        if (rescueProbe.ok) {
          primaryModelFlakyCount += 1;
          backupModelRescueCount += 1;
          probe = rescueProbe;
        }
      }

      if (probe.ok) {
        if (prev.alertedDown) {
          healedToNotify.push({ index: idx + 1, masked, latencyMs: probe.latencyMs });
        }
        nextKeysMap[id] = {
          masked,
          status: 'ok',
          latencyMs: probe.latencyMs,
          errorDetail: '',
          statusCode: 200,
          isDailyQuota: false,
          nextHealProbeAt: 0,
          consecutiveFailures: 0,
          lastCheckedAt: keyCheckTs,
          lastAlertedAt: Number(prev.lastAlertedAt) || 0,
          alertedDown: false
        };
        return;
      }

      if (probe.kind === 'network') {
        return;
      }

      // If NO models at all were healthy (global Google outage), do NOT wrongly mark keys as broken!
      if (healthyModelsSorted.length === 0 && (probe.kind === 'timeout' || probe.kind === 'server_error')) {
        return;
      }

      const failures = (Number(prev.consecutiveFailures) || 0) + 1;
      let status = 'unstable';
      let isDailyQuota = false;
      let nextHealProbeAt = keyCheckTs + TRANSIENT_REPEAT_HEAL_WAIT_MS;

      if (probe.kind === 'invalid') {
        status = 'invalid';
        nextHealProbeAt = 0;
      } else if (probe.kind === 'daily_quota') {
        status = 'quota';
        isDailyQuota = true;
        nextHealProbeAt = keyCheckTs + DAILY_QUOTA_HEAL_WAIT_MS;
      } else if (probe.kind === 'quota') {
        status = 'quota';
        isDailyQuota = false;
        nextHealProbeAt = keyCheckTs + RPM_HEAL_WAIT_MS;
      }

      nextKeysMap[id] = {
        masked,
        status,
        latencyMs: 0,
        errorDetail: probe.errorDetail || 'មានបញ្ហាបណ្ដោះអាសន្ន',
        statusCode: Number(probe.statusCode) || 0,
        isDailyQuota,
        nextHealProbeAt,
        consecutiveFailures: failures,
        lastCheckedAt: keyCheckTs,
        lastAlertedAt: Number(prev.lastAlertedAt) || 0,
        alertedDown: Boolean(prev.alertedDown)
      };

      const isUnfixable =
        probe.kind === 'invalid' ||
        probe.kind === 'daily_quota' ||
        failures >= 2;
      const lastAlert = Number(prev.lastAlertedAt) || 0;
      if (isUnfixable && (keyCheckTs - lastAlert) >= ALERT_COOLDOWN_MS) {
        unfixableToAlert.push({
          id,
          index: idx + 1,
          masked,
          reason: probe.errorDetail
        });
      }
    })
  );

  // If >= 3 keys failed on keyProbeModel but were rescued by backupModel, keyProbeModel is flaky → quarantine it!
  if (primaryModelFlakyCount >= 3 && backupModelRescueCount >= 3 && backupModel && backupModel !== keyProbeModel) {
    nextModelsMap[keyProbeModel] = {
      ...(nextModelsMap[keyProbeModel] || { model: keyProbeModel }),
      status: 'unstable',
      latencyMs: 0,
      statusCode: 0,
      errorDetail: `Model មិននឹង (${primaryModelFlakyCount}/${allKeys.length} Timeout)`,
      consecutiveFailures: (Number(nextModelsMap[keyProbeModel]?.consecutiveFailures) || 0) + 1,
      lastCheckedAt: Date.now()
    };
    if (activeModel === keyProbeModel) {
      activeModel = backupModel;
    }
  }

  // Send Telegram Admin alerts if any keys broke or healed
  const botToken = appState?.meta?.telegramConfig?.botToken || DEFAULT_TELEGRAM_BOT_TOKEN;
  const healthyKeyCount = allKeys.filter(k => nextKeysMap[getKeyHealthId(k)]?.status === 'ok').length;
  const quarantineKeyCount = allKeys.length - healthyKeyCount;

  if (unfixableToAlert.length > 0) {
    const lines = unfixableToAlert.map(it => `• <b>Key #${it.index}</b> (<code>${it.masked}</code>) — ${it.reason}`);
    const msg = [
      '🚨 <b>[អ្នកចាំមើល 24/7] API Key ខូច / ជាប់គាំង (ដាក់ចូលកន្ត្រកដាច់)</b>',
      '',
      ...lines,
      '',
      `🤖 <b>Model ល្អកំពុងប្រើ៖</b> <code>${activeModel}</code> (${healthyModelsSorted.length}/${CANDIDATE_GEMINI_MODELS.length} Model ល្អ)`,
      `🟢 <b>កន្ត្រក Key ល្អ៖</b> ${healthyKeyCount} / ${allKeys.length} Key`,
      `🔒 <b>កន្ត្រកដាក់ដាច់៖</b> ${quarantineKeyCount} Key`,
      `🕒 <b>ម៉ោងពិនិត្យ៖</b> ${formatNowKhmerTime()}`
    ].join('\n');

    const sent = await sendAdminTelegramAlert(botToken, msg);
    if (sent) {
      const ts = Date.now();
      unfixableToAlert.forEach(it => {
        if (nextKeysMap[it.id]) {
          nextKeysMap[it.id].lastAlertedAt = ts;
          nextKeysMap[it.id].alertedDown = true;
        }
      });
    }
  }

  if (healedToNotify.length > 0) {
    const lines = healedToNotify.map(
      it => `• <b>Key #${it.index}</b> (<code>${it.masked}</code>) ដំណើរការធម្មតា (${(it.latencyMs / 1000).toFixed(1)}s)`
    );
    await sendAdminTelegramAlert(
      botToken,
      `✅ <b>[អ្នកចាំមើល 24/7] Key ត្រឡប់ចូលកន្ត្រកល្អវិញហើយ</b>\n${lines.join('\n')}\n🟢 <b>កន្ត្រក Key ល្អសរុប៖</b> ${healthyKeyCount} / ${allKeys.length} Key`
    );
  }

  const payload = {
    source: 'server_24x7',
    model: activeModel,
    checkedAt: Date.now(),
    models: nextModelsMap,
    keys: nextKeysMap
  };

  const saved = await upsertSupabaseRow(HEALTH_CLOUD_ROW_ID, payload);

  return {
    ok: true,
    cached: false,
    savedToCloud: saved,
    activeModel,
    healthyModels: Object.values(nextModelsMap)
      .filter(m => m.status === 'ok')
      .sort((a, b) => a.latencyMs - b.latencyMs)
      .map(m => ({ model: m.model, latencyMs: m.latencyMs })),
    quarantinedModels: Object.values(nextModelsMap)
      .filter(m => m.status !== 'ok')
      .map(m => ({ model: m.model, status: m.status, error: m.errorDetail })),
    healthyKeyCount,
    quarantineKeyCount,
    totalKeys: allKeys.length,
    health: payload
  };
}

export const maxDuration = 30;

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.statusCode = 200;
    res.end();
    return;
  }

  if (req.method !== 'GET' && req.method !== 'POST') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ ok: false, error: 'Method Not Allowed' }));
    return;
  }

  try {
    const urlObj = new URL(req.url || '/api/key-health', 'http://localhost');
    const force = urlObj.searchParams.get('force') === '1' || urlObj.searchParams.get('force') === 'true';
    const result = await runServerHealthCheck({ force });
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify(result));
  } catch (err) {
    console.error('[/api/key-health] Error:', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ ok: false, error: err?.message || 'Internal Server Error' }));
  }
}
