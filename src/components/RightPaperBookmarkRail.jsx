import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { toKhmerDigits } from '../utils/khmerNumerals';

/**
 * Right-Edge Paper Bookmark Ribbon Rail (PC) + Horizontal Bookmark Strip (Mobile)
 * Mirrors the bookmark ribbon UX from reference design, positioned cleanly on the RIGHT edge
 * of the A4 paper on PC (away from the left app navigation rail) and collapsing automatically
 * when the docked right Edit Drawer is open so the two never overlap.
 */
export default function RightPaperBookmarkRail({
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
  accent = 'rose', // 'rose' | 'violet' | 'indigo' | 'emerald'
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
      addColor: '#be123c'
    },
    violet: {
      activeBg: 'linear-gradient(135deg, #6d28d9 0%, #5b21b6 100%)',
      activeBorder: '#4c1d95',
      activeShadow: '0 4px 12px rgba(109, 40, 217, 0.34)',
      addBg: '#f5f3ff',
      addBorder: '#c4b5fd',
      addColor: '#6d28d9'
    },
    emerald: {
      activeBg: 'linear-gradient(135deg, #15803d 0%, #166534 100%)',
      activeBorder: '#14532d',
      activeShadow: '0 4px 12px rgba(21, 128, 61, 0.34)',
      addBg: '#f0fdf4',
      addBorder: '#86efac',
      addColor: '#15803d'
    },
    indigo: {
      activeBg: 'linear-gradient(135deg, #1d4ed8 0%, #1e40af 100%)',
      activeBorder: '#1e3a8a',
      activeShadow: '0 4px 12px rgba(29, 78, 216, 0.34)',
      addBg: '#eff6ff',
      addBorder: '#93c5fd',
      addColor: '#1d4ed8'
    }
  };
  const pal = paletteMap[accent] || paletteMap.indigo;

  const trimLabel = (raw) => {
    const clean = String(raw || 'ក្រដាសទទេ').trim();
    return clean.length > maxLabelChars ? `${clean.slice(0, maxLabelChars)}…` : clean;
  };

  const canDeleteAny = Boolean(canEdit && typeof onDelete === 'function' && items.length > 1);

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
                border: `1.5px solid ${isActive ? pal.activeBorder : '#cbd5e1'}`,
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
                    background: isActive ? '#ffffff' : '#94a3b8',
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
      className="no-print right-paper-bookmark-rail"
      role="tablist"
      aria-label="បញ្ជីក្រដាសឯកសារ (Bookmark)"
    >
      {/* Top Dashed "+ ក្រដាសថ្មី" Ribbon Tab */}
      {canEdit && typeof onAddNew === 'function' && (
        <button
          type="button"
          onClick={onAddNew}
          className="right-paper-bookmark-add-ribbon"
          title="បង្កើតក្រដាសទម្រង់ថ្មី (ទទេស្អាត)"
          style={{
            background: pal.addBg,
            borderColor: pal.addBorder,
            color: pal.addColor
          }}
        >
          <span className="right-paper-bookmark-hole" style={{ borderColor: pal.addBorder }} />
          <span className="right-paper-bookmark-text">{addLabel}</span>
        </button>
      )}

      {/* Saved Paper Bookmark Ribbons sticking out from the RIGHT edge of A4 paper */}
      {items.map((item, idx) => {
        const isActive = item.id === activeId;
        const fullLabel = String(getLabel(item, idx) || 'ក្រដាសទទេ').trim();
        const label = trimLabel(fullLabel);
        return (
          <div
            key={item.id}
            className={`right-paper-bookmark-item${isActive ? ' is-active' : ''}`}
            style={
              isActive
                ? {
                    background: pal.activeBg,
                    borderColor: pal.activeBorder,
                    boxShadow: pal.activeShadow
                  }
                : undefined
            }
          >
            <button
              type="button"
              role="tab"
              aria-selected={isActive}
              title={`${fmtNum(idx + 1)}. ${fullLabel}`}
              onClick={() => onSelect && onSelect(item.id)}
              className="right-paper-bookmark-btn"
              style={{ color: isActive ? '#ffffff' : undefined }}
            >
              <span
                className="right-paper-bookmark-hole"
                style={{
                  background: isActive ? '#ffffff' : undefined,
                  borderColor: isActive ? 'rgba(255,255,255,0.9)' : undefined
                }}
              />
              <span className="right-paper-bookmark-text">
                {fmtNum(idx + 1)}. {label}
              </span>
            </button>

            {canDeleteAny && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(item);
                }}
                title="លុបក្រដាសនេះ"
                aria-label="លុបក្រដាសនេះ"
                className="right-paper-bookmark-del"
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
