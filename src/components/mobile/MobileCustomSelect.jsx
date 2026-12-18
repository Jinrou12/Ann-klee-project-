import React, { useState, useEffect, useRef, useCallback, Children, isValidElement } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check } from 'lucide-react';

/**
 * MobileCustomSelect (Upgraded Unified Modern Dropdown for PC & Mobile /mp):
 * Replaces browser-native `<select>` popups with a sleek, portaled, rounded popover list
 * featuring smooth animation, Dark Mode support, dark/colored trigger awareness,
 * viewport edge clamping, auto-scroll to active option, and `<optgroup>` support.
 *
 * Drop-in API compatible with `<select>`: supports `<option>`/`<optgroup>` children
 * or `options={[{ value, label, disabled }]}`, and fires `{ target: { value } }`.
 */
export default function MobileCustomSelect({
  value,
  defaultValue,
  onChange,
  onClick,
  options,
  children,
  style = {},
  className = '',
  mobileOnly = false,
  disabled = false,
  title,
  id,
  name,
  'aria-label': ariaLabel
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [popoverRect, setPopoverRect] = useState(null);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);
  const selectedItemRef = useRef(null);

  const isDesktopViewport =
    mobileOnly && typeof window !== 'undefined' && window.innerWidth > 768;

  // Flatten `<option>` and `<optgroup>` children (or `options` array) into structured entries
  const parsedEntries = React.useMemo(() => {
    if (Array.isArray(options) && options.length > 0) {
      return options.map((o) => ({
        kind: 'option',
        value: String(o.value ?? ''),
        label: o.label ?? String(o.value ?? ''),
        disabled: Boolean(o.disabled)
      }));
    }
    const list = [];
    const walk = (nodes) => {
      Children.forEach(nodes, (child) => {
        if (!isValidElement(child)) return;
        if (child.type === 'option') {
          const rawVal = child.props.value !== undefined ? child.props.value : child.props.children;
          list.push({
            kind: 'option',
            value: String(rawVal ?? ''),
            label: child.props.children ?? String(rawVal ?? ''),
            disabled: Boolean(child.props.disabled)
          });
        } else if (child.type === 'optgroup') {
          if (child.props.label) {
            list.push({ kind: 'group', label: String(child.props.label) });
          }
          walk(child.props.children);
        } else if (child.type === React.Fragment) {
          walk(child.props.children);
        }
      });
    };
    walk(children);
    return list;
  }, [options, children]);

  const parsedOptions = React.useMemo(
    () => parsedEntries.filter((e) => e.kind === 'option'),
    [parsedEntries]
  );

  const computePopoverPosition = useCallback(() => {
    if (!triggerRef.current || typeof window === 'undefined') return;
    const rect = triggerRef.current.getBoundingClientRect();
    const vw = window.innerWidth || 360;
    const vh = window.innerHeight || 640;
    const margin = 8;
    const popoverW = Math.min(vw - margin * 2, Math.max(164, Math.ceil(rect.width)));

    let left = rect.left;
    if (left + popoverW > vw - margin) {
      left = Math.max(margin, rect.right - popoverW);
    }
    left = Math.max(margin, Math.min(left, vw - popoverW - margin));

    const spaceBelow = vh - rect.bottom - 10;
    const spaceAbove = rect.top - 10;
    const openUp = spaceBelow < 180 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(120, Math.min(276, (openUp ? spaceAbove : spaceBelow) - 8));

    setPopoverRect({
      left,
      width: popoverW,
      openUp,
      top: openUp ? undefined : Math.max(margin, rect.bottom + 6),
      bottom: openUp ? Math.max(margin, vh - rect.top + 6) : undefined,
      maxHeight
    });
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;

    computePopoverPosition();

    // Auto-scroll selected item into view smoothly inside popover
    const rafId = requestAnimationFrame(() => {
      if (selectedItemRef.current && typeof selectedItemRef.current.scrollIntoView === 'function') {
        selectedItemRef.current.scrollIntoView({ block: 'nearest' });
      }
    });

    const handleOutside = (e) => {
      const inTrigger = rootRef.current && rootRef.current.contains(e.target);
      const inPopover = popoverRef.current && popoverRef.current.contains(e.target);
      if (!inTrigger && !inPopover) {
        setIsOpen(false);
      }
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    const handleReposition = (e) => {
      if (popoverRef.current && e?.target && popoverRef.current.contains(e.target)) {
        return;
      }
      computePopoverPosition();
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    document.addEventListener('keydown', handleEscape);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, { capture: true, passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleEscape);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, { capture: true });
    };
  }, [isOpen, computePopoverPosition]);

  if (isDesktopViewport) {
    return (
      <select
        id={id}
        name={name}
        aria-label={ariaLabel}
        className={className}
        value={value}
        defaultValue={defaultValue}
        onChange={onChange}
        onClick={onClick}
        style={style}
        disabled={disabled}
        title={title}
      >
        {children}
      </select>
    );
  }

  const effectiveVal = value !== undefined ? value : defaultValue;
  const strValue = String(effectiveVal ?? '');
  const selectedOption =
    parsedOptions.find((o) => o.value === strValue) ||
    parsedOptions[0] || { value: strValue, label: strValue };

  const handleToggle = (e) => {
    if (typeof onClick === 'function') onClick(e);
    if (disabled) return;
    if (!isOpen) {
      computePopoverPosition();
    }
    setIsOpen((prev) => !prev);
  };

  const handleSelectOption = (nextVal) => {
    setIsOpen(false);
    if (typeof onChange === 'function') {
      onChange({
        target: { value: nextVal, name: name || '' },
        currentTarget: { value: nextVal, name: name || '' }
      });
    }
  };

  const {
    width,
    minWidth,
    maxWidth,
    margin,
    marginTop,
    marginBottom,
    marginLeft,
    marginRight,
    flex,
    flexShrink,
    flexGrow,
    alignSelf,
    padding = '8px 10px',
    border = '1px solid #cbd5e1',
    borderRadius = 9,
    background = '#ffffff',
    color = '#0f172a',
    fontSize = 13,
    fontWeight = 600,
    boxShadow,
    ...restStyle
  } = style || {};

  const isLightTextTrigger =
    typeof color === 'string' &&
    (/#fff/i.test(color.trim()) || /^white$/i.test(color.trim()) || /255\s*,\s*255\s*,\s*255/.test(color));

  const resolvedOpenBg = isLightTextTrigger ? background : '#fffbeb';
  const resolvedOpenBorder = isLightTextTrigger ? border : '1.5px solid #d97706';
  const resolvedOpenShadow = isLightTextTrigger
    ? '0 0 0 3px rgba(148, 163, 184, 0.3)'
    : '0 0 0 3px rgba(217, 119, 6, 0.14)';

  const portalHost =
    typeof document !== 'undefined'
      ? document.querySelector('.monastic-app') || document.body
      : null;

  const popoverNode =
    isOpen && popoverRect ? (
      <div
        ref={popoverRef}
        className="agy-select-popover month-popover-shell no-print"
        data-open-up={popoverRect.openUp ? 'true' : 'false'}
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'fixed',
          left: popoverRect.left,
          top: popoverRect.top,
          bottom: popoverRect.bottom,
          width: popoverRect.width,
          maxWidth: 'calc(100vw - 16px)',
          zIndex: 9999
        }}
      >
        <div
          role="listbox"
          className="agy-select-popover-scroll month-popover-scroll"
          style={{ maxHeight: popoverRect.maxHeight }}
        >
          {parsedEntries.map((entry, idx) => {
            if (entry.kind === 'group') {
              return (
                <div
                  key={`grp-${idx}-${entry.label}`}
                  className="agy-select-popover-group"
                >
                  {entry.label}
                </div>
              );
            }
            const isSelected = entry.value === strValue;
            return (
              <button
                key={`opt-${idx}-${entry.value}`}
                ref={isSelected ? selectedItemRef : null}
                type="button"
                role="option"
                disabled={entry.disabled}
                aria-selected={isSelected}
                className={`agy-select-popover-item month-popover-item${isSelected ? ' is-selected' : ''}`}
                onClick={() => !entry.disabled && handleSelectOption(entry.value)}
              >
                <span className="agy-select-popover-item-left">
                  <span className="agy-select-popover-dot" />
                  <span className="agy-select-popover-label">{entry.label}</span>
                </span>
                {isSelected && (
                  <span className="agy-select-popover-check">
                    <Check size={12} strokeWidth={2.9} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    ) : null;

  return (
    <div
      ref={rootRef}
      style={{
        position: 'relative',
        display: width === '100%' ? 'block' : 'inline-block',
        width: width || 'auto',
        minWidth,
        maxWidth,
        margin,
        marginTop: margin === undefined ? (marginTop || 0) : undefined,
        marginBottom,
        marginLeft,
        marginRight,
        flex,
        flexShrink: flexShrink ?? (width === '100%' ? undefined : 0),
        flexGrow,
        alignSelf
      }}
    >
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className={`agy-select-trigger${isLightTextTrigger ? ' is-dark-trigger' : ''}${className ? ` ${className}` : ''}`}
        disabled={disabled}
        title={title}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={handleToggle}
        style={{
          ...restStyle,
          width: '100%',
          padding,
          borderRadius,
          border: isOpen ? resolvedOpenBorder : border,
          background: isOpen ? resolvedOpenBg : background,
          color,
          fontSize,
          fontWeight,
          fontFamily: restStyle.fontFamily || 'inherit',
          boxShadow: isOpen ? resolvedOpenShadow : boxShadow,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
          cursor: disabled ? 'not-allowed' : 'pointer',
          opacity: disabled ? 0.6 : 1,
          whiteSpace: 'nowrap',
          boxSizing: 'border-box',
          textAlign: 'left',
          transition: 'border-color 0.15s ease, box-shadow 0.15s ease, background 0.15s ease'
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
          {selectedOption.label}
        </span>
        <ChevronDown
          size={14}
          color={isLightTextTrigger ? 'rgba(255, 255, 255, 0.9)' : '#64748b'}
          style={{
            flexShrink: 0,
            transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.18s cubic-bezier(0.22, 1, 0.36, 1)'
          }}
        />
      </button>

      {popoverNode && portalHost ? createPortal(popoverNode, portalHost) : popoverNode}
    </div>
  );
}
