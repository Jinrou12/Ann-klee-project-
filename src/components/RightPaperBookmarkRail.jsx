import React, { useEffect, useRef, useState } from 'react';
import { Lock, Plus, Trash2, Unlock } from 'lucide-react';
import { toKhmerDigits } from '../utils/khmerNumerals';

/**
 * Right-Edge Paper Bookmark Ribbon Rail (PC) + Horizontal Bookmark Strip (Mobile)
 * Mirrors the bookmark ribbon UX from reference design, positioned cleanly on the RIGHT edge
 * of the A4 paper on PC (away from the left app navigation rail) and collapsing automatically
 * when the docked right Edit Drawer is open so the two never overlap.
 */
function RightPaperBookmarkRail({
  items = [],
  activeId = '',
  onSelect,
  onAddNew = null,
  onDelete = null,
  canEdit = true,
  isMobile = false,
  isDrawerOpen = false,
  useKhmerNumerals = true,
  addLabel = '+ ក្រដាសថ្មី',
  groupLabel = '',
  side = 'right', // 'right' | 'left'
  embedded = false, // opt-in: render inside a shared .right-paper-bookmark-stack container
  allowDeleteSingle = false,
  accent = 'rose', // 'rose' | 'violet' | 'indigo' | 'emerald' | 'sky'
  variant = 'classic', // 'classic' | 'romduol-3d' (strictly opt-in so locked modules stay 100% untouched)
  getLabel = (item) => item?.label || 'ក្រដាសទទេ',
  maxLabelChars = 22
}) {
  const fmtNum = (n) => (useKhmerNumerals ? toKhmerDigits(n) : String(n));
  const paletteMap = {
    rose: {
      activeBg: 'linear-gradient(135deg, #be123c 0%, #9f1239 100%)',
      activeBorder: '#881337',
      activeShadow: '0 4px 12px rgba(190, 18, 60, 0.34)',
      addBg: '#fff1f2',
      addBorder: '#fda4af',
      addColor: '#be123c',
      tagBg: '#ffe4e6',
      tagBorder: '#fda4af',
      tagColor: '#9f1239',
      dotColor: '#e11d48',
      idleBorder: '#fecdd3'
    },
    violet: {
      activeBg: 'linear-gradient(135deg, #6d28d9 0%, #5b21b6 100%)',
      activeBorder: '#4c1d95',
      activeShadow: '0 4px 12px rgba(109, 40, 217, 0.34)',
      addBg: '#f5f3ff',
      addBorder: '#c4b5fd',
      addColor: '#6d28d9',
      tagBg: '#ede9fe',
      tagBorder: '#c4b5fd',
      tagColor: '#5b21b6',
      dotColor: '#7c3aed',
      idleBorder: '#ddd6fe'
    },
    emerald: {
      activeBg: 'linear-gradient(135deg, #15803d 0%, #166534 100%)',
      activeBorder: '#14532d',
      activeShadow: '0 4px 12px rgba(21, 128, 61, 0.34)',
      addBg: '#f0fdf4',
      addBorder: '#86efac',
      addColor: '#15803d',
      tagBg: '#dcfce7',
      tagBorder: '#86efac',
      tagColor: '#166534',
      dotColor: '#16a34a',
      idleBorder: '#bbf7d0'
    },
    indigo: {
      activeBg: 'linear-gradient(135deg, #1d4ed8 0%, #1e40af 100%)',
      activeBorder: '#1e3a8a',
      activeShadow: '0 4px 12px rgba(29, 78, 216, 0.34)',
      addBg: '#eff6ff',
      addBorder: '#93c5fd',
      addColor: '#1d4ed8',
      tagBg: '#dbeafe',
      tagBorder: '#93c5fd',
      tagColor: '#1e40af',
      dotColor: '#2563eb',
      idleBorder: '#bfdbfe'
    },
    sky: {
      activeBg: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
      activeBorder: '#075985',
      activeShadow: '0 4px 12px rgba(2, 132, 199, 0.34)',
      addBg: '#f0f9ff',
      addBorder: '#7dd3fc',
      addColor: '#0369a1',
      tagBg: '#e0f2fe',
      tagBorder: '#7dd3fc',
      tagColor: '#075985',
      dotColor: '#0284c7',
      idleBorder: '#bae6fd'
    }
  };
  const pal = paletteMap[accent] || paletteMap.indigo;

  const trimLabel = (raw) => {
    const clean = String(raw || 'ក្រដាសទទេ').trim();
    return clean.length > maxLabelChars ? `${clean.slice(0, maxLabelChars)}…` : clean;
  };

  const canDeleteAny = Boolean(
    canEdit && typeof onDelete === 'function' && (allowDeleteSingle ? items.length >= 1 : items.length > 1)
  );
  // Default locked delete guard for romduol-3d bookmark rail (prevents accidental clicks on Trash icon)
  const [deleteUnlocked, setDeleteUnlocked] = useState(false);
  useEffect(() => {
    if (!canDeleteAny && deleteUnlocked) setDeleteUnlocked(false);
  }, [canDeleteAny, deleteUnlocked]);
  const isDeleteVisible = canDeleteAny && deleteUnlocked;
  const isLeft = side === 'left';
  const clsPrefix = isLeft ? 'left-paper-bookmark' : 'right-paper-bookmark';

  // PC-only subtle botanical impulse parity when switching/adding sheets in romduol-3d variant
  const [romduolPulseSeq, setRomduolPulseSeq] = useState(0);
  const romduolPrevKeyRef = useRef(`${activeId}::${items.length}`);
  useEffect(() => {
    const nextKey = `${activeId}::${items.length}`;
    if (variant === 'romduol-3d' && !isMobile && romduolPrevKeyRef.current !== nextKey) {
      setRomduolPulseSeq((s) => s + 1);
    }
    romduolPrevKeyRef.current = nextKey;
  }, [variant, isMobile, activeId, items.length]);
  const romduolPulseParity = romduolPulseSeq === 0 ? 'none' : String(romduolPulseSeq % 2);

  // OPT-IN 3D ROMDUOL A BOTANICAL BOOKMARK RAIL (PC tucked under right paper edge + Mobile tucked under top edge)
  if (variant === 'romduol-3d') {
    if (isMobile) {
      return (
        <div
          className="no-print romduol-3d-bookmark-mobile"
          role="tablist"
          aria-label="បញ្ជីក្រដាសឯកសារ (ផ្ការំដួល 3D)"
        >
          <div className="romduol-3d-mobile-track">
            <div className="romduol-3d-mobile-stem" aria-hidden="true" />
            <img
              src="/assets/bookmark-3d/romduol-crown-3d.png"
              alt=""
              aria-hidden="true"
              draggable={false}
              className="romduol-3d-mobile-crown"
            />
            <div className="romduol-3d-mobile-tabs">
              {canEdit && typeof onAddNew === 'function' && (
                <button
                  type="button"
                  onClick={onAddNew}
                  className="romduol-3d-mobile-tab romduol-3d-mobile-tab-add"
                  title="បង្កើតក្រដាសទម្រង់ថ្មី"
                >
                  <Plus size={12.5} />
                  <span>{addLabel.replace(/^\+\s*/, '')}</span>
                </button>
              )}

              {canDeleteAny && (
                <button
                  type="button"
                  onClick={() => setDeleteUnlocked((v) => !v)}
                  className={`romduol-3d-mobile-tab romduol-3d-mobile-lock${deleteUnlocked ? ' is-unlocked' : ''}`}
                  title={
                    deleteUnlocked
                      ? 'កំពុងបើកសិទ្ធិលុប — ចុចដើម្បីចាក់សោការពារវិញ'
                      : 'ចាក់សោការពារច្រឡំដៃលុប — ចុចដើម្បីបើកសិទ្ធិលុប'
                  }
                  aria-label={deleteUnlocked ? 'ចាក់សោលុបវិញ' : 'បើកសោដើម្បីលុបក្រដាស'}
                  aria-pressed={deleteUnlocked}
                >
                  {deleteUnlocked ? <Unlock size={12.5} /> : <Lock size={12.5} />}
                </button>
              )}

              {items.map((item, idx) => {
                const isActive = item.id === activeId;
                const fullLabel = String(getLabel(item, idx) || 'ក្រដាសទទេ').trim();
                const label = trimLabel(fullLabel);
                return (
                  <div
                    key={item.id}
                    className={`romduol-3d-mobile-tab-wrap${isActive ? ' is-active' : ''}`}
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      title={`${fmtNum(idx + 1)}. ${fullLabel}`}
                      onClick={() => onSelect && onSelect(item.id)}
                      className={`romduol-3d-mobile-tab${isActive ? ' is-active' : ''}`}
                    >
                      <span className="romduol-3d-dot" aria-hidden="true" />
                      <span>{fmtNum(idx + 1)}. {label}</span>
                    </button>
                    {isActive && isDeleteVisible && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDelete(item);
                        }}
                        title="លុបក្រដាសនេះ"
                        aria-label="លុបក្រដាសនេះ"
                        className="romduol-3d-mobile-del"
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      );
    }

    // PC: Hide cleanly while docked Right Edit Drawer is open so the two never collide
    if (isDrawerOpen) return null;

    return (
      <div
        className="no-print romduol-3d-bookmark-rail"
        role="tablist"
        aria-label={groupLabel ? `បញ្ជីក្រដាស ${groupLabel}` : 'បញ្ជីក្រដាសឯកសារ (ផ្ការំដួល 3D)'}
      >
        {/* Top: Real 3D Right-Facing Cambodian Romduol Flower tucked softly beneath top-right paper edge */}
        <div className="romduol-3d-crown-wrap" aria-hidden="true">
          <div className="romduol-3d-crown-impulse" data-pulse-parity={romduolPulseParity}>
            <img
              src="/assets/bookmark-3d/romduol-crown-3d.png"
              alt=""
              draggable={false}
              className="romduol-3d-crown-img"
            />
          </div>
        </div>

        {/* Middle: Continuous Straight 3D Botanical Stem + Slim Nodes + Swallowtail Silk Ribbons */}
        <div className="romduol-3d-body">
          <div className="romduol-3d-stem-shaft" aria-hidden="true" />
          <div className="romduol-3d-tabs-scroll">
            {((canEdit && typeof onAddNew === 'function') || canDeleteAny) && (
              <div className="romduol-3d-row">
                <span className="romduol-3d-node" aria-hidden="true" />
                <span className="romduol-3d-rib-shadow">
                  <div className={`romduol-3d-rib romduol-3d-rib-add${canDeleteAny ? ' has-lock' : ''}`}>
                    {canEdit && typeof onAddNew === 'function' ? (
                      <button
                        type="button"
                        onClick={onAddNew}
                        title="បង្កើតក្រដាសទម្រង់ថ្មី"
                        className="romduol-3d-add-btn"
                      >
                        <span className="romduol-3d-text">{addLabel}</span>
                      </button>
                    ) : (
                      <span className="romduol-3d-add-btn" style={{ cursor: 'default' }}>
                        <span className="romduol-3d-text">{deleteUnlocked ? 'បើកសិទ្ធិលុប' : 'ចាក់សោលុប'}</span>
                      </span>
                    )}
                    {canDeleteAny && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteUnlocked((v) => !v);
                        }}
                        title={
                          deleteUnlocked
                            ? 'កំពុងបើកសិទ្ធិលុប — ចុចដើម្បីចាក់សោការពារវិញ'
                            : 'ចាក់សោការពារច្រឡំដៃលុប — ចុចដើម្បីបើកសិទ្ធិលុប'
                        }
                        aria-label={deleteUnlocked ? 'ចាក់សោលុបវិញ' : 'បើកសោដើម្បីលុបក្រដាស'}
                        aria-pressed={deleteUnlocked}
                        className={`romduol-3d-lock-btn${deleteUnlocked ? ' is-unlocked' : ''}`}
                      >
                        {deleteUnlocked ? <Unlock size={12.5} /> : <Lock size={12.5} />}
                      </button>
                    )}
                  </div>
                </span>
              </div>
            )}

            {items.map((item, idx) => {
              const isActive = item.id === activeId;
              const fullLabel = String(getLabel(item, idx) || 'ក្រដាសទទេ').trim();
              const label = trimLabel(fullLabel);
              return (
                <div
                  key={item.id}
                  className={`romduol-3d-row${isActive ? ' is-active' : ''}`}
                >
                  <span className={`romduol-3d-node${isActive ? ' is-active' : ''}`} aria-hidden="true" />
                  <span className={`romduol-3d-rib-shadow${isActive ? ' is-active' : ''}`}>
                    <div className={`romduol-3d-rib${isActive ? ' is-active' : ' is-idle'}`}>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        title={`${fmtNum(idx + 1)}. ${fullLabel}`}
                        onClick={() => onSelect && onSelect(item.id)}
                        className="romduol-3d-tab-btn"
                      >
                        <span className="romduol-3d-dot" aria-hidden="true" />
                        <span className="romduol-3d-text">
                          {fmtNum(idx + 1)}. {label}
                        </span>
                      </button>

                      {isDeleteVisible && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDelete(item);
                          }}
                          title="លុបក្រដាសនេះ"
                          aria-label="លុបក្រដាសនេះ"
                          className="romduol-3d-del"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom: Real 3D Amber Bead + White Pearl + Gold Filigree Cap + Gentle Silk Tassel */}
        <div className="romduol-3d-tassel-wrap" aria-hidden="true">
          <div className="romduol-3d-tassel-impulse" data-pulse-parity={romduolPulseParity}>
            <img
              src="/assets/bookmark-3d/romduol-tassel-3d.png"
              alt=""
              draggable={false}
              className="romduol-3d-tassel-img"
            />
          </div>
        </div>
      </div>
    );
  }

  // MOBILE: Sleek horizontal scrollable bookmark strip (never clips off the right edge of 375px screens)
  if (isMobile) {
    return (
      <div
        className="no-print right-paper-bookmark-strip-mobile"
        role="tablist"
        aria-label="បញ្ជីក្រដាសឯកសារ"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          overflowX: 'auto',
          WebkitOverflowScrolling: 'touch',
          padding: '4px 2px 6px',
          scrollbarWidth: 'thin'
        }}
      >
        {groupLabel && (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              flexShrink: 0,
              height: 28,
              padding: '0 9px',
              borderRadius: 999,
              background: pal.tagBg,
              border: `1px solid ${pal.tagBorder}`,
              color: pal.tagColor,
              fontSize: 11.2,
              fontWeight: 800,
              whiteSpace: 'nowrap'
            }}
          >
            {groupLabel}
          </span>
        )}
        {canEdit && typeof onAddNew === 'function' && (
          <button
            type="button"
            onClick={onAddNew}
            className="right-paper-bookmark-add-btn"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              flexShrink: 0,
              height: 32,
              padding: '0 11px',
              borderRadius: 999,
              border: `1.5px dashed ${pal.addBorder}`,
              background: pal.addBg,
              color: pal.addColor,
              fontSize: 12,
              fontWeight: 800,
              fontFamily: 'inherit',
              whiteSpace: 'nowrap',
              cursor: 'pointer'
            }}
          >
            <Plus size={13.5} />
            <span>{addLabel.replace(/^\+\s*/, '')}</span>
          </button>
        )}

        {items.map((item, idx) => {
          const isActive = item.id === activeId;
          const label = trimLabel(getLabel(item, idx));
          return (
            <div
              key={item.id}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                flexShrink: 0,
                borderRadius: 999,
                background: isActive ? pal.activeBg : '#ffffff',
                border: `1.5px solid ${isActive ? pal.activeBorder : groupLabel ? pal.idleBorder : '#cbd5e1'}`,
                boxShadow: isActive ? pal.activeShadow : '0 1px 2px rgba(15, 23, 42, 0.06)',
                overflow: 'hidden'
              }}
            >
              <button
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelect && onSelect(item.id)}
                className={`right-paper-bookmark-tab${isActive ? ' is-active' : ''}`}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  height: 30,
                  padding: isActive && canDeleteAny ? '0 7px 0 10px' : '0 11px',
                  border: 'none',
                  background: 'transparent',
                  color: isActive ? '#ffffff' : '#1e293b',
                  fontSize: 12,
                  fontWeight: isActive ? 800 : 700,
                  fontFamily: 'inherit',
                  whiteSpace: 'nowrap',
                  cursor: 'pointer'
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    background: isActive ? '#ffffff' : groupLabel ? pal.dotColor : '#94a3b8',
                    flexShrink: 0
                  }}
                />
                <span>{fmtNum(idx + 1)}. {label}</span>
              </button>

              {isActive && canDeleteAny && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(item);
                  }}
                  title="លុបក្រដាសនេះ"
                  aria-label="លុបក្រដាសនេះ"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 26,
                    height: 30,
                    border: 'none',
                    borderLeft: '1px solid rgba(255,255,255,0.28)',
                    background: 'rgba(0,0,0,0.12)',
                    color: '#ffffff',
                    cursor: 'pointer'
                  }}
                >
                  <Trash2 size={12.5} />
                </button>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  // PC: Hide rail cleanly while Right Docked Edit Drawer is open so it never collides with drawer
  if (isDrawerOpen) return null;

  return (
    <div
      className={embedded ? 'no-print right-paper-bookmark-group' : `no-print ${clsPrefix}-rail`}
      role="tablist"
      aria-label={groupLabel ? `បញ្ជីក្រដាស ${groupLabel}` : 'បញ្ជីក្រដាសឯកសារ (Bookmark)'}
    >
      {/* Optional Color-Coded Group Header Pill (e.g. មន្ទីរ/សាលា vs វត្ត/ព្រះអនុគណ) */}
      {groupLabel && (
        <div
          className={`${clsPrefix}-group-tag`}
          data-accent={accent}
          style={{
            background: pal.tagBg,
            borderColor: pal.tagBorder,
            color: pal.tagColor
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              background: pal.dotColor,
              flexShrink: 0
            }}
          />
          <span className={`${clsPrefix}-text`}>{groupLabel}</span>
        </div>
      )}

      {/* Top Dashed "+ ក្រដាសថ្មី" Ribbon Tab */}
      {canEdit && typeof onAddNew === 'function' && (
        <button
          type="button"
          onClick={onAddNew}
          className={`${clsPrefix}-add-ribbon`}
          data-accent={accent}
          title="បង្កើតក្រដាសទម្រង់ថ្មី"
          style={{
            background: pal.addBg,
            borderColor: pal.addBorder,
            color: pal.addColor
          }}
        >
          {!isLeft && <span className={`${clsPrefix}-hole`} style={{ borderColor: pal.addBorder }} />}
          <span className={`${clsPrefix}-text`}>{addLabel}</span>
          {isLeft && <span className={`${clsPrefix}-hole`} style={{ borderColor: pal.addBorder }} />}
        </button>
      )}

      {/* Saved Paper Bookmark Ribbons sticking out from the LEFT or RIGHT edge of A4 paper */}
      {items.map((item, idx) => {
        const isActive = item.id === activeId;
        const fullLabel = String(getLabel(item, idx) || 'ក្រដាសទទេ').trim();
        const label = trimLabel(fullLabel);
        return (
          <div
            key={item.id}
            className={`${clsPrefix}-item${isActive ? ' is-active' : ''}`}
            style={
              isActive
                ? {
                    background: pal.activeBg,
                    borderColor: pal.activeBorder,
                    boxShadow: pal.activeShadow
                  }
                : groupLabel
                  ? { borderColor: pal.idleBorder }
                  : undefined
            }
          >
            {isLeft && canDeleteAny && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(item);
                }}
                title="លុបក្រដាសនេះ"
                aria-label="លុបក្រដាសនេះ"
                className={`${clsPrefix}-del`}
                style={{ color: isActive ? '#ffe4e6' : undefined }}
              >
                <Trash2 size={12} />
              </button>
            )}

            <button
              type="button"
              role="tab"
              aria-selected={isActive}
              title={`${fmtNum(idx + 1)}. ${fullLabel}`}
              onClick={() => onSelect && onSelect(item.id)}
              className={`${clsPrefix}-btn`}
              style={{ color: isActive ? '#ffffff' : undefined }}
            >
              {!isLeft && (
                <span
                  className={`${clsPrefix}-hole`}
                  style={{
                    background: isActive ? '#ffffff' : groupLabel ? pal.dotColor : undefined,
                    borderColor: isActive ? 'rgba(255,255,255,0.9)' : groupLabel ? pal.addBorder : undefined
                  }}
                />
              )}
              <span className={`${clsPrefix}-text`}>
                {fmtNum(idx + 1)}. {label}
              </span>
              {isLeft && (
                <span
                  className={`${clsPrefix}-hole`}
                  style={{
                    background: isActive ? '#ffffff' : groupLabel ? pal.dotColor : undefined,
                    borderColor: isActive ? 'rgba(255,255,255,0.9)' : groupLabel ? pal.addBorder : undefined
                  }}
                />
              )}
            </button>

            {!isLeft && canDeleteAny && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(item);
                }}
                title="លុបក្រដាសនេះ"
                aria-label="លុបក្រដាសនេះ"
                className={`${clsPrefix}-del`}
                style={{ color: isActive ? '#ffe4e6' : undefined }}
              >
                <Trash2 size={12} />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default React.memo(RightPaperBookmarkRail);
