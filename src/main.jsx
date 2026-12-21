import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './App.css'
import { parsePublicTeacherHrRoute } from './utils/teacherOnlineIntake.js'
import { parsePublicStudentEnrollRoute } from './utils/studentOnlineEnroll.js'
import { parsePublicSeatingRoute } from './utils/classroomSeating.js'

const App = lazy(() => import('./App.jsx'))
const PublicTeacherApplyPage = lazy(() => import('./components/PublicTeacherApplyPage.jsx'))
const PublicTeacherCertPage = lazy(() => import('./components/PublicTeacherCertPage.jsx'))
const PublicTeacherLeavePage = lazy(() => import('./components/PublicTeacherLeavePage.jsx'))
const PublicStudentEnrollPage = lazy(() => import('./components/PublicStudentEnrollPage.jsx'))
const PublicClassroomSeatingPage = lazy(() => import('./components/PublicClassroomSeatingPage.jsx'))

function RootLoadingFallback() {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        background: '#f8fafc',
        color: '#78350f',
        fontFamily: "'Kantumruy Pro', system-ui, sans-serif",
        padding: 24,
        textAlign: 'center'
      }}
    >
      <img
        src="/logo-header.png"
        alt=""
        width={56}
        height={56}
        style={{ borderRadius: '50%', boxShadow: '0 4px 14px rgba(120,53,15,0.18)', background: '#fff', padding: 3 }}
      />
      <div style={{ fontWeight: 700, fontSize: 15 }}>កំពុងបើកប្រព័ន្ធរដ្ឋបាល...</div>
    </div>
  );
}

const PUBLIC_TEACHER_APPLY_ROUTE =
  parsePublicTeacherHrRoute() ||
  parsePublicStudentEnrollRoute() ||
  parsePublicSeatingRoute();

// Ensure viewport meta always allows 2-finger pinch-to-zoom even if Home Screen PWA cached an older index.html
const vpMeta = document.querySelector('meta[name="viewport"]');
if (vpMeta) {
  vpMeta.setAttribute(
    'content',
    'width=device-width, initial-scale=1.0, minimum-scale=1.0, maximum-scale=5.0, user-scalable=yes, viewport-fit=cover'
  );
}

// Capture PWA install prompt early before React mounts
window.__deferredPwaPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  window.__deferredPwaPrompt = e;
  window.dispatchEvent(new Event('pwa-prompt-ready'));
});

// Mobile PWA detection (strictly scoped to /mobile so Desktop PC browsers are untouched)
function isMobilePwaRuntime() {
  if (typeof window === 'undefined') return false;
  const isStandalone =
    Boolean(window.matchMedia?.('(display-mode: standalone)')?.matches) ||
    window.navigator?.standalone === true;
  const isMobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
  return Boolean(isMobileUa || (isStandalone && window.innerWidth <= 1024));
}

const RUNNING_ENTRY_SCRIPT_SRC =
  typeof document !== 'undefined'
    ? document.querySelector('script[type="module"][src]')?.getAttribute('src') || ''
    : '';
const IS_PRODUCTION_BUNDLE =
  Boolean(RUNNING_ENTRY_SCRIPT_SRC) && RUNNING_ENTRY_SCRIPT_SRC.includes('/assets/');

let activeSwRegistration = null;
let lastMobileUpdateCheckAt = 0;
let isMobileUpdateReloading = false;

async function checkMobilePwaForFreshDeploy() {
  if (!isMobilePwaRuntime() || isMobileUpdateReloading) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  const now = Date.now();
  if (now - lastMobileUpdateCheckAt < 8000) return;
  lastMobileUpdateCheckAt = now;

  if (activeSwRegistration && typeof activeSwRegistration.update === 'function') {
    activeSwRegistration.update().catch(() => {});
  }

  if (!IS_PRODUCTION_BUNDLE) return;

  try {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 3500) : null;
    const res = await fetch(`/?_pwa_v=${now}`, {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' },
      ...(controller ? { signal: controller.signal } : {})
    });
    if (timer) clearTimeout(timer);
    if (!res.ok) return;
    const html = await res.text();
    const match = html.match(/<script[^>]+type=["']module["'][^>]+src=["']([^"']+)["']/i);
    const remoteScriptSrc = match?.[1] || '';
    if (
      remoteScriptSrc &&
      remoteScriptSrc.includes('/assets/') &&
      remoteScriptSrc !== RUNNING_ENTRY_SCRIPT_SRC
    ) {
      let alreadyReloadedFor = '';
      try {
        alreadyReloadedFor = sessionStorage.getItem('ann_klee_pwa_reloaded_src') || '';
      } catch {
        // ignore storage errors
      }
      if (alreadyReloadedFor !== remoteScriptSrc) {
        try {
          sessionStorage.setItem('ann_klee_pwa_reloaded_src', remoteScriptSrc);
        } catch {
          // ignore storage errors
        }
        isMobileUpdateReloading = true;
        window.location.reload();
      }
    }
  } catch {
    // Offline or network timeout: stay safely on cached PWA without interruption
  }
}

if (!PUBLIC_TEACHER_APPLY_ROUTE && 'serviceWorker' in navigator) {
  const hadControllerAtBoot = Boolean(navigator.serviceWorker.controller);

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        activeSwRegistration = reg;
        reg.update().catch(() => {});
      })
      .catch(() => {});
  });

  if (!PUBLIC_TEACHER_APPLY_ROUTE && isMobilePwaRuntime()) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadControllerAtBoot || isMobileUpdateReloading) return;
      isMobileUpdateReloading = true;
      window.location.reload();
    });
  }
}

if (!PUBLIC_TEACHER_APPLY_ROUTE && isMobilePwaRuntime()) {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      checkMobilePwaForFreshDeploy();
    }
  });
  document.addEventListener('resume', () => {
    checkMobilePwaForFreshDeploy();
  });
  window.addEventListener('pageshow', () => {
    checkMobilePwaForFreshDeploy();
  });
  window.addEventListener('focus', () => {
    checkMobilePwaForFreshDeploy();
  });
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Suspense fallback={<RootLoadingFallback />}>
      {PUBLIC_TEACHER_APPLY_ROUTE?.formType === 'classroom_seating' ? (
        <PublicClassroomSeatingPage
          year={PUBLIC_TEACHER_APPLY_ROUTE.year}
          initialGradeKey={PUBLIC_TEACHER_APPLY_ROUTE.gradeKey}
          prefillCode={PUBLIC_TEACHER_APPLY_ROUTE.prefillCode}
        />
      ) : PUBLIC_TEACHER_APPLY_ROUTE?.formType === 'student_enroll' ? (
        <PublicStudentEnrollPage
          year={PUBLIC_TEACHER_APPLY_ROUTE.year}
          prefillCode={PUBLIC_TEACHER_APPLY_ROUTE.prefillCode}
        />
      ) : PUBLIC_TEACHER_APPLY_ROUTE?.formType === 'certificate' ? (
        <PublicTeacherCertPage
          year={PUBLIC_TEACHER_APPLY_ROUTE.year}
          prefillCode={PUBLIC_TEACHER_APPLY_ROUTE.prefillCode}
        />
      ) : PUBLIC_TEACHER_APPLY_ROUTE?.formType === 'leave' ? (
        <PublicTeacherLeavePage
          year={PUBLIC_TEACHER_APPLY_ROUTE.year}
          prefillCode={PUBLIC_TEACHER_APPLY_ROUTE.prefillCode}
        />
      ) : PUBLIC_TEACHER_APPLY_ROUTE ? (
        <PublicTeacherApplyPage
          year={PUBLIC_TEACHER_APPLY_ROUTE.year}
          prefillCode={PUBLIC_TEACHER_APPLY_ROUTE.prefillCode}
        />
      ) : (
        <App />
      )}
    </Suspense>
  </StrictMode>,
)
