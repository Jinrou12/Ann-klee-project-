import React, { useEffect } from 'react';
import { AlertCircle, ArrowRight, X } from 'lucide-react';
import { toKhmerDigits } from '../utils/khmerNumerals';

/**
 * Smoothly scrolls to a required form field marked with `data-field-key="<key>"`,
 * flashes a vivid red shake/pulse ring so the user spots it instantly, and focuses the input.
 */
export function scrollAndFocusPublicField(fieldKey, { delayMs = 70 } = {}) {
  if (typeof document === 'undefined' || !fieldKey) return;
  window.setTimeout(() => {
    const el = document.querySelector(`[data-field-key="${CSS.escape(String(fieldKey))}"]`);
    if (!el) return;
    try {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch {
      el.scrollIntoView();
    }
    el.classList.remove('agy-field-attention-flash');
    // Force reflow so repeated taps re-trigger the pulse animation
    void el.offsetWidth;
    el.classList.add('agy-field-attention-flash');
    window.setTimeout(() => {
      el.classList.remove('agy-field-attention-flash');
    }, 1800);

    const focusable = el.querySelector('input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled])');
    if (focusable && typeof focusable.focus === 'function') {
      window.setTimeout(() => {
        try {
          focusable.focus({ preventScroll: true });
        } catch {
          focusable.focus();
        }
      }, 280);
    }
  }, delayMs);
}

/**
 * Shared Missing-Fields Pop-Up Modal across all 4 Public Online Links (`/apply`, `/cert`, `/leave`, `/enroll`).
 * Shows the exact missing fields in Khmer + 1-tap jump/scroll/highlight right to the field.
 */
export default function PublicFormValidationPopup({
  items = [],
  onClose,
  onJumpToField,
  accentColor = '#be123c'
}) {
  useEffect(() => {
    if (!items || items.length === 0) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [items, onClose]);

  return (
    <>
      <style>{`
        @keyframes agyFieldShakePulse {
          0% { box-shadow: 0 0 0 0 rgba(220, 38, 38, 0.55); transform: translateX(0); }
          15% { transform: translateX(-5px); }
          30% { transform: translateX(5px); box-shadow: 0 0 0 6px rgba(220, 38, 38, 0.25); }
          45% { transform: translateX(-4px); }
          60% { transform: translateX(4px); }
          75% { transform: translateX(-2px); box-shadow: 0 0 0 10px rgba(220, 38, 38, 0); }
          100% { transform: translateX(0); box-shadow: 0 0 0 0 rgba(220, 38, 38, 0); }
        }
        .agy-field-attention-flash {
          border-radius: 12px;
          background: rgba(254, 226, 226, 0.55);
          outline: 2px solid #dc2626;
          outline-offset: 4px;
          animation: agyFieldShakePulse 0.85s ease-out 2;
        }
      `}</style>
      {items && items.length > 0 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="ជូនដំណឹងប្រឡោះដែលភ្លេចបំពេញ"
          onClick={() => onClose?.()}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 10050,
            background: 'rgba(15, 23, 42, 0.62)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 440,
              background: '#ffffff',
              borderRadius: 18,
              border: '1.5px solid #fca5a5',
              boxShadow: '0 24px 60px rgba(15, 23, 42, 0.34)',
              overflow: 'hidden',
              fontFamily: "'Kantumruy Pro', 'Khmer OS Siemreap', sans-serif"
            }}
          >
            {/* Header */}
            <div
              style={{
                background: 'linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%)',
                borderBottom: '1px solid #fecaca',
                padding: '14px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 11,
                    background: '#dc2626',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}
                >
                  <AlertCircle size={20} />
                </div>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 800, color: '#991b1b', lineHeight: 1.3 }}>
                    សូមបំពេញប្រឡោះដែលខ្វះ ({toKhmerDigits(items.length)})
                  </div>
                  <div style={{ fontSize: 11.8, color: '#b91c1c', fontWeight: 600 }}>
                    ចុចលើចំណុចខាងក្រោមដើម្បីរំកិលទៅបំពេញភ្លាម
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onClose?.()}
                aria-label="បិទ"
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 8,
                  border: 'none',
                  background: 'rgba(185, 28, 28, 0.1)',
                  color: '#991b1b',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0
                }}
              >
                <X size={17} />
              </button>
            </div>

            {/* Missing Fields List */}
            <div style={{ padding: '12px 14px', maxHeight: '52vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {items.map((item, idx) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onJumpToField?.(item)}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    padding: '10px 12px',
                    borderRadius: 12,
                    border: '1.5px solid #fecaca',
                    background: '#fff5f5',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 9, minWidth: 0 }}>
                    <span
                      style={{
                        minWidth: 22,
                        height: 22,
                        borderRadius: 999,
                        background: '#dc2626',
                        color: '#ffffff',
                        fontSize: 11.5,
                        fontWeight: 800,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        marginTop: 1
                      }}
                    >
                      {toKhmerDigits(idx + 1)}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13.4, fontWeight: 800, color: '#7f1d1d', lineHeight: 1.35 }}>
                        {item.label}
                        {item.tabLabel ? (
                          <span style={{ fontSize: 11, fontWeight: 700, color: '#0369a1', marginLeft: 6 }}>
                            ({item.tabLabel})
                          </span>
                        ) : null}
                      </div>
                      <div style={{ fontSize: 11.8, color: '#b91c1c', fontWeight: 600, marginTop: 1 }}>
                        {item.message}
                      </div>
                    </div>
                  </div>
                  <span
                    style={{
                      fontSize: 11.4,
                      fontWeight: 800,
                      color: '#dc2626',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 3,
                      whiteSpace: 'nowrap',
                      flexShrink: 0
                    }}
                  >
                    ទៅបំពេញ <ArrowRight size={13} />
                  </span>
                </button>
              ))}
            </div>

            {/* Footer Action */}
            <div style={{ padding: '10px 14px 14px', borderTop: '1px solid #f1f5f9', display: 'flex', gap: 8 }}>
              <button
                type="button"
                onClick={() => onClose?.()}
                style={{
                  height: 42,
                  padding: '0 14px',
                  borderRadius: 11,
                  border: '1.5px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#334155',
                  fontSize: 13,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: 'pointer'
                }}
              >
                បិទ
              </button>
              <button
                type="button"
                onClick={() => onJumpToField?.(items[0])}
                style={{
                  flex: 1,
                  height: 42,
                  padding: '0 14px',
                  borderRadius: 11,
                  border: 'none',
                  background: accentColor,
                  color: '#ffffff',
                  fontSize: 13.6,
                  fontWeight: 800,
                  fontFamily: 'inherit',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  cursor: 'pointer'
                }}
              >
                <span>ទៅបំពេញប្រឡោះដំបូង</span>
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
