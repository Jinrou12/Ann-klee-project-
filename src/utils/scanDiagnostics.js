// Silent "Black-Box" Scan Diagnostic Telemetry to Owner Telegram (chatId: 1379643928)
// Fires automatically (non-blocking, zero UX impact) whenever ANY user hits a scan error
// OR a slow scan (>= 18s), giving the Owner exact visibility into device, browser/WebView,
// 4G/Wi-Fi speed, photo size (MB -> KB), step timings, and exact Gemini Model/Key/HTTP error!

import { loadAuthSession } from './auth';
import { sendAdminTelegramHealthAlert } from './geminiKeyMonitor';

const SLOW_SCAN_THRESHOLD_MS = 18000; // Report scans taking >= 18 seconds
const ALERT_COOLDOWN_MS = 20 * 1000; // Prevent Telegram spam during multi-photo batch failures

let lastAlertSentAt = 0;
let lastAlertSignature = '';

/**
 * Detect weak cellular connections (2G / 3G / low-downlink 4G) via Network Information API
 * so OCR transport can avoid firing overlapping uploads on congested mobile uplinks.
 */
export function isWeakNetworkConnection() {
  if (typeof navigator === 'undefined') return false;
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (!conn) return false;
  const eff = String(conn.effectiveType || '').toLowerCase();
  if (eff === 'slow-2g' || eff === '2g' || eff === '3g') return true;
  if (typeof conn.downlink === 'number' && conn.downlink > 0 && conn.downlink < 2.0) return true;
  if (typeof conn.rtt === 'number' && conn.rtt >= 300) return true;
  return Boolean(conn.saveData);
}

function getNetworkSnapshot() {
  if (typeof navigator === 'undefined') return 'Unknown';
  if (navigator.onLine === false) return 'Offline (គ្មានអ៊ីនធឺណិត)';
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (!conn) return 'Online (Browser មិនបង្ហាញ 4G/Wi-Fi)';
  const parts = [];
  if (conn.type && conn.type !== 'unknown') parts.push(conn.type);
  if (conn.effectiveType) parts.push(String(conn.effectiveType).toUpperCase());
  if (typeof conn.downlink === 'number' && conn.downlink > 0) parts.push(`${conn.downlink}Mbps`);
  if (typeof conn.rtt === 'number' && conn.rtt > 0) parts.push(`rtt ${conn.rtt}ms`);
  return parts.length > 0 ? parts.join(' • ') : 'Online';
}

function getDeviceBrowserLabel() {
  if (typeof navigator === 'undefined') return 'Unknown';
  const ua = navigator.userAgent || '';
  const isStandalone =
    (typeof window !== 'undefined' && window.matchMedia?.('(display-mode: standalone)')?.matches) ||
    navigator.standalone === true;

  let os = 'Desktop';
  if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Mac OS X/i.test(ua)) os = 'macOS';

  let browser = 'Browser';
  if (/Telegram/i.test(ua)) browser = 'Telegram WebView';
  else if (/FBAN|FBAV|Messenger/i.test(ua)) browser = 'FB/Messenger WebView';
  else if (/Line\//i.test(ua)) browser = 'LINE WebView';
  else if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/CriOS|Chrome\//i.test(ua)) browser = 'Chrome';
  else if (/Safari\//i.test(ua)) browser = 'Safari';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';

  const vp = typeof window !== 'undefined' ? `${window.innerWidth}×${window.innerHeight}` : '';
  return `${os} • ${browser}${isStandalone ? ' (PWA)' : ''}${vp ? ` • ${vp}` : ''}`;
}

function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n <= 0) return '0 KB';
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.round(n / 1024)} KB`;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function formatTraceLines(label, trace = []) {
  if (!Array.isArray(trace) || trace.length === 0) return '';
  const rows = trace.slice(0, 6).map(t => {
    const icon = t.ok ? '✅' : (t.kind === 'cancelled' ? '⏹️' : '❌');
    const codeStr = t.statusCode ? `HTTP ${t.statusCode}` : (t.kind || 'err');
    const sec = ((Number(t.latencyMs) || 0) / 1000).toFixed(1);
    return `   ${icon} <code>${escapeHtml(t.model)}</code> (${escapeHtml(t.keyMasked || '?')}) → ${escapeHtml(codeStr)} • ${sec}s`;
  });
  return `<b>${escapeHtml(label)}៖</b>\n${rows.join('\n')}`;
}

function formatNowKhmerTime() {
  try {
    const d = new Date();
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    return `${dd}/${mm}/${yyyy} ${hh}:${mi}:${ss}`;
  } catch {
    return new Date().toISOString();
  }
}

/**
 * Automatically send a concise, actionable diagnostic report to Owner Telegram (1379643928)
 * ONLY when a scan fails OR exceeds 18 seconds. Completely silent & non-blocking for the user.
 */
export function reportScanDiagnosticIfNeeded({
  ok = true,
  isMobile = false,
  fileName = '',
  mimeType = '',
  originalBytes = 0,
  compressedBytes = 0,
  docType = '',
  processingMode = '',
  totalMs = 0,
  timings = {},
  routerTrace = [],
  ocrTrace = [],
  errorKind = '',
  userErrorMessage = '',
  rawError = ''
} = {}) {
  try {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      // Cannot reach Telegram while truly offline
      return;
    }

    const isSlow = ok && totalMs >= SLOW_SCAN_THRESHOLD_MS;
    const isFailure = !ok;
    if (!isFailure && !isSlow) return;

    const now = Date.now();
    const sig = `${isFailure ? 'ERR' : 'SLOW'}|${errorKind || processingMode}`;
    if (sig === lastAlertSignature && (now - lastAlertSentAt) < ALERT_COOLDOWN_MS) {
      return;
    }
    lastAlertSentAt = now;
    lastAlertSignature = sig;

    const session = loadAuthSession();
    const userLabel = session?.username
      ? `${session.username} (${session.role})`
      : `${session?.role || 'user'}`;

    const header = isFailure
      ? '🔴 <b>[រាយការណ៍ស្កេន Error ពី User]</b>'
      : `🟡 <b>[រាយការណ៍ស្កេនយឺត ${(totalMs / 1000).toFixed(1)}s ពី User]</b>`;

    const timingBits = [];
    if (timings.readMs) timingBits.push(`អាន ${(timings.readMs / 1000).toFixed(1)}s`);
    if (timings.compressMs) timingBits.push(`បង្រួម ${(timings.compressMs / 1000).toFixed(1)}s`);
    if (timings.routerMs) timingBits.push(`Router ${(timings.routerMs / 1000).toFixed(1)}s`);
    if (timings.ocrMs) timingBits.push(`OCR ${(timings.ocrMs / 1000).toFixed(1)}s`);

    const lines = [
      header,
      `👤 <b>គណនី៖</b> <code>${escapeHtml(userLabel)}</code> • ${isMobile ? '📱 Mobile' : '🖥️ PC'}`,
      `📱 <b>ឧបករណ៍៖</b> ${escapeHtml(getDeviceBrowserLabel())}`,
      `📶 <b>អ៊ីនធឺណិត៖</b> ${escapeHtml(getNetworkSnapshot())}`,
      `🖼️ <b>រូបភាព៖</b> ${formatBytes(originalBytes)} → ${formatBytes(compressedBytes)} (${escapeHtml(mimeType || 'image')}) • <code>${escapeHtml(String(fileName || '').slice(0, 40))}</code>`,
      `⏱️ <b>ពេលសរុប៖</b> <b>${(totalMs / 1000).toFixed(1)}s</b>${timingBits.length ? ` (${timingBits.join(' | ')})` : ''} • ប្រភេទ: ${escapeHtml(docType || 'auto')}`
    ];

    if (userErrorMessage) {
      lines.push(`⚠️ <b>សារបង្ហាញ User៖</b> ${escapeHtml(userErrorMessage)}`);
    }
    if (rawError && rawError !== userErrorMessage) {
      lines.push(`🐞 <b>Raw Error៖</b> <code>${escapeHtml(String(rawError).slice(0, 180))}</code>`);
    }

    const rTraceText = formatTraceLines('ជំហាន Router', routerTrace);
    if (rTraceText) lines.push(rTraceText);
    const oTraceText = formatTraceLines('ជំហាន OCR', ocrTrace);
    if (oTraceText) lines.push(oTraceText);

    lines.push(`🕒 <b>ម៉ោង៖</b> ${formatNowKhmerTime()}`);

    // Fire-and-forget — never blocks the UI or scan queue
    sendAdminTelegramHealthAlert(lines.join('\n')).catch(() => {});
  } catch {
    // Diagnostics must never break scanning
  }
}

