import React, { useState, useMemo, useCallback } from 'react';
import { Check, Eye, RotateCcw, SlidersHorizontal, Star, X } from 'lucide-react';

const FAV_STYLES_KEY = 'seating_fav_styles_v1';
const FAV_FLOORS_KEY = 'seating_fav_floors_v1';

function readStoredFavs(key) {
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function writeStoredFavs(key, list) {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(key, JSON.stringify(list));
    }
  } catch {
    // ignore storage quota/private mode
  }
}
import {
  SEATING_ROOM_STYLES,
  SEATING_STYLE_VIBES,
  ROW_RAINBOW_PALETTE
} from '../utils/seatingRoomStyles';
import {
  FLOOR_TILE_GROUPS,
  FLOOR_TILE_COLORS,
  FLOOR_TILE_PATTERNS,
  buildFloorTileStyle,
  getFloorTileColor
} from '../utils/seatingFloorTiles';

/**
 * Crisp 64×46 miniature visual thumbnail rendering each style's real header, wall, corner decor & desks
 * so users recognize every single vibe & mode at a glance.
 */
export function StyleMiniThumbnail({ styleSpec, width = 64, height = 46 }) {
  const st = styleSpec;
  const isDarkHdr =
    st.headerMode === 'solidBanner' ||
    st.headerMode === 'darkGold' ||
    st.headerMode === 'khmerRoyal';
  const isEmeraldRibbon = st.headerMode === 'emeraldRibbon3d';
  const isWarmStudio = st.headerMode === 'warmStudioBar';
  const isKrama = st.wallMode === 'krama';
  const isSilk = st.wallMode === 'silkHol';
  const isSketch = st.wallMode === 'sketch';
  const isBlueprint = st.wallMode === 'blueprint';
  const isBamboo = st.wallMode === 'bamboo';
  const isRainbow = st.deskMode === 'rainbow';

  const wallBg = isKrama
    ? 'repeating-linear-gradient(45deg, #b91c1c 0 3px, #ffffff 3px 6px, #15803d 6px 9px)'
    : isSilk
      ? 'repeating-linear-gradient(45deg, #881337 0 3px, #ca8a04 3px 5px, #9f1239 5px 8px)'
      : isSketch
        ? `repeating-linear-gradient(45deg, rgba(41,37,36,0.16) 0 2px, transparent 2px 5px), ${st.wallInner}`
        : isBlueprint
          ? 'repeating-linear-gradient(135deg, #93c5fd 0 2px, #dbeafe 2px 4px)'
          : isBamboo
            ? '#65a30d'
            : st.wallInner;

  return (
    <div
      style={{
        width,
        height,
        borderRadius: 6,
        backgroundColor: st.sheetBg,
        border: `1.4px solid ${st.dark ? '#475569' : '#cbd5e1'}`,
        padding: 3,
        display: 'flex',
        flexDirection: 'column',
        gap: 2.5,
        boxSizing: 'border-box',
        flexShrink: 0,
        position: 'relative',
        overflow: 'hidden'
      }}
    >
      {/* Mini Header Strip */}
      <div
        style={{
          height: 7,
          borderRadius: 2,
          background: isEmeraldRibbon
            ? 'linear-gradient(90deg, #f5e8cf 0 22%, #1f5338 22% 78%, #faf5ea 78% 100%)'
            : isWarmStudio
              ? 'linear-gradient(180deg, #faf4e8 0%, #efe3cd 100%)'
              : isDarkHdr || st.headerMode === 'illustBanner'
                ? st.headerBg
                : st.headerBg || '#ffffff',
          borderBottom: `1px solid ${st.headerBorder}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}
      >
        <span
          style={{
            width: 22,
            height: 2,
            borderRadius: 2,
            backgroundColor: isEmeraldRibbon
              ? '#fef08a'
              : isDarkHdr
                ? '#fde68a'
                : st.titleColor || st.accent
          }}
        />
      </div>

      {/* Mini Room Wall + Floor + Blackboard + 2x2 Desks */}
      <div
        style={{
          flex: '1 1 0',
          minHeight: 0,
          borderRadius: isSketch ? '5px 2px 4px 3px' : 4,
          background: wallBg,
          border: `1.5px solid ${st.wallOuter}`,
          padding: 2,
          display: 'flex',
          position: 'relative',
          boxSizing: 'border-box'
        }}
      >
        {/* Corner Decor Hint Dots */}
        {(st.decor === 'brass-corners' || st.decor === 'kbach-gold' || st.decor === 'kbach-stone') && (
          <>
            <span style={{ position: 'absolute', top: 0, left: 0, width: 4, height: 4, backgroundColor: '#eab308', borderRadius: 1 }} />
            <span style={{ position: 'absolute', top: 0, right: 0, width: 4, height: 4, backgroundColor: '#eab308', borderRadius: 1 }} />
          </>
        )}
        {(st.decor === 'forest-ferns' || st.decor === 'sugar-palms') && (
          <>
            <span style={{ position: 'absolute', top: 0, left: 0, width: 5, height: 5, backgroundColor: '#16a34a', borderRadius: '0 0 4px 0' }} />
            <span style={{ position: 'absolute', top: 0, right: 0, width: 5, height: 5, backgroundColor: '#16a34a', borderRadius: '0 0 0 4px' }} />
          </>
        )}
        {st.decor === 'rice-stalks' && (
          <>
            <span style={{ position: 'absolute', top: 0, left: 0, width: 5, height: 5, backgroundColor: '#eab308', borderRadius: '0 0 4px 0' }} />
            <span style={{ position: 'absolute', top: 0, right: 0, width: 5, height: 5, backgroundColor: '#eab308', borderRadius: '0 0 0 4px' }} />
          </>
        )}

        <div
          style={{
            flex: '1 1 0',
            minHeight: 0,
            borderRadius: 2,
            backgroundColor: st.floorBg,
            padding: '2px 3px',
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
            position: 'relative',
            overflow: 'hidden'
          }}
        >
          {/* Mini 3D Front Wall Strip */}
          {st.default3dWall && (
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                height: 7,
                backgroundColor: '#efe2c8',
                borderBottom: '1.5px solid #936535'
              }}
            />
          )}
          {/* Mini Blackboard */}
          <div
            style={{
              width: '44%',
              height: 4,
              margin: '0 auto',
              borderRadius: 1,
              backgroundColor: st.boardBg,
              border: `0.8px solid ${st.boardFrame}`,
              position: 'relative',
              zIndex: 1
            }}
          />
          {/* Mini 2x2 Desks */}
          <div
            style={{
              flex: '1 1 0',
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gridTemplateRows: '1fr 1fr',
              gap: 2,
              position: 'relative',
              zIndex: 1
            }}
          >
            {[0, 1, 2, 3].map((i) => {
              const r = Math.floor(i / 2);
              const rb = isRainbow ? ROW_RAINBOW_PALETTE[r] : null;
              return (
                <div
                  key={i}
                  style={{
                    borderRadius: 1.5,
                    backgroundColor: st.seatBg,
                    border: `0.9px solid ${rb ? rb.frame : st.deskFrame}`,
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden'
                  }}
                >
                  <div
                    style={{
                      height: 2.5,
                      background: rb ? rb.topBg : st.deskTop
                    }}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Reusable Visual Style List + Live Mouse-Hover Preview + Style Customization Controls
 * Works in:
 * - `mode="sidebar"` (PC Edit Mode Right Inspector — hover smoothly previews directly on adjacent A4 sheet!)
 * - `mode="drawer"` (Floating PC View right drawer or Mobile bottom sheet!)
 */
export default function SeatingStylePicker({
  mode = 'sidebar',
  isMobile = false,
  canEdit = false,
  activeStyleId = 'classic',
  hoveredStyleId = null,
  onHoverStyle,
  onSelectStyle,
  activeFloorTilePattern = 'auto',
  activeFloorTileColor = 'ivory',
  hoveredFloorTile = null,
  hoveredFloorTileColor = null,
  onHoverFloorTile,
  onHoverFloorTileColor,
  onSelectFloorTilePattern,
  onSelectFloorTileColor,
  onClose,
  showStyleDecor = true,
  show3dFrontWall = false,
  showAttendanceChecks = false,
  useCustomFloorColor = false,
  onToggleStyleDecor,
  onToggle3dFrontWall,
  onToggleAttendanceChecks,
  onResetCustomFloorColor,
  onResetToClassic
}) {
  const [activeTab, setActiveTab] = useState('styles'); // 'styles' | 'floor'
  const [activeVibe, setActiveVibe] = useState('all');
  const [activeFloorGroup, setActiveFloorGroup] = useState('all');
  const [favStyles, setFavStyles] = useState(() => readStoredFavs(FAV_STYLES_KEY));
  const [favFloors, setFavFloors] = useState(() => readStoredFavs(FAV_FLOORS_KEY));

  const favStyleSet = useMemo(() => new Set(favStyles), [favStyles]);
  const favFloorSet = useMemo(() => new Set(favFloors), [favFloors]);

  const toggleFavStyle = useCallback((id) => {
    setFavStyles((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      writeStoredFavs(FAV_STYLES_KEY, next);
      return next;
    });
  }, []);

  const toggleFavFloor = useCallback((id) => {
    setFavFloors((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      writeStoredFavs(FAV_FLOORS_KEY, next);
      return next;
    });
  }, []);

  const filteredStyles = useMemo(() => {
    if (activeVibe === 'fav') return SEATING_ROOM_STYLES.filter((s) => favStyleSet.has(s.id));
    if (activeVibe === 'all') return SEATING_ROOM_STYLES;
    return SEATING_ROOM_STYLES.filter((s) => s.vibe === activeVibe);
  }, [activeVibe, favStyleSet]);

  const filteredFloorPatterns = useMemo(() => {
    if (activeFloorGroup === 'fav') return FLOOR_TILE_PATTERNS.filter((p) => favFloorSet.has(p.id));
    if (activeFloorGroup === 'all') return FLOOR_TILE_PATTERNS;
    return FLOOR_TILE_PATTERNS.filter((p) => p.id === 'auto' || p.group === activeFloorGroup);
  }, [activeFloorGroup, favFloorSet]);

  const previewTileColorId = (!isMobile && hoveredFloorTileColor) || activeFloorTileColor || 'ivory';
  const previewTileColorObj = getFloorTileColor(previewTileColorId);
  const hasCustomFloorTile = Boolean(activeFloorTilePattern && activeFloorTilePattern !== 'auto');

  const tabSwitcher = (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: 4,
        background: '#f1f5f9',
        border: '1px solid #cbd5e1',
        borderRadius: 9,
        padding: 3
      }}
    >
      <button
        type="button"
        onClick={() => {
          onHoverFloorTile?.(null);
          onHoverFloorTileColor?.(null);
          setActiveTab('styles');
        }}
        style={{
          padding: '5px 6px',
          borderRadius: 7,
          border: 'none',
          background: activeTab === 'styles' ? '#0f172a' : 'transparent',
          color: activeTab === 'styles' ? '#ffffff' : '#334155',
          fontSize: 11,
          fontWeight: 800,
          fontFamily: 'inherit',
          cursor: 'pointer',
          whiteSpace: 'nowrap'
        }}
      >
        🎨 ម៉ូត (៣៣)
      </button>
      <button
        type="button"
        onClick={() => {
          onHoverStyle?.(null);
          setActiveTab('floor');
        }}
        style={{
          padding: '5px 6px',
          borderRadius: 7,
          border: 'none',
          background: activeTab === 'floor' ? '#0f766e' : 'transparent',
          color: activeTab === 'floor' ? '#ffffff' : '#334155',
          fontSize: 11,
          fontWeight: 800,
          fontFamily: 'inherit',
          cursor: 'pointer',
          whiteSpace: 'nowrap',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 4
        }}
      >
        <span>🧱 ការ៉ូ (៣២×១២)</span>
        {hasCustomFloorTile && (
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              background: activeTab === 'floor' ? '#fde047' : '#0f766e',
              flexShrink: 0
            }}
          />
        )}
      </button>
    </div>
  );

  const floorTilesBody = (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 7,
        minHeight: 0,
        flex: '1 1 0'
      }}
    >
      {/* 12 Universal Floor Tile Color Swatches */}
      <div
        onMouseLeave={() => {
          if (!isMobile) onHoverFloorTileColor?.(null);
        }}
        style={{
          background: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: 9,
          padding: '6px 8px',
          display: 'flex',
          flexDirection: 'column',
          gap: 5
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
          <span style={{ fontSize: 10.8, fontWeight: 800, color: '#0f172a' }}>
            ពណ៌ឥដ្ឋការ៉ូ៖ <span style={{ color: '#0f766e' }}>{previewTileColorObj.label}</span>
          </span>
          {hasCustomFloorTile && (
            <button
              type="button"
              onClick={() => {
                onHoverFloorTile?.(null);
                onHoverFloorTileColor?.(null);
                onSelectFloorTilePattern?.('auto');
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3,
                padding: '1.5px 6px',
                borderRadius: 6,
                border: '1px solid #fecaca',
                background: '#fef2f2',
                color: '#b91c1c',
                fontSize: 9.8,
                fontWeight: 700,
                fontFamily: 'inherit',
                cursor: 'pointer'
              }}
            >
              <RotateCcw size={9.5} /> តាមម៉ូតដើម
            </button>
          )}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 5 }}>
          {FLOOR_TILE_COLORS.map((col) => {
            const isSel = activeFloorTileColor === col.id && hasCustomFloorTile;
            const isHov = !isMobile && hoveredFloorTileColor === col.id;
            return (
              <button
                key={col.id}
                type="button"
                title={col.label}
                onMouseEnter={() => {
                  if (!isMobile) onHoverFloorTileColor?.(col.id);
                }}
                onFocus={() => {
                  if (!isMobile) onHoverFloorTileColor?.(col.id);
                }}
                onClick={() => {
                  onHoverFloorTileColor?.(null);
                  onSelectFloorTileColor?.(col.id);
                }}
                style={{
                  height: isMobile ? 28 : 22,
                  borderRadius: 7,
                  backgroundColor: col.swatch,
                  border: isSel
                    ? '2.2px solid #0f766e'
                    : isHov
                      ? '2px solid #2563eb'
                      : '1.3px solid #cbd5e1',
                  boxShadow: isSel
                    ? '0 0 0 2px rgba(15, 118, 110, 0.22)'
                    : isHov
                      ? '0 2px 6px rgba(37, 99, 235, 0.28)'
                      : 'none',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 0
                }}
              >
                {isSel && <Check size={12} color={col.dark ? '#ffffff' : '#0f766e'} strokeWidth={3} />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Group Filter Pills (+ Favorite ★ filter) */}
      <div
        style={{
          display: 'flex',
          gap: 4,
          overflowX: 'auto',
          paddingBottom: 2,
          scrollbarWidth: 'thin',
          flexShrink: 0
        }}
      >
        {[
          FLOOR_TILE_GROUPS[0],
          { id: 'fav', label: favFloors.length ? `★ សំណព្វ (${favFloors.length})` : '★ សំណព្វ' },
          ...FLOOR_TILE_GROUPS.slice(1)
        ].map((g) => {
          const isSel = activeFloorGroup === g.id;
          const isFavTab = g.id === 'fav';
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => setActiveFloorGroup(g.id)}
              style={{
                padding: '3.5px 8px',
                borderRadius: 999,
                border: `1px solid ${isSel ? (isFavTab ? '#d97706' : '#0f766e') : isFavTab ? '#fcd34d' : '#cbd5e1'}`,
                background: isSel ? (isFavTab ? '#d97706' : '#0f766e') : isFavTab ? '#fffbeb' : '#ffffff',
                color: isSel ? '#ffffff' : isFavTab ? '#b45309' : '#334155',
                fontSize: 10.4,
                fontWeight: 700,
                fontFamily: 'inherit',
                whiteSpace: 'nowrap',
                cursor: 'pointer',
                flexShrink: 0
              }}
            >
              {g.label}
            </button>
          );
        })}
      </div>

      {/* Hover Hint on PC */}
      {!isMobile && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            fontSize: 10.2,
            fontWeight: 600,
            color: '#0f766e',
            background: '#f0fdfa',
            border: '1px solid #99f6e4',
            borderRadius: 7,
            padding: '3.5px 8px',
            flexShrink: 0
          }}
        >
          <Eye size={11.5} color="#0d9488" style={{ flexShrink: 0 }} />
          <span>ដាក់ Mouse ដើម្បី Preview • ចុច ★ ទុកសំណព្វ</span>
        </div>
      )}

      {/* 2-Column Pure Visual Floor Tile Swatch Grid (Zero text clutter, fills full height!) */}
      <div
        onMouseLeave={() => {
          if (!isMobile) onHoverFloorTile?.(null);
        }}
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          alignContent: 'start',
          gap: 6,
          overflowY: 'auto',
          flex: '1 1 0',
          minHeight: 0,
          paddingRight: 2
        }}
      >
        {filteredFloorPatterns.length === 0 ? (
          <div
            style={{
              gridColumn: '1 / -1',
              textAlign: 'center',
              padding: '22px 10px',
              fontSize: 11,
              fontWeight: 600,
              color: '#64748b',
              background: '#f8fafc',
              borderRadius: 9,
              border: '1px dashed #cbd5e1'
            }}
          >
            ចុចរូបផ្កាយ ★ លើការ៉ូដើម្បីទុកក្នុងសំណព្វ
          </div>
        ) : (
          filteredFloorPatterns.map((pat) => {
            const isAuto = pat.id === 'auto';
            const isActive = (activeFloorTilePattern || 'auto') === pat.id;
            const isHovered = !isMobile && hoveredFloorTile === pat.id;
            const isFav = favFloorSet.has(pat.id);
            const swatchStyle = isAuto
              ? {
                  backgroundColor: '#f8fafc',
                  backgroundImage:
                    'repeating-linear-gradient(45deg, rgba(148,163,184,0.18) 0 5px, transparent 5px 10px)'
                }
              : buildFloorTileStyle(pat.id, previewTileColorId, { stepX: 16, stepY: 16 });

            return (
              <div key={pat.id} style={{ position: 'relative' }}>
                <button
                  type="button"
                  title={pat.label}
                  onMouseEnter={() => {
                    if (!isMobile) onHoverFloorTile?.(pat.id);
                  }}
                  onFocus={() => {
                    if (!isMobile) onHoverFloorTile?.(pat.id);
                  }}
                  onClick={() => {
                    onHoverFloorTile?.(null);
                    onSelectFloorTilePattern?.(pat.id);
                    if (isMobile && mode === 'drawer') onClose?.();
                  }}
                  style={{
                    width: '100%',
                    height: isMobile ? 64 : 56,
                    padding: 0,
                    borderRadius: 9,
                    border: `2px solid ${
                      isActive ? '#0f766e' : isHovered ? '#2563eb' : previewTileColorObj.dark && !isAuto ? '#475569' : '#cbd5e1'
                    }`,
                    cursor: 'pointer',
                    position: 'relative',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: isActive
                      ? '0 0 0 2px rgba(15, 118, 110, 0.22)'
                      : isHovered
                        ? '0 3px 10px rgba(37, 99, 235, 0.22)'
                        : 'none',
                    transition: 'border-color 0.12s ease, box-shadow 0.12s ease',
                    ...swatchStyle
                  }}
                >
                  {isAuto ? (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: 26,
                        height: 26,
                        borderRadius: '50%',
                        background: 'rgba(255,255,255,0.92)',
                        border: '1px solid #cbd5e1'
                      }}
                    >
                      <RotateCcw size={13} color="#475569" />
                    </span>
                  ) : (
                    <div
                      style={{
                        width: '54%',
                        height: 12,
                        borderRadius: 3,
                        background: 'rgba(255,253,248,0.92)',
                        border: '1px solid #b88a56',
                        boxShadow: '0 1.5px 3px rgba(15,23,42,0.18)',
                        pointerEvents: 'none'
                      }}
                    />
                  )}
                  {isActive && (
                    <span
                      style={{
                        position: 'absolute',
                        bottom: 4,
                        right: 4,
                        width: 18,
                        height: 18,
                        borderRadius: '50%',
                        background: '#0f766e',
                        color: '#ffffff',
                        border: '1.5px solid #ffffff',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        boxShadow: '0 1px 4px rgba(15,23,42,0.28)'
                      }}
                    >
                      <Check size={10.5} strokeWidth={3} />
                    </span>
                  )}
                </button>
                {!isAuto && (
                  <button
                    type="button"
                    title={isFav ? 'ដកចេញពីសំណព្វ' : 'រក្សាទុកជាសំណព្វ'}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavFloor(pat.id);
                    }}
                    style={{
                      position: 'absolute',
                      top: 4,
                      right: 4,
                      width: 21,
                      height: 21,
                      borderRadius: '50%',
                      border: `1px solid ${isFav ? '#f59e0b' : 'rgba(148,163,184,0.65)'}`,
                      background: isFav ? '#fffbeb' : 'rgba(255,255,255,0.86)',
                      color: isFav ? '#f59e0b' : '#94a3b8',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: 0,
                      cursor: 'pointer',
                      zIndex: 3,
                      boxShadow: '0 1px 3px rgba(15,23,42,0.16)'
                    }}
                  >
                    <Star size={11.5} fill={isFav ? '#f59e0b' : 'none'} strokeWidth={2.2} />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  const listBody = (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 7,
        minHeight: 0,
        flex: '1 1 auto'
      }}
    >
      {tabSwitcher}
      {activeTab === 'floor' ? (
        floorTilesBody
      ) : (
        <>
          {/* Vibe Filter Tabs (+ Favorite ★ filter) */}
      <div
        style={{
          display: 'flex',
          gap: 4,
          overflowX: 'auto',
          paddingBottom: 2,
          scrollbarWidth: 'thin',
          flexShrink: 0
        }}
      >
        {[
          SEATING_STYLE_VIBES[0],
          { id: 'fav', label: favStyles.length ? `★ សំណព្វ (${favStyles.length})` : '★ សំណព្វ' },
          ...SEATING_STYLE_VIBES.slice(1)
        ].map((v) => {
          const isSel = activeVibe === v.id;
          const isFavTab = v.id === 'fav';
          return (
            <button
              key={v.id}
              type="button"
              onClick={() => setActiveVibe(v.id)}
              style={{
                padding: '3.5px 8px',
                borderRadius: 999,
                border: `1px solid ${isSel ? (isFavTab ? '#d97706' : '#0f172a') : isFavTab ? '#fcd34d' : '#cbd5e1'}`,
                background: isSel ? (isFavTab ? '#d97706' : '#0f172a') : isFavTab ? '#fffbeb' : '#ffffff',
                color: isSel ? '#ffffff' : isFavTab ? '#b45309' : '#334155',
                fontSize: 10.5,
                fontWeight: 700,
                fontFamily: 'inherit',
                whiteSpace: 'nowrap',
                cursor: 'pointer',
                flexShrink: 0
              }}
            >
              {v.label}
            </button>
          );
        })}
      </div>

      {/* Hover Hint on PC */}
      {!isMobile && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            fontSize: 10.2,
            fontWeight: 600,
            color: '#0369a1',
            background: '#f0f9ff',
            border: '1px solid #bae6fd',
            borderRadius: 7,
            padding: '3.5px 8px',
            flexShrink: 0
          }}
        >
          <Eye size={11.5} color="#0284c7" style={{ flexShrink: 0 }} />
          <span>ដាក់ Mouse ដើម្បី Preview • ចុច ★ ទុកសំណព្វ</span>
        </div>
      )}

      {/* 2-Column Pure Visual Style Thumbnail Grid (Zero text clutter!) */}
      <div
        onMouseLeave={() => {
          if (!isMobile) onHoverStyle?.(null);
        }}
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          alignContent: 'start',
          gap: 6,
          overflowY: 'auto',
          flex: '1 1 0',
          minHeight: 0,
          paddingRight: 2
        }}
      >
        {filteredStyles.length === 0 ? (
          <div
            style={{
              gridColumn: '1 / -1',
              textAlign: 'center',
              padding: '22px 10px',
              fontSize: 11,
              fontWeight: 600,
              color: '#64748b',
              background: '#f8fafc',
              borderRadius: 9,
              border: '1px dashed #cbd5e1'
            }}
          >
            ចុចរូបផ្កាយ ★ លើម៉ូតដើម្បីទុកក្នុងសំណព្វ
          </div>
        ) : (
          filteredStyles.map((st) => {
            const isActive = activeStyleId === st.id;
            const isHovered = !isMobile && hoveredStyleId === st.id;
            const isFav = favStyleSet.has(st.id);
            return (
              <div key={st.id} style={{ position: 'relative' }}>
                <button
                  type="button"
                  title={st.label}
                  onMouseEnter={() => {
                    if (!isMobile) onHoverStyle?.(st.id);
                  }}
                  onFocus={() => {
                    if (!isMobile) onHoverStyle?.(st.id);
                  }}
                  onClick={() => {
                    onHoverStyle?.(null);
                    onSelectStyle?.(st.id);
                    if (isMobile && mode === 'drawer') onClose?.();
                  }}
                  style={{
                    width: '100%',
                    padding: 3,
                    borderRadius: 9,
                    border: `2px solid ${
                      isActive ? st.accent : isHovered ? '#2563eb' : '#e2e8f0'
                    }`,
                    background: isActive
                      ? st.dark
                        ? '#fef3c7'
                        : st.softBg
                      : isHovered
                        ? '#eff6ff'
                        : '#ffffff',
                    cursor: 'pointer',
                    display: 'block',
                    position: 'relative',
                    boxShadow: isActive
                      ? `0 0 0 2px ${st.accent}30`
                      : isHovered
                        ? '0 3px 10px rgba(37,99,235,0.2)'
                        : 'none',
                    transition: 'border-color 0.12s ease, box-shadow 0.12s ease'
                  }}
                >
                  <StyleMiniThumbnail
                    styleSpec={st}
                    width="100%"
                    height={isMobile ? 68 : 60}
                  />
                  {/* Tiny Corner Code Chip */}
                  <span
                    style={{
                      position: 'absolute',
                      top: 5,
                      left: 5,
                      fontSize: 8.8,
                      fontWeight: 800,
                      color: '#ffffff',
                      background: 'rgba(15, 23, 42, 0.78)',
                      padding: '0.5px 4.5px',
                      borderRadius: 4,
                      lineHeight: 1.35,
                      pointerEvents: 'none'
                    }}
                  >
                    {st.code === '00' ? 'ដើម' : st.code}
                  </span>
                  {isActive && (
                    <span
                      style={{
                        position: 'absolute',
                        bottom: 5,
                        right: 5,
                        width: 18,
                        height: 18,
                        borderRadius: '50%',
                        background: st.accent,
                        color: '#ffffff',
                        border: '1.5px solid #ffffff',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        boxShadow: '0 1px 4px rgba(15,23,42,0.28)',
                        pointerEvents: 'none'
                      }}
                    >
                      <Check size={10.5} strokeWidth={3} />
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  title={isFav ? 'ដកចេញពីសំណព្វ' : 'រក្សាទុកជាសំណព្វ'}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFavStyle(st.id);
                  }}
                  style={{
                    position: 'absolute',
                    top: 5,
                    right: 5,
                    width: 21,
                    height: 21,
                    borderRadius: '50%',
                    border: `1px solid ${isFav ? '#f59e0b' : 'rgba(148,163,184,0.65)'}`,
                    background: isFav ? '#fffbeb' : 'rgba(255,255,255,0.88)',
                    color: isFav ? '#f59e0b' : '#94a3b8',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: 0,
                    cursor: 'pointer',
                    zIndex: 3,
                    boxShadow: '0 1px 3px rgba(15,23,42,0.16)'
                  }}
                >
                  <Star size={11.5} fill={isFav ? '#f59e0b' : 'none'} strokeWidth={2.2} />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Customize Style Toggles (Add / Remove style elements freely!) */}
      {canEdit && (
        <div
          style={{
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: 9,
            padding: '7px 9px',
            display: 'flex',
            flexDirection: 'column',
            gap: 5
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 6
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                fontSize: 10.8,
                fontWeight: 800,
                color: '#0f172a'
              }}
            >
              <SlidersHorizontal size={11.5} color="#0f766e" />
              <span>លម្អម៉ូត</span>
            </span>
            {activeStyleId !== 'classic' && (
              <button
                type="button"
                onClick={onResetToClassic}
                title="ដកម៉ូតចេញ ត្រឡប់ទៅស្ដង់ដារ"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3,
                  padding: '2px 7px',
                  borderRadius: 6,
                  border: '1px solid #fecaca',
                  background: '#fef2f2',
                  color: '#b91c1c',
                  fontSize: 10.2,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: 'pointer'
                }}
              >
                <RotateCcw size={10.5} /> ដកម៉ូត
              </button>
            )}
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 600, color: '#334155', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={showStyleDecor}
              onChange={(e) => onToggleStyleDecor?.(e.target.checked)}
            />
            <span>លម្អជ្រុង/ក្បាច់</span>
          </label>

          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 600, color: '#334155', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={show3dFrontWall}
              onChange={(e) => onToggle3dFrontWall?.(e.target.checked)}
            />
            <span>ជញ្ជាំងមុខ 3D (អូសបាន)</span>
          </label>

          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 600, color: '#334155', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={showAttendanceChecks}
              onChange={(e) => onToggleAttendanceChecks?.(e.target.checked)}
            />
            <span>ប្រអប់ធីកវត្តមាន</span>
          </label>

          {useCustomFloorColor && activeStyleId !== 'classic' && (
            <button
              type="button"
              onClick={onResetCustomFloorColor}
              style={{
                alignSelf: 'flex-start',
                padding: '3px 8px',
                borderRadius: 6,
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#334155',
                fontSize: 10.2,
                fontWeight: 700,
                fontFamily: 'inherit',
                cursor: 'pointer'
              }}
            >
              ↺ ស្ដារពណ៌ដើម
            </button>
          )}
        </div>
      )}
        </>
      )}
    </div>
  );

  if (mode === 'sidebar') {
    return listBody;
  }

  // Floating Right Drawer on PC (keeps A4 sheet 100% unobstructed on the left during Hover Preview!)
  // or Clean Bottom Sheet on Mobile
  if (isMobile) {
    return (
      <div
        className="no-print"
        onClick={(e) => {
          e.stopPropagation();
          if (e.target === e.currentTarget) onClose?.();
        }}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 2400,
          background: 'rgba(15, 23, 42, 0.55)',
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'center'
        }}
      >
        <div
          style={{
            width: '100%',
            height: '78dvh',
            maxHeight: '78dvh',
            background: '#ffffff',
            borderRadius: '18px 18px 0 0',
            padding: '14px 12px 14px',
            boxShadow: '0 -12px 36px rgba(15,23,42,0.28)',
            display: 'flex',
            flexDirection: 'column',
            gap: 9,
            boxSizing: 'border-box',
            overflow: 'hidden'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ fontSize: 14.5, fontWeight: 800, color: '#0f172a' }}>
              🎨 ម៉ូតប្លង់ &amp; ឥដ្ឋការ៉ូ
            </div>
            <button
              type="button"
              onClick={() => {
                onHoverStyle?.(null);
                onHoverFloorTile?.(null);
                onHoverFloorTileColor?.(null);
                onClose?.();
              }}
              style={{
                width: 32,
                height: 32,
                borderRadius: 8,
                border: '1px solid #e2e8f0',
                background: '#f8fafc',
                color: '#334155',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer'
              }}
            >
              <X size={16} />
            </button>
          </div>
          {listBody}
        </div>
      </div>
    );
  }

  // PC Floating Non-Blocking Right Preview Drawer
  return (
    <div
      className="no-print"
      style={{
        position: 'fixed',
        top: 112,
        right: 14,
        bottom: 14,
        width: 318,
        zIndex: 2200,
        background: '#ffffff',
        border: '1.5px solid #cbd5e1',
        borderRadius: 14,
        padding: '12px 12px 12px',
        boxShadow: '0 18px 48px rgba(15, 23, 42, 0.24)',
        display: 'flex',
        flexDirection: 'column',
        gap: 9
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
        <div>
          <div style={{ fontSize: 13.2, fontWeight: 800, color: '#0f172a' }}>
            🎨 ម៉ូត &amp; ការ៉ូ
          </div>
          <div style={{ fontSize: 10.4, color: '#64748b' }}>
            ដាក់ Mouse ដើម្បី Preview ផ្ទាល់
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            onHoverStyle?.(null);
            onHoverFloorTile?.(null);
            onHoverFloorTileColor?.(null);
            onClose?.();
          }}
          style={{
            width: 30,
            height: 30,
            borderRadius: 8,
            border: '1px solid #e2e8f0',
            background: '#f8fafc',
            color: '#334155',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            flexShrink: 0
          }}
        >
          <X size={15} />
        </button>
      </div>
      {listBody}
    </div>
  );
}
