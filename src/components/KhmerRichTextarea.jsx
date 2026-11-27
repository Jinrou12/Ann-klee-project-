import React, { useRef, useState, useEffect, useLayoutEffect, useCallback } from 'react';
import {
  normalizeEditorText,
  serializeRunsToMarkers,
  getPlainLengthFromMarkers,
  replacePlainRangeInRuns,
  applyStyleToRuns,
  detectActiveStyleAtSelection,
  runsToEditorHtml,
  markersToEditorHtml,
  readDomRuns,
  getPlainSelectionOffsets,
  setPlainSelectionOffsets,
  insertTypingStyleAnchor
} from '../utils/inlineFormatDom';

const toolbarBtnBase = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 3,
  minHeight: 26,
  padding: '2px 8px',
  borderRadius: 6,
  border: '1px solid #cbd5e1',
  background: '#ffffff',
  color: '#0f172a',
  fontSize: 11.5,
  fontWeight: 700,
  cursor: 'pointer',
  lineHeight: 1.2,
  userSelect: 'none',
  WebkitTapHighlightColor: 'transparent',
  transition: 'background 0.12s ease, border-color 0.12s ease, color 0.12s ease'
};

/**
 * KhmerRichTextarea:
 * True Visual WYSIWYG Khmer rich text editor (MS Word-style — zero ** or == symbols shown!).
 * Supports [B ដិត] (Ctrl+B), [មូល] (Khmer OS Muol Light), [✕ ធម្មតា], Tab indentation,
 * real Space/Enter preservation, and clean plain-text paste across both PC & Mobile (/mp).
 */
export default function KhmerRichTextarea({
  value = '',
  onChange,
  rows = 6,
  placeholder = '',
  tabSpaces = '        ',
  style = null,
  wrapperStyle = null,
  textareaStyle = null
}) {
  const editorRef = useRef(null);
  const lastSyncedRef = useRef(null);
  const isComposingRef = useRef(false);
  const savedSelRef = useRef({ start: 0, end: 0 });
  const [isFocused, setIsFocused] = useState(false);
  const [activeStyle, setActiveStyle] = useState({ isBold: false, isMoul: false });

  const updateActiveStyleSafe = useCallback((nextBold, nextMoul) => {
    setActiveStyle(prev =>
      prev.isBold === nextBold && prev.isMoul === nextMoul
        ? prev
        : { isBold: nextBold, isMoul: nextMoul }
    );
  }, []);

  // Sync external prop changes (initial mount, Undo, Reset, switching section) without disturbing typing
  useLayoutEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const normalized = normalizeEditorText(value);
    if (normalized === lastSyncedRef.current) return;
    el.innerHTML = markersToEditorHtml(normalized, { isMultiline: true });
    el.setAttribute('data-empty', getPlainLengthFromMarkers(normalized) === 0 ? 'true' : 'false');
    lastSyncedRef.current = normalized;
  }, [value]);

  const syncSelectionState = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const sel = getPlainSelectionOffsets(el);
    if (!sel) return;
    savedSelRef.current = sel;
    const runs = readDomRuns(el);
    const det = detectActiveStyleAtSelection(runs, sel.start, sel.end);
    updateActiveStyleSafe(det.isBold, det.isMoul);
  }, [updateActiveStyleSafe]);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const onSelChange = () => syncSelectionState();
    document.addEventListener('selectionchange', onSelChange);
    return () => document.removeEventListener('selectionchange', onSelChange);
  }, [syncSelectionState]);

  const commitRunsAndRestoreCaret = useCallback(
    (runs, selStart, selEnd = selStart) => {
      const el = editorRef.current;
      if (!el) return;
      const nextMarkers = serializeRunsToMarkers(runs);
      el.innerHTML = runsToEditorHtml(runs, { isMultiline: true });
      el.setAttribute('data-empty', getPlainLengthFromMarkers(nextMarkers) === 0 ? 'true' : 'false');
      lastSyncedRef.current = nextMarkers;
      if (nextMarkers !== normalizeEditorText(value) && onChange) {
        onChange(nextMarkers);
      }
      el.focus();
      setPlainSelectionOffsets(el, selStart, selEnd);
      savedSelRef.current = { start: selStart, end: selEnd };
      const det = detectActiveStyleAtSelection(runs, selStart, selEnd);
      updateActiveStyleSafe(det.isBold, det.isMoul);
    },
    [onChange, updateActiveStyleSafe, value]
  );

  const handleInput = useCallback(
    (e) => {
      if (isComposingRef.current || e?.nativeEvent?.isComposing) return;
      const el = editorRef.current;
      if (!el) return;
      const runs = readDomRuns(el);
      const nextMarkers = serializeRunsToMarkers(runs);
      el.setAttribute('data-empty', getPlainLengthFromMarkers(nextMarkers) === 0 ? 'true' : 'false');
      lastSyncedRef.current = nextMarkers;
      if (nextMarkers !== normalizeEditorText(value) && onChange) {
        onChange(nextMarkers);
      }
      syncSelectionState();
    },
    [onChange, syncSelectionState, value]
  );

  const handleFormat = useCallback(
    (action) => {
      const el = editorRef.current;
      if (!el) return;
      const liveSel = getPlainSelectionOffsets(el);
      const sel = liveSel || savedSelRef.current || { start: 0, end: 0 };
      const runs = readDomRuns(el);
      const res = applyStyleToRuns(runs, sel.start, sel.end, action);

      if (res.needsTypingAnchor && (action === 'bold' || action === 'moul')) {
        el.focus();
        setPlainSelectionOffsets(el, sel.start, sel.start);
        insertTypingStyleAnchor(el, action);
        const det = detectActiveStyleAtSelection(readDomRuns(el), sel.start, sel.start);
        const nextBold = action === 'bold' ? !activeStyle.isBold : det.isBold;
        const nextMoul = action === 'moul' ? !activeStyle.isMoul : det.isMoul;
        updateActiveStyleSafe(nextBold, nextMoul);
        return;
      }

      if (res.changed) {
        commitRunsAndRestoreCaret(res.runs, sel.start, sel.end);
      } else {
        el.focus();
        setPlainSelectionOffsets(el, sel.start, sel.end);
      }
    },
    [activeStyle.isBold, activeStyle.isMoul, commitRunsAndRestoreCaret, updateActiveStyleSafe]
  );

  const handleKeyDown = (e) => {
    if (isComposingRef.current || e.nativeEvent?.isComposing) return;
    const el = editorRef.current;
    if (!el) return;

    if ((e.ctrlKey || e.metaKey) && !e.altKey && String(e.key || '').toLowerCase() === 'b') {
      e.preventDefault();
      handleFormat('bold');
      return;
    }

    if (e.key === 'Tab' && tabSpaces) {
      e.preventDefault();
      const sel = getPlainSelectionOffsets(el) || savedSelRef.current || { start: 0, end: 0 };
      const runs = readDomRuns(el);
      const { runs: nextRuns, nextOffset } = replacePlainRangeInRuns(runs, sel.start, sel.end, tabSpaces);
      commitRunsAndRestoreCaret(nextRuns, nextOffset, nextOffset);
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      const sel = getPlainSelectionOffsets(el) || savedSelRef.current || { start: 0, end: 0 };
      const runs = readDomRuns(el);
      const { runs: nextRuns, nextOffset } = replacePlainRangeInRuns(runs, sel.start, sel.end, '\n');
      commitRunsAndRestoreCaret(nextRuns, nextOffset, nextOffset);
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const el = editorRef.current;
    if (!el) return;
    const pasted = e.clipboardData?.getData('text/plain') || '';
    if (!pasted) return;
    const sel = getPlainSelectionOffsets(el) || savedSelRef.current || { start: 0, end: 0 };
    const runs = readDomRuns(el);
    const { runs: nextRuns, nextOffset } = replacePlainRangeInRuns(runs, sel.start, sel.end, pasted);
    commitRunsAndRestoreCaret(nextRuns, nextOffset, nextOffset);
  };

  const preventFocusLoss = (e) => {
    e.preventDefault();
  };

  const defaultMinHeight = Math.max(54, rows * 23 + 16);

  const mergedEditorStyle = {
    width: '100%',
    minHeight: defaultMinHeight,
    padding: '8px 10px',
    border: 'none',
    outline: 'none',
    fontSize: 13.5,
    fontFamily: "'Khmer OS Siemreap', 'Battambang', sans-serif",
    color: '#0f172a',
    background: '#ffffff',
    lineHeight: 1.72,
    boxSizing: 'border-box',
    overflowY: 'auto',
    display: 'block',
    cursor: 'text',
    ...style,
    ...textareaStyle
  };

  const isEmpty = getPlainLengthFromMarkers(value) === 0;

  return (
    <div
      style={{
        borderRadius: 8,
        border: isFocused ? '1.5px solid #d97706' : '1px solid #cbd5e1',
        background: '#ffffff',
        overflow: 'hidden',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        ...wrapperStyle
      }}
    >
      {/* Compact Formatting Toolbar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 5,
          padding: '4px 7px',
          background: '#f8fafc',
          borderBottom: '1px solid #e2e8f0',
          flexShrink: 0
        }}
      >
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
          <button
            type="button"
            onMouseDown={preventFocusLoss}
            onClick={() => handleFormat('bold')}
            title="គូសជ្រើសពាក្យ រួចចុចដើម្បីដាក់/ដកអក្សរដិត (Ctrl+B)"
            style={{
              ...toolbarBtnBase,
              background: activeStyle.isBold ? '#d97706' : '#fffbeb',
              borderColor: activeStyle.isBold ? '#b45309' : '#fcd34d',
              color: activeStyle.isBold ? '#ffffff' : '#92400e'
            }}
          >
            <strong style={{ fontWeight: 900, fontSize: 12.5 }}>B</strong>
            <span>ដិត</span>
          </button>
          <button
            type="button"
            onMouseDown={preventFocusLoss}
            onClick={() => handleFormat('moul')}
            title="គូសជ្រើសពាក្យ រួចចុចដើម្បីដាក់/ដកអក្សរមូល"
            style={{
              ...toolbarBtnBase,
              background: activeStyle.isMoul ? '#1d4ed8' : '#eff6ff',
              borderColor: activeStyle.isMoul ? '#1e40af' : '#bfdbfe',
              color: activeStyle.isMoul ? '#ffffff' : '#1e3a8a'
            }}
          >
            <span style={{ fontFamily: "'Khmer OS Muol Light', 'Moul', serif", fontWeight: 400, fontSize: 11 }}>
              មូល
            </span>
          </button>
          <button
            type="button"
            onMouseDown={preventFocusLoss}
            onClick={() => handleFormat('clear')}
            title="លុបអក្សរដិត/មូលត្រង់កន្លែងជ្រើស"
            style={{
              ...toolbarBtnBase,
              color: '#475569'
            }}
          >
            <span>✕ ធម្មតា</span>
          </button>
        </div>
        <span style={{ fontSize: 10.5, color: '#64748b', fontWeight: 600 }}>
          ជ្រើសពាក្យ រួចចុច B (Ctrl+B)
        </span>
      </div>

      <div
        ref={editorRef}
        className="khmer-wysiwyg-editor"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        data-placeholder={placeholder}
        data-empty={isEmpty ? 'true' : 'false'}
        onFocus={() => {
          setIsFocused(true);
          syncSelectionState();
        }}
        onBlur={() => setIsFocused(false)}
        onInput={handleInput}
        onCompositionStart={() => {
          isComposingRef.current = true;
        }}
        onCompositionEnd={() => {
          isComposingRef.current = false;
          handleInput();
        }}
        onKeyDown={handleKeyDown}
        onKeyUp={syncSelectionState}
        onMouseUp={syncSelectionState}
        onTouchEnd={syncSelectionState}
        onPaste={handlePaste}
        style={mergedEditorStyle}
      />
    </div>
  );
}
