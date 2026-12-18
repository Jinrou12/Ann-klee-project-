// Dedicated Supabase Storage Photo Service (`school-photos` public bucket)
// Stores lightweight 4x6 portrait JPEGs (~20-30KB) in Storage and returns tiny public HTTPS URLs
// so `app_state` & browser `localStorage` stay fast forever — with Triple-Layer Storage Alerts!
import { supabase } from './supabaseClient';
import { processPortraitPhoto4x6, capturePortrait4x6FromVideo } from './teacherOnlineIntake';
import { DEFAULT_TELEGRAM_CONFIG, DEFAULT_SUBSCRIBERS, cleanBotToken } from './telegramService';

export const PHOTO_STORAGE_BUCKET = 'school-photos';
export const PHOTO_STORAGE_HEALTH_ROW_ID = 'photo_storage_health_v1';
export const SUPABASE_FREE_STORAGE_LIMIT_BYTES = 1024 * 1024 * 1024; // 1 GB Free Tier
export const STORAGE_WARNING_THRESHOLD_RATIO = 0.8; // Alert admin early at >= 80% (~800 MB)

const LOCAL_HEALTH_KEY = 'ann_klee_photo_storage_health_v1';
const LOCAL_ALERT_THROTTLE_KEY = 'ann_klee_photo_alert_last_tg_v1';
const LAST_QUOTA_SCAN_KEY = 'ann_klee_photo_quota_scan_at_v1';

/**
 * 1-Time Supabase SQL Editor setup snippet to create the public `school-photos` bucket and policies.
 */
export const SUPABASE_PHOTO_BUCKET_SQL = `-- បង្កើតឃ្លាំងផ្ទុករូបភាព ៤×៦ (school-photos) តែ ១ ដងគត់ក្នុង Supabase SQL Editor
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('school-photos', 'school-photos', true, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Public read school photos" ON storage.objects;
CREATE POLICY "Public read school photos"
ON storage.objects FOR SELECT
USING (bucket_id = 'school-photos');

DROP POLICY IF EXISTS "Public upload school photos" ON storage.objects;
CREATE POLICY "Public upload school photos"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'school-photos');

DROP POLICY IF EXISTS "Public update school photos" ON storage.objects;
CREATE POLICY "Public update school photos"
ON storage.objects FOR UPDATE
USING (bucket_id = 'school-photos');

DROP POLICY IF EXISTS "Public delete school photos" ON storage.objects;
CREATE POLICY "Public delete school photos"
ON storage.objects FOR DELETE
USING (bucket_id = 'school-photos');`;

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function dataUrlToBlob(dataUrl) {
  const parts = String(dataUrl || '').split(',');
  if (parts.length < 2) throw new Error('ទម្រង់រូបភាពមិនត្រឹមត្រូវទេ');
  const mimeMatch = parts[0].match(/data:([^;]+);base64/i);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(parts[1]);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export function isValidPhotoSrc(src) {
  if (typeof src !== 'string') return false;
  const s = src.trim();
  return s.startsWith('https://') || s.startsWith('http://') || s.startsWith('data:image/');
}

/**
 * Classify Supabase Storage errors into clear Khmer messages for both end-users and admins.
 */
export function classifyStorageError(err) {
  const status = Number(err?.statusCode || err?.status || 0);
  const raw = String(err?.message || err?.error || err || '').trim();
  const lower = raw.toLowerCase();

  if (
    status === 507 ||
    status === 402 ||
    /quota|storage.*full|exceeded|limit.*reached|insufficient.*storage|payload too large|max.*size/i.test(lower)
  ) {
    return {
      code: 'STORAGE_FULL',
      severity: 'critical',
      userMessage:
        '⚠️ ឃ្លាំងផ្ទុករូបភាព (Supabase Storage) ពេញហើយ មិនអាច Upload រូបបានទេ! ប្រព័ន្ធបានផ្ញើសារដាស់តឿនទៅអ្នកគ្រប់គ្រងសាលាភ្លាមហើយ — សូមទំនាក់ទំនងរដ្ឋបាលសាលា។',
      adminTitle: '🚨 ឃ្លាំងផ្ទុករូបភាព (Supabase Storage) ពេញហើយ!',
      raw
    };
  }

  if (
    status === 404 ||
    /bucket.*not.*found|does not exist|not found/i.test(lower)
  ) {
    return {
      code: 'BUCKET_MISSING',
      severity: 'critical',
      userMessage:
        '⚠️ មិនទាន់បានបង្កើតឃ្លាំងផ្ទុករូប (Bucket "school-photos") ក្នុង Supabase នៅឡើយទេ! សូមប្រាប់អ្នកគ្រប់គ្រងសាលាបើកឃ្លាំងរូបជាមុនសិន។',
      adminTitle: '⚙️ មិនទាន់បានបង្កើត Bucket "school-photos" ក្នុង Supabase',
      raw
    };
  }

  if (
    status === 401 ||
    status === 403 ||
    /row-level security|permission|unauthorized|forbidden|policy|not allowed/i.test(lower)
  ) {
    return {
      code: 'PERMISSION_DENIED',
      severity: 'critical',
      userMessage:
        '⚠️ មិនមានសិទ្ធិផ្ទុករូបចូលឃ្លាំង Supabase Storage ទេ! សូមប្រាប់អ្នកគ្រប់គ្រងពិនិត្យ Policy របស់ Bucket "school-photos"។',
      adminTitle: '🔒 ជាប់សិទ្ធិ Policy លើ Bucket "school-photos"',
      raw
    };
  }

  if (
    (typeof navigator !== 'undefined' && navigator.onLine === false) ||
    /failed to fetch|networkerror|load failed|timeout|abort/i.test(lower)
  ) {
    return {
      code: 'NETWORK_ERROR',
      severity: 'warning',
      userMessage:
        '⚠️ មិនអាច Upload រូបបានទេដោយសារដាច់អ៊ីនធឺណិត ឬសេវាយឺត! សូមពិនិត្យអ៊ីនធឺណិត រួចសាកល្បងម្ដងទៀត។',
      adminTitle: '🌐 Upload រូបមិនចូលដោយសារបណ្ដាញអ៊ីនធឺណិត',
      raw
    };
  }

  return {
    code: 'UPLOAD_FAILED',
    severity: 'critical',
    userMessage: `⚠️ មិនអាចផ្ទុករូបភាពទៅ Cloud បានទេ (${raw || 'Unknown error'})។ សូមសាកម្ដងទៀត ឬប្រាប់អ្នកគ្រប់គ្រងសាលា!`,
    adminTitle: '⚠️ បញ្ហា Upload រូបភាពទៅ Supabase Storage',
    raw
  };
}

function readLocalHealth() {
  try {
    const raw = localStorage.getItem(LOCAL_HEALTH_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeLocalHealth(healthObj) {
  try {
    localStorage.setItem(LOCAL_HEALTH_KEY, JSON.stringify(healthObj));
  } catch {
    // ignore
  }
}

/**
 * Layer 2 Alert: Send throttled Telegram warning to school admins when Storage fails or reaches >= 80%.
 */
async function sendTelegramStorageAlert({ code, title, detail, usedMb = null, pct = null }) {
  try {
    // Anti-spam throttle: max 1 alert per error code per 60 minutes on this browser
    const throttleKey = `${LOCAL_ALERT_THROTTLE_KEY}_${code}`;
    const lastAt = Number(localStorage.getItem(throttleKey) || 0);
    if (Date.now() - lastAt < 60 * 60 * 1000) return;

    const token = cleanBotToken(DEFAULT_TELEGRAM_CONFIG.botToken);
    if (!token) return;
    const recipients = DEFAULT_SUBSCRIBERS.slice(0, 3);
    const nowStr = new Date().toLocaleString('km-KH', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });

    const lines = [
      `<b>${escapeHtml(title)}</b>`,
      '🏫 <b>ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង</b>',
      `📦 Bucket៖ <code>${PHOTO_STORAGE_BUCKET}</code>`,
      ...(usedMb !== null && pct !== null
        ? [`📊 ទំហំប្រើប្រាស់៖ <b>${usedMb.toFixed(1)} MB / 1024 MB (${pct.toFixed(1)}%)</b>`]
        : []),
      `📝 ព័ត៌មានបន្ថែម៖ ${escapeHtml(detail)}`,
      `🕒 ម៉ោងដាស់តឿន៖ ${escapeHtml(nowStr)}`,
      '💡 <i>សូមបើក App ឬ Supabase Dashboard ដើម្បីពិនិត្យឃ្លាំងរូបភាព។</i>'
    ];

    await Promise.allSettled(
      recipients.map((r) =>
        fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: r.chatId,
            text: lines.join('\n'),
            parse_mode: 'HTML'
          })
        })
      )
    );

    try {
      localStorage.setItem(throttleKey, String(Date.now()));
    } catch {
      // ignore
    }
  } catch {
    // non-blocking
  }
}

/**
 * Layer 3 Alert State: Save health snapshot to `app_state` row `photo_storage_health_v1` + dispatch live event.
 */
async function persistPhotoStorageHealth(healthObj) {
  const stamped = {
    ...healthObj,
    updatedAt: new Date().toISOString()
  };
  writeLocalHealth(stamped);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('photo-storage-health-changed', { detail: stamped }));
  }
  if (supabase) {
    try {
      await supabase.from('app_state').upsert(
        {
          id: PHOTO_STORAGE_HEALTH_ROW_ID,
          data: stamped,
          updated_at: stamped.updatedAt
        },
        { onConflict: 'id' }
      );
    } catch {
      // non-blocking
    }
  }
  return stamped;
}

export async function fetchPhotoStorageHealth() {
  const local = readLocalHealth();
  if (!supabase) return local;
  try {
    const { data, error } = await supabase
      .from('app_state')
      .select('data, updated_at')
      .eq('id', PHOTO_STORAGE_HEALTH_ROW_ID)
      .maybeSingle();
    if (error || !data?.data) return local;
    const merged = { ...data.data, updatedAt: data.data.updatedAt || data.updated_at || null };
    writeLocalHealth(merged);
    return merged;
  } catch {
    return local;
  }
}

export async function dismissPhotoStorageAlert() {
  const current = await fetchPhotoStorageHealth();
  return persistPhotoStorageHealth({
    ...(current || {}),
    status: 'ok',
    code: null,
    message: '',
    dismissedAt: new Date().toISOString()
  });
}

/**
 * Estimate total bytes used in `school-photos` (`teachers` + `students` folders).
 * Fires an 80% early-warning alert (both in-app & Telegram) if nearing the 1 GB free tier limit.
 */
export async function checkPhotoStorageQuota({ force = false } = {}) {
  if (!supabase) return null;
  if (!force) {
    const lastScan = Number(localStorage.getItem(LAST_QUOTA_SCAN_KEY) || 0);
    if (Date.now() - lastScan < 10 * 60 * 1000) return null;
  }
  try {
    localStorage.setItem(LAST_QUOTA_SCAN_KEY, String(Date.now()));
  } catch {
    // ignore
  }

  try {
    let totalBytes = 0;
    let totalFiles = 0;
    for (const folder of ['teachers', 'students']) {
      const { data, error } = await supabase.storage
        .from(PHOTO_STORAGE_BUCKET)
        .list(folder, { limit: 1000, sortBy: { column: 'created_at', order: 'desc' } });
      if (error) {
        const classified = classifyStorageError(error);
        if (classified.code === 'BUCKET_MISSING' || classified.code === 'PERMISSION_DENIED') {
          await persistPhotoStorageHealth({
            status: 'error',
            code: classified.code,
            title: classified.adminTitle,
            message: classified.userMessage,
            rawError: classified.raw
          });
        }
        return null;
      }
      if (Array.isArray(data)) {
        data.forEach((f) => {
          if (!f?.name || f.name.endsWith('/')) return;
          totalFiles += 1;
          totalBytes += Number(f?.metadata?.size || 28000);
        });
      }
    }

    const usedMb = totalBytes / (1024 * 1024);
    const ratio = totalBytes / SUPABASE_FREE_STORAGE_LIMIT_BYTES;
    const pct = ratio * 100;

    if (ratio >= STORAGE_WARNING_THRESHOLD_RATIO) {
      const warnMsg = `ឃ្លាំងផ្ទុករូបភាពប្រើអស់ ${usedMb.toFixed(1)} MB / 1024 MB (${pct.toFixed(1)}%) — ជិតពេញហើយ! សូមពិនិត្យលុបរូបចាស់ ឬពង្រីក Storage។`;
      await persistPhotoStorageHealth({
        status: 'warning',
        code: 'STORAGE_NEAR_FULL',
        title: '⚠️ ឃ្លាំងផ្ទុករូបភាពជិតពេញហើយ (≥ 80%)',
        message: warnMsg,
        usedBytes: totalBytes,
        usedMb,
        totalFiles,
        pct
      });
      sendTelegramStorageAlert({
        code: 'STORAGE_NEAR_FULL',
        title: '⚠️ ឃ្លាំងផ្ទុករូបភាពជិតពេញហើយ (≥ 80%)',
        detail: warnMsg,
        usedMb,
        pct
      }).catch(() => {});
    } else {
      await persistPhotoStorageHealth({
        status: 'ok',
        code: null,
        title: '',
        message: '',
        usedBytes: totalBytes,
        usedMb,
        totalFiles,
        pct
      });
    }

    return { totalBytes, usedMb, totalFiles, pct };
  } catch {
    return null;
  }
}

/**
 * Main Entry: Process any image file/blob (or pre-cropped 4x6 DataURL) -> Upload to Supabase Storage `school-photos`
 * -> Return crisp public HTTPS URL.
 * Guarantees immediate Khmer alert on screen + Telegram admin alert + In-App banner if Storage is full or fails!
 */
export async function uploadPortrait4x6ToStorage(
  fileOrBlobOrDataUrl,
  { category = 'students', entityHint = 'photo' } = {}
) {
  if (!supabase) {
    const msg = '⚠️ មិនទាន់បានភ្ជាប់ប្រព័ន្ធ Supabase Storage ទេ — មិនអាច Upload រូបបានឡើយ!';
    throw new Error(msg);
  }

  // 1. Auto-crop & compress to lightweight 4x6 portrait JPEG (~20-30KB)
  const dataUrl =
    typeof fileOrBlobOrDataUrl === 'string' && fileOrBlobOrDataUrl.startsWith('data:image/')
      ? fileOrBlobOrDataUrl
      : await processPortraitPhoto4x6(fileOrBlobOrDataUrl, {
          targetWidth: 312,
          targetHeight: 384,
          quality: 0.84
        });

  const jpegBlob = dataUrlToBlob(dataUrl);
  const safeFolder = category === 'teachers' ? 'teachers' : 'students';
  const safeHint = String(entityHint || 'photo')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 24) || 'photo';
  const rand = Math.random().toString(36).slice(2, 7);
  const objectPath = `${safeFolder}/${safeHint}_${Date.now()}_${rand}.jpg`;

  // 2. Upload to Supabase Storage with 1-year CDN/Browser Cache (minimizes monthly egress!)
  const { error: uploadError } = await supabase.storage
    .from(PHOTO_STORAGE_BUCKET)
    .upload(objectPath, jpegBlob, {
      contentType: 'image/jpeg',
      cacheControl: '31536000',
      upsert: false
    });

  if (uploadError) {
    const classified = classifyStorageError(uploadError);
    // Record health alert & fire Telegram alert for any non-network failure (Storage Full / Bucket Missing / Policy)
    if (classified.code !== 'NETWORK_ERROR') {
      persistPhotoStorageHealth({
        status: 'error',
        code: classified.code,
        title: classified.adminTitle,
        message: classified.userMessage,
        rawError: classified.raw
      }).catch(() => {});

      sendTelegramStorageAlert({
        code: classified.code,
        title: classified.adminTitle,
        detail: `${classified.userMessage} (${classified.raw || 'No raw detail'})`
      }).catch(() => {});
    }
    const err = new Error(classified.userMessage);
    err.storageCode = classified.code;
    throw err;
  }

  const { data: pubData } = supabase.storage.from(PHOTO_STORAGE_BUCKET).getPublicUrl(objectPath);
  const publicUrl = pubData?.publicUrl || '';
  if (!publicUrl) {
    throw new Error('⚠️ Upload រូបរួច តែមិនទទួលបាន Link រូបពី Supabase ទេ!');
  }

  // Non-blocking background quota audit (alerts early if >= 80% used)
  checkPhotoStorageQuota({ force: false }).catch(() => {});

  return {
    publicUrl,
    objectPath,
    sizeBytes: jpegBlob.size
  };
}

/**
 * Capture directly from webcam video element and upload immediately to Supabase Storage.
 */
export async function captureAndUploadPortrait4x6(videoEl, opts = {}) {
  const dataUrl = capturePortrait4x6FromVideo(videoEl, { mirror: true });
  return uploadPortrait4x6ToStorage(dataUrl, opts);
}

/**
 * Resize & compress a full-page document photo (e.g. Enrollment Form / Birth Certificate)
 * while strictly preserving its original document aspect ratio (NO 4x6 portrait crop!).
 */
async function processDocumentPhotoDataUrl(fileOrBlobOrDataUrl, { maxSide = 1400, quality = 0.84 } = {}) {
  if (typeof fileOrBlobOrDataUrl === 'string' && fileOrBlobOrDataUrl.startsWith('data:image/')) {
    return fileOrBlobOrDataUrl;
  }
  if (!fileOrBlobOrDataUrl) {
    throw new Error('⚠️ មិនមានឯកសាររូបភាពសម្រាប់ផ្ទុកទេ!');
  }

  let bitmap = null;
  let imgEl = null;
  let objUrl = '';
  try {
    let srcW = 0;
    let srcH = 0;
    if (typeof createImageBitmap === 'function' && fileOrBlobOrDataUrl instanceof Blob) {
      bitmap = await createImageBitmap(fileOrBlobOrDataUrl);
      srcW = bitmap.width;
      srcH = bitmap.height;
    } else {
      objUrl = URL.createObjectURL(fileOrBlobOrDataUrl);
      imgEl = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('⚠️ មិនអាចអានឯកសាររូបភាពបានទេ!'));
        img.src = objUrl;
      });
      srcW = imgEl.naturalWidth || imgEl.width;
      srcH = imgEl.naturalHeight || imgEl.height;
    }
    if (!srcW || !srcH) {
      throw new Error('⚠️ ទំហំរូបភាពមិនត្រឹមត្រូវទេ!');
    }

    const scale = Math.min(1, maxSide / Math.max(srcW, srcH));
    const dstW = Math.max(1, Math.round(srcW * scale));
    const dstH = Math.max(1, Math.round(srcH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = dstW;
    canvas.height = dstH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('⚠️ Browser មិនគាំទ្រការបង្ហាប់រូបភាពទេ!');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, dstW, dstH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (bitmap) ctx.drawImage(bitmap, 0, 0, dstW, dstH);
    else ctx.drawImage(imgEl, 0, 0, dstW, dstH);

    let dataUrl = canvas.toDataURL('image/jpeg', quality);
    if (dataUrl.length > 1_200_000) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.72);
    }
    return dataUrl;
  } finally {
    if (bitmap && typeof bitmap.close === 'function') {
      try {
        bitmap.close();
      } catch {
        // ignore
      }
    }
    if (objUrl) URL.revokeObjectURL(objUrl);
  }
}

/**
 * Capture full-page document frame from live webcam video WITHOUT mirroring (so Khmer text stays readable!).
 */
function captureDocumentFrameFromVideo(videoEl, { maxSide = 1400, quality = 0.86 } = {}) {
  const vw = videoEl?.videoWidth || 0;
  const vh = videoEl?.videoHeight || 0;
  if (!vw || !vh) {
    throw new Error('⚠️ កាមេរ៉ាមិនទាន់រួចរាល់ទេ សូមរង់ចាំ ១ វិនាទី!');
  }
  const scale = Math.min(1, maxSide / Math.max(vw, vh));
  const dstW = Math.max(1, Math.round(vw * scale));
  const dstH = Math.max(1, Math.round(vh * scale));
  const canvas = document.createElement('canvas');
  canvas.width = dstW;
  canvas.height = dstH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('⚠️ Browser មិនគាំទ្រការថតរូបភាពទេ!');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, dstW, dstH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(videoEl, 0, 0, dstW, dstH);
  let dataUrl = canvas.toDataURL('image/jpeg', quality);
  if (dataUrl.length > 1_200_000) {
    dataUrl = canvas.toDataURL('image/jpeg', 0.72);
  }
  return dataUrl;
}

/**
 * Upload a full-page document photo (Enrollment Form / Birth Certificate) preserving full document aspect ratio.
 */
export async function uploadDocumentPhotoToStorage(
  fileOrBlobOrDataUrl,
  { category = 'students', entityHint = 'doc' } = {}
) {
  if (!supabase) {
    throw new Error('⚠️ មិនទាន់បានភ្ជាប់ប្រព័ន្ធ Supabase Storage ទេ — មិនអាចផ្ទុករូបបានឡើយ!');
  }

  const dataUrl = await processDocumentPhotoDataUrl(fileOrBlobOrDataUrl, {
    maxSide: 1400,
    quality: 0.84
  });

  const jpegBlob = dataUrlToBlob(dataUrl);
  const safeFolder = category === 'teachers' ? 'teachers' : 'students';
  const safeHint =
    String(entityHint || 'doc')
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 28) || 'doc';
  const rand = Math.random().toString(36).slice(2, 7);
  const objectPath = `${safeFolder}/${safeHint}_${Date.now()}_${rand}.jpg`;

  const { error: uploadError } = await supabase.storage
    .from(PHOTO_STORAGE_BUCKET)
    .upload(objectPath, jpegBlob, {
      contentType: 'image/jpeg',
      cacheControl: '31536000',
      upsert: false
    });

  if (uploadError) {
    const classified = classifyStorageError(uploadError);
    if (classified.code !== 'NETWORK_ERROR') {
      persistPhotoStorageHealth({
        status: 'error',
        code: classified.code,
        title: classified.adminTitle,
        message: classified.userMessage,
        rawError: classified.raw
      }).catch(() => {});

      sendTelegramStorageAlert({
        code: classified.code,
        title: classified.adminTitle,
        detail: `${classified.userMessage} (${classified.raw || 'No raw detail'})`
      }).catch(() => {});
    }
    const err = new Error(classified.userMessage);
    err.storageCode = classified.code;
    throw err;
  }

  const { data: pubData } = supabase.storage.from(PHOTO_STORAGE_BUCKET).getPublicUrl(objectPath);
  const publicUrl = pubData?.publicUrl || '';
  if (!publicUrl) {
    throw new Error('⚠️ ផ្ទុករូបឯកសាររួច តែមិនទទួលបាន Link រូបពី Supabase ទេ!');
  }

  checkPhotoStorageQuota({ force: false }).catch(() => {});

  return {
    publicUrl,
    objectPath,
    sizeBytes: jpegBlob.size
  };
}

/**
 * Capture full-page document directly from webcam video (unmirrored) and upload to Supabase Storage.
 */
export async function captureAndUploadDocumentPhoto(videoEl, opts = {}) {
  const dataUrl = captureDocumentFrameFromVideo(videoEl);
  return uploadDocumentPhotoToStorage(dataUrl, opts);
}

/**
 * Best-effort delete of an old photo from Supabase Storage when replaced or deleted by admin.
 */
export async function deletePhotoFromStorageByUrl(photoUrl) {
  if (!supabase || typeof photoUrl !== 'string') return;
  const marker = `/storage/v1/object/public/${PHOTO_STORAGE_BUCKET}/`;
  const idx = photoUrl.indexOf(marker);
  if (idx < 0) return;
  const objectPath = decodeURIComponent(photoUrl.slice(idx + marker.length).split('?')[0]);
  if (!objectPath) return;
  try {
    await supabase.storage.from(PHOTO_STORAGE_BUCKET).remove([objectPath]);
  } catch {
    // non-blocking cleanup
  }
}
