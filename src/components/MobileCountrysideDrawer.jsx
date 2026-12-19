import React, { useEffect, useRef, useState } from 'react';
import { Home, Volume2, VolumeX, CheckCircle2, LayoutGrid } from 'lucide-react';
import {
  STAGE_W,
  STAGE_H,
  KH_MONTHS,
  SEASON_META,
  detectCambodianSeason,
  getCountrysideTheme,
  paintCountrysideScene,
  getSharedCountrysideSoundEngine
} from '../utils/countrysideDrawerEngine';

const SOUND_STORAGE_KEY = 'ann_klee_drawer_sound_v1';
const SEASON_STORAGE_KEY = 'ann_klee_drawer_season_v1';
const SEASON_CYCLE = ['auto', 'dry', 'rainy', 'cool'];

function readStoredBool(key, fallback = false) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === '1' || raw === 'true') return true;
    if (raw === '0' || raw === 'false') return false;
  } catch {
    // ignore storage errors
  }
  return fallback;
}

function readStoredSeason(key) {
  try {
    const raw = window.localStorage.getItem(key);
    if (SEASON_CYCLE.includes(raw)) return raw;
  } catch {
    // ignore storage errors
  }
  return 'auto';
}

function MobileCountrysideDrawer({
  metadata,
  activeYear,
  yearStatsList = [],
  onChooseYear,
  fmtNum,
  appMode = 'main',
  safeHomeMode = 'main',
  mobileNineModuleIds = [],
  getModuleMeta,
  onGoHome,
  onSelectAppMode,
  onPinHome,
  onClose,
  onLogoClick,
  themeMode = 'light',
  onToggleThemeMode,
  isVisible = false,
  footerContent = null
}) {
  const [localNightFallback, setLocalNightFallback] = useState(themeMode === 'dark');
  const [soundEnabled, setSoundEnabled] = useState(() => readStoredBool(SOUND_STORAGE_KEY, false));
  const [seasonMode, setSeasonMode] = useState(() => readStoredSeason(SEASON_STORAGE_KEY));

  const isNight = onToggleThemeMode ? themeMode === 'dark' : localNightFallback;
  const realMonth = new Date().getMonth() + 1;
  const autoSeason = detectCambodianSeason(realMonth);
  const effectiveSeason = seasonMode === 'auto' ? autoSeason : seasonMode;
  const seasonMeta = SEASON_META[effectiveSeason] || SEASON_META.dry;
  const activeTheme = getCountrysideTheme(appMode);

  const canvasRef = useRef(null);
  const soundRef = useRef(null);
  const sceneStartRef = useRef(typeof performance !== 'undefined' ? performance.now() : 0);
  const schoolNameText = metadata?.school || 'ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង';
  const stateRef = useRef({
    appMode,
    isNight,
    effectiveSeason,
    schoolNameText
  });

  // Trigger fresh mountain-depth rise animation whenever drawer opens or scene/mode changes
  useEffect(() => {
    if (isVisible) {
      sceneStartRef.current = typeof performance !== 'undefined' ? performance.now() : 0;
    }
  }, [isVisible, appMode, isNight]);

  // Keep animation refs up-to-date without restarting requestAnimationFrame
  stateRef.current = {
    appMode,
    isNight,
    effectiveSeason,
    schoolNameText
  };

  // Attach to shared singleton Web Audio ambient engine (never destroyed on drawer close!)
  useEffect(() => {
    const engine = getSharedCountrysideSoundEngine();
    soundRef.current = engine;
    return () => {
      engine.pause();
    };
  }, []);

  // Sync Web Audio soundscape with drawer visibility, sound toggle, Day/Night, Season & Active Scene
  useEffect(() => {
    if (!soundRef.current) return;
    soundRef.current.update({
      isEnabled: soundEnabled,
      isVisible,
      night: isNight,
      currentSeason: effectiveSeason,
      currentSceneId: appMode
    });
  }, [soundEnabled, isVisible, isNight, effectiveSeason, appMode]);

  // 60fps 2x-Retina HTML5 Canvas Countryside Loop (runs ONLY when drawer is visible!)
  useEffect(() => {
    if (!isVisible) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const dpr = Math.min(window.devicePixelRatio || 2, 2);
    canvas.width = STAGE_W * dpr;
    canvas.height = STAGE_H * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      const {
        appMode: mode,
        isNight: night,
        effectiveSeason: sea,
        schoolNameText: schoolName
      } = stateRef.current;
      paintCountrysideScene(ctx, mode, night, sea, 1.5, { schoolName, sceneAge: 1 });
      return undefined;
    }

    let rafId = 0;
    const startMs = performance.now();

    const tick = (now) => {
      const t = (now - startMs) / 1000;
      const {
        appMode: mode,
        isNight: night,
        effectiveSeason: sea,
        schoolNameText: schoolName
      } = stateRef.current;
      const sceneAge = Math.max(0, (now - sceneStartRef.current) / 1000);
      paintCountrysideScene(ctx, mode, night, sea, t, { schoolName, sceneAge });
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isVisible]);

  // Re-paint static frame if reduced motion is on and theme/season changes
  useEffect(() => {
    if (!isVisible) return;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!prefersReducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 2, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintCountrysideScene(ctx, appMode, isNight, effectiveSeason, 1.5, {
      schoolName: schoolNameText,
      sceneAge: 1
    });
  }, [isVisible, appMode, isNight, effectiveSeason, schoolNameText]);

  const wakeSoundOnGesture = () => {
    if (!soundEnabled || !soundRef.current) return;
    soundRef.current.unlock();
    soundRef.current.update({
      isEnabled: true,
      isVisible: true,
      night: isNight,
      currentSeason: effectiveSeason,
      currentSceneId: appMode
    });
  };

  const handleToggleCelestial = () => {
    wakeSoundOnGesture();
    const nextNight = !isNight;
    soundRef.current?.playSceneSwitchFX(appMode, nextNight);
    if (onToggleThemeMode) {
      onToggleThemeMode();
    } else {
      setLocalNightFallback((prev) => !prev);
    }
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    try {
      window.localStorage.setItem(SOUND_STORAGE_KEY, next ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    const engine = soundRef.current || getSharedCountrysideSoundEngine();
    soundRef.current = engine;
    if (next) {
      // Unlock synchronously inside user click/tap gesture (critical for iPhone Safari!)
      engine.unlock();
      engine.update({
        isEnabled: true,
        isVisible: true,
        night: isNight,
        currentSeason: effectiveSeason,
        currentSceneId: appMode,
        immediate: true
      });
      engine.playSceneSwitchFX(appMode, isNight);
    } else {
      engine.update({
        isEnabled: false,
        isVisible,
        night: isNight,
        currentSeason: effectiveSeason,
        currentSceneId: appMode
      });
    }
  };

  const handleCycleSeason = () => {
    wakeSoundOnGesture();
    soundRef.current?.playTap();
    const idx = SEASON_CYCLE.indexOf(seasonMode);
    const next = SEASON_CYCLE[(idx + 1) % SEASON_CYCLE.length];
    setSeasonMode(next);
    try {
      window.localStorage.setItem(SEASON_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  const cardCls = isNight ? activeTheme.nightCls : activeTheme.dayCls;
  const isFolder = cardCls.endsWith('-folder');
  const isHoriz = cardCls.endsWith('-spine');
  const isThinSpine = cardCls.endsWith('-temple') || cardCls.endsWith('-glass');

  const rootVars = {
    '--kd-drawer-bg': isNight ? activeTheme.nightBg : activeTheme.dayBg,
    '--kd-year-bg': isNight ? activeTheme.nightYearBg : activeTheme.dayYearBg,
    '--kd-year-border': isNight ? activeTheme.nightBorder : `${activeTheme.color}2b`,
    '--kd-year-label': isNight ? activeTheme.nightAccent : activeTheme.dark,
    '--kd-year-meta': isNight ? '#94a3b8' : activeTheme.color,
    '--kd-pill-bg': isNight ? 'rgba(15, 23, 42, 0.62)' : 'rgba(15, 23, 42, 0.36)',
    '--kd-subtitle-color': isNight ? activeTheme.nightAccent : '#e0f2fe',
    '--kd-season-bg': isNight ? activeTheme.nightCardBg : 'rgba(255, 255, 255, 0.84)',
    '--kd-season-border': isNight ? activeTheme.nightBorder : `${activeTheme.color}40`,
    '--kd-season-text': isNight ? '#e2e8f0' : activeTheme.dark
  };

  const curYrItem = yearStatsList.find((it) => String(it.year) === String(activeYear));
  const homeMeta = getModuleMeta ? getModuleMeta(safeHomeMode) : null;
  const allDocIds = [safeHomeMode, ...mobileNineModuleIds.filter((id) => id !== safeHomeMode)];

  const seasonTooltip =
    seasonMode === 'auto'
      ? `រដូវស្វ័យប្រវត្តិ (ខែ${KH_MONTHS[realMonth - 1]} = ${seasonMeta.name}) — ចុចដើម្បីសាកប្ដូររដូវ`
      : `${seasonMeta.name} — ចុចដើម្បីប្ដូររដូវបន្ត`;

  return (
    <div
      className={`agy-kd-root ${isNight ? 'agy-kd-is-night' : 'agy-kd-is-day'}`}
      style={rootVars}
      onTouchStart={wakeSoundOnGesture}
      onPointerDown={wakeSoundOnGesture}
    >
      {/* ================================================================= */}
      {/* 1. COMPACT 116px PURE HTML5 CANVAS COUNTRYSIDE HEADER STAGE       */}
      {/* ================================================================= */}
      <div className="agy-kd-stage">
        <canvas
          ref={canvasRef}
          className="agy-kd-canvas"
          aria-hidden="true"
        />

        {/* Embedded Clickable Sun / Crescent Moon Day-Night Button */}
        <button
          type="button"
          className="agy-kd-celestial-btn"
          onClick={handleToggleCelestial}
          aria-label={isNight ? 'ចុចព្រះច័ន្ទដើម្បីប្ដូរជាពេលថ្ងៃ' : 'ចុចព្រះអាទិត្យដើម្បីប្ដូរជាពេលយប់'}
          title={isNight ? '☀️ ចុចព្រះច័ន្ទ → ពេលថ្ងៃ' : '🌙 ចុចព្រះអាទិត្យ → ពេលយប់'}
        >
          <span className="agy-kd-celestial-ring" aria-hidden="true" />
        </button>

        {/* Frameless School Logo (top-left, clickable for Stealth Login) + Single Sound Toggle (top-right) */}
        <div className="agy-kd-stage-top">
          <img
            src="/logo-header.png"
            alt={schoolNameText}
            className="agy-kd-logo-frameless"
            onClick={() => {
              if (onLogoClick) onLogoClick();
            }}
          />

          <div className="agy-kd-stage-actions">
            <button
              type="button"
              onClick={handleToggleSound}
              className={`agy-kd-icon-circle ${soundEnabled ? 'agy-kd-sound-on' : ''}`}
              aria-label={soundEnabled ? 'បិទសំឡេងជនបទ' : 'បើកសំឡេងជនបទ'}
              title={soundEnabled ? '🔊 កំពុងបើកសំឡេងជនបទ — ចុចដើម្បីបិទ' : '🔇 បើកសំឡេងធម្មជាតិជនបទ'}
            >
              {soundEnabled ? <Volume2 size={14} strokeWidth={2.4} /> : <VolumeX size={14} strokeWidth={2.4} />}
            </button>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* 2. COMPACT YEAR SHELF + AUTO CAMBODIAN 3-SEASON CHIP              */}
      {/* ================================================================= */}
      <div className="agy-kd-year-strip">
        <div className="agy-kd-year-header">
          <div className="agy-kd-year-title-group">
            <span className="agy-kd-year-label">
              {isNight ? '🏮' : '📅'} ឆ្នាំទិន្នន័យ៖
            </span>
            <button
              type="button"
              onClick={handleCycleSeason}
              className="agy-kd-season-chip"
              title={seasonTooltip}
              aria-label={seasonTooltip}
            >
              <span>{seasonMeta.icon}</span>
              <span>{seasonMeta.short}</span>
              {seasonMode === 'auto' && <span className="agy-kd-season-auto-dot" />}
            </button>
          </div>
          {curYrItem && (
            <span className="agy-kd-year-meta">
              {curYrItem.leaveCount > 0 || curYrItem.financeCount > 0
                ? `${fmtNum(curYrItem.activeMonthsCount)} ខែ • ច្បាប់ ${fmtNum(curYrItem.leaveCount)}`
                : 'ទិន្នន័យទទេ'}
            </span>
          )}
        </div>

        <div className="module-bar-mobile-scroll agy-kd-year-row">
          {yearStatsList.map((item) => {
            const isCurrent = String(item.year) === String(activeYear);
            const yearVars = isNight
              ? isCurrent
                ? {
                    '--kd-yr-bg': activeTheme.nightAccent,
                    '--kd-yr-color': '#0f172a',
                    '--kd-yr-border': activeTheme.nightAccent
                  }
                : {
                    '--kd-yr-bg': activeTheme.nightCardBg,
                    '--kd-yr-color': '#cbd5e1',
                    '--kd-yr-border': activeTheme.nightBorder
                  }
              : isCurrent
                ? {
                    '--kd-yr-bg': activeTheme.color,
                    '--kd-yr-color': '#ffffff',
                    '--kd-yr-border': activeTheme.dark
                  }
                : {
                    '--kd-yr-bg': '#ffffff',
                    '--kd-yr-color': '#475569',
                    '--kd-yr-border': '#cbd5e1'
                  };

            return (
              <button
                key={item.year}
                type="button"
                onClick={() => {
                  soundRef.current?.playTap();
                  if (onChooseYear) onChooseYear(item.year);
                }}
                className={`agy-kd-year-btn ${isCurrent ? 'is-current' : ''}`}
                style={yearVars}
              >
                <span>ឆ្នាំ {fmtNum(item.year)}</span>
                {isCurrent && (
                  <CheckCircle2
                    size={12}
                    strokeWidth={2.6}
                    color={isNight ? '#0f172a' : '#ffffff'}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ================================================================= */}
      {/* 3. ALL 10 DOCUMENTS LIST (10 DAY STYLES / 10 NIGHT STYLES)        */}
      {/* ================================================================= */}
      <div className="agy-kd-list-scroll">
        <div className="agy-kd-list">
          {allDocIds.map((docId) => {
            const isHomeSlot = docId === safeHomeMode;
            const meta = isHomeSlot ? homeMeta : getModuleMeta?.(docId);
            if (!meta) return null;

            const docTheme = getCountrysideTheme(docId);
            const isActive = appMode === docId;

            const cardBg = isHoriz
              ? `linear-gradient(180deg, ${isNight ? docTheme.dark : docTheme.color}, ${isNight ? '#0f172a' : docTheme.dark})`
              : isNight
                ? isActive
                  ? activeTheme.nightActiveBg
                  : activeTheme.nightCardBg
                : isActive
                  ? docTheme.soft
                  : cardCls === 'agy-kd-d-glass'
                    ? 'rgba(255, 255, 255, 0.78)'
                    : '#ffffff';

            const cardBorder = isHoriz
              ? isActive
                ? '#fde047'
                : 'rgba(255, 255, 255, 0.2)'
              : isNight
                ? isActive
                  ? activeTheme.nightAccent
                  : activeTheme.nightBorder
                : isActive
                  ? docTheme.color
                  : '#e2e8f0';

            const spineColor = isHoriz
              ? isNight
                ? '#fbbf24'
                : 'rgba(0, 0, 0, 0.28)'
              : isNight
                ? isActive
                  ? activeTheme.nightAccent
                  : docTheme.color
                : docTheme.color;

            const spineWidth = isHoriz ? '6px' : isThinSpine ? '4px' : '5.5px';

            const textColor = isHoriz
              ? '#ffffff'
              : isNight
                ? isActive
                  ? activeTheme.nightAccent
                  : '#e2e8f0'
                : isActive
                  ? docTheme.dark
                  : '#1e293b';

            const iconBg = isHoriz
              ? 'rgba(255, 255, 255, 0.2)'
              : isNight
                ? `${docTheme.color}55`
                : meta.gradient || docTheme.color;

            const badgeBg = isHoriz
              ? (isActive ? '#fde047' : 'rgba(255, 255, 255, 0.16)')
              : isNight
                ? (isActive ? activeTheme.nightAccent : 'rgba(255, 255, 255, 0.11)')
                : isActive
                  ? docTheme.color
                  : '#fef3c7';

            const badgeColor = isHoriz
              ? (isActive ? '#0f172a' : '#fef08a')
              : isNight
                ? (isActive ? '#0f172a' : activeTheme.nightAccent)
                : isActive
                  ? '#ffffff'
                  : '#b45309';

            const pinBg = isHoriz
              ? 'rgba(255, 255, 255, 0.14)'
              : isNight
                ? 'rgba(255, 255, 255, 0.08)'
                : '#f8fafc';

            const pinBorder = isHoriz
              ? 'rgba(255, 255, 255, 0.25)'
              : isNight
                ? 'rgba(148, 163, 184, 0.22)'
                : '#e2e8f0';

            const pinColor = isHoriz ? '#e2e8f0' : '#94a3b8';

            const rowVars = {
              '--kd-card-bg': cardBg,
              '--kd-card-border': cardBorder,
              '--kd-card-spine': spineColor,
              '--kd-card-spine-w': spineWidth,
              '--kd-card-text': textColor,
              '--kd-icon-bg': iconBg,
              '--kd-badge-bg': badgeBg,
              '--kd-badge-color': badgeColor,
              '--kd-pin-bg': pinBg,
              '--kd-pin-border': pinBorder,
              '--kd-pin-color': pinColor,
              '--kd-ribbon-bg': isNight ? activeTheme.nightAccent : docTheme.color,
              '--kd-tab-bg': isNight ? activeTheme.nightAccent : docTheme.color,
              '--kd-tab-color': isNight ? '#0f172a' : '#ffffff'
            };

            const handleRowClick = () => {
              soundRef.current?.playSceneSwitchFX(docId, isNight);
              if (isHomeSlot) {
                if (onGoHome) onGoHome();
              } else if (docId !== appMode && onSelectAppMode) {
                onSelectAppMode(docId);
              }
              if (onClose) onClose();
            };

            return (
              <div key={docId} className="agy-kd-row-wrap" style={rowVars}>
                {isFolder && isActive && (
                  <div className="agy-kd-folder-tab">សំណុំ {docTheme.num}</div>
                )}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={handleRowClick}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleRowClick();
                    }
                  }}
                  className={`agy-kd-row ${cardCls} ${isActive ? 'is-active' : ''}`}
                >
                  <div className="agy-kd-row-left">
                    <span className="agy-kd-row-icon">
                      {isHomeSlot ? (
                        <Home size={13.5} strokeWidth={2.5} color="#ffffff" />
                      ) : isActive ? (
                        <LayoutGrid size={13.5} strokeWidth={2.4} color="#ffffff" />
                      ) : (
                        meta.renderIcon()
                      )}
                    </span>
                    <span className="agy-kd-row-title">{meta.label}</span>
                  </div>

                  <div className="agy-kd-row-right">
                    {isActive && !isHoriz && (
                      <span className="agy-kd-ribbon" aria-hidden="true" />
                    )}
                    {(isActive || isHomeSlot) && (
                      <span className="agy-kd-badge">
                        {isActive ? 'កំពុងបើក' : 'ទំព័រដើម'}
                      </span>
                    )}
                    {!isHomeSlot && onPinHome && (
                      <button
                        type="button"
                        className="agy-kd-pin-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          soundRef.current?.playSceneSwitchFX(docId, isNight);
                          onPinHome(docId);
                        }}
                        title={`ដាក់ «${meta.label}» ជាទំព័រដើម (Homepage)`}
                        aria-label={`ដាក់ ${meta.label} ជាទំព័រដើម`}
                      >
                        <Home size={12} strokeWidth={2.3} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Optional Owner-Only Bottom Add Year Footer */}
      {footerContent && (
        <div className="agy-kd-footer">{footerContent}</div>
      )}
    </div>
  );
}

export default MobileCountrysideDrawer;
