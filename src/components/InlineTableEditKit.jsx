import React from 'react';
import { Trash2 } from 'lucide-react';

/**
 * Shared Inline A4 Table Row Editing Primitives (Screen === Print === PDF Guard)
 * Matches OfficialLeaveDocument.jsx visual pattern:
 * - Double-click a row -> every cell becomes an amber-bordered inline input/select inside the A4 table
 * - Right-hand `.no-print` action column shows red Trash2 icon normally and green "រួច" button while editing
 * - All `.no-print` <col>/<th>/<td> elements are automatically stripped during Print & PDF export
 */

export function InlineActionCol({ show = false, width = 30 }) {
  if (!show) return null;
  return <col className="no-print" style={{ width }} />;
}

export function InlineActionTh({ show = false, rowSpan = 1, width = 30 }) {
  if (!show) return null;
  return (
    <th
      rowSpan={rowSpan}
      className="no-print"
      style={{
        border: '1px solid #cbd5e1',
        width,
        background: '#f8fafc',
        padding: 1
      }}
    />
  );
}

export function InlineActionBlankTd({ show = false, colSpan = 1 }) {
  if (!show) return null;
  return (
    <td
      colSpan={colSpan}
      className="no-print"
      style={{
        border: '1px solid #cbd5e1',
        background: '#f8fafc',
        padding: 1
      }}
    />
  );
}

export function InlineActionTd({
  show = false,
  isEditing = false,
  onDone = null,
  onDelete = null,
  deleteTitle = 'លុបជួរនេះ',
  doneLabel = 'រួច'
}) {
  if (!show) return null;
  return (
    <td
      className="no-print"
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      style={{
        border: '1px solid #cbd5e1',
        textAlign: 'center',
        verticalAlign: 'middle',
        padding: 1,
        background: isEditing ? '#f0fdf4' : '#ffffff'
      }}
    >
      {isEditing ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDone?.();
          }}
          style={{
            background: '#15803d',
            color: '#ffffff',
            border: 'none',
            fontSize: 10,
            fontWeight: 700,
            padding: '2px 4px',
            borderRadius: 4,
            cursor: 'pointer',
            lineHeight: 1.3,
            whiteSpace: 'nowrap',
            fontFamily: 'inherit'
          }}
          title="រក្សាទុកជួរនេះ (Enter)"
        >
          {doneLabel}
        </button>
      ) : onDelete ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          style={{
            background: 'transparent',
            color: '#ef4444',
            border: 'none',
            padding: 1,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
          title={deleteTitle}
        >
          <Trash2 size={13} />
        </button>
      ) : null}
    </td>
  );
}

export function InlineCellInput({
  value = '',
  onChange,
  onEnter = null,
  onEscape = null,
  align = 'left',
  compact = false,
  autoFocus = false,
  placeholder = '',
  inputMode = undefined,
  list = undefined,
  style = undefined
}) {
  return (
    <input
      type="text"
      className="inline-a4-cell-input"
      value={value ?? ''}
      onChange={(e) => onChange?.(e.target.value)}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          onEnter?.();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          onEscape?.();
        }
      }}
      autoFocus={autoFocus}
      placeholder={placeholder}
      inputMode={inputMode}
      list={list}
      style={{
        width: '100%',
        minWidth: 0,
        boxSizing: 'border-box',
        border: '1px solid #b45309',
        borderRadius: 3,
        padding: compact ? '1.5px 3px' : '2px 4px',
        fontSize: compact ? 11.5 : 13,
        fontFamily: 'inherit',
        color: '#0f172a',
        background: '#ffffff',
        textAlign: align,
        outline: 'none',
        lineHeight: 1.35,
        ...style
      }}
    />
  );
}

export function InlineCellSelect({
  value = '',
  onChange,
  options = [],
  includeEmptyOption = false,
  emptyLabel = '—',
  onEnter = null,
  onEscape = null,
  align = 'center',
  compact = false,
  autoFocus = false,
  style = undefined
}) {
  return (
    <select
      className="inline-a4-cell-input"
      value={value ?? ''}
      onChange={(e) => onChange?.(e.target.value)}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          onEnter?.();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          onEscape?.();
        }
      }}
      autoFocus={autoFocus}
      style={{
        width: '100%',
        minWidth: 0,
        boxSizing: 'border-box',
        border: '1px solid #b45309',
        borderRadius: 3,
        padding: compact ? '1px 1px' : '2px 2px',
        fontSize: compact ? 11 : 12.5,
        fontFamily: 'inherit',
        color: '#0f172a',
        background: '#ffffff',
        textAlign: align,
        outline: 'none',
        lineHeight: 1.35,
        ...style
      }}
    >
      {includeEmptyOption && <option value="">{emptyLabel}</option>}
      {options.map((opt) => {
        const optVal = typeof opt === 'object' ? opt.value : opt;
        const optLabel = typeof opt === 'object' ? opt.label : opt;
        return (
          <option key={String(optVal)} value={optVal}>
            {optLabel}
          </option>
        );
      })}
    </select>
  );
}
