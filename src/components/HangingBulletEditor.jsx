import React, { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback } from 'react';
import {
  normalizeEditorText,
  parseMarkersToRuns,
  serializeRunsToMarkers,
  getPlainLengthFromMarkers,
  splitRunsAtPlainOffset,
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

const LEADING_BULLET_PREFIX_RE = /^[>➢•❖▪◦-]+ ?/;

const bulletToolbarBtnStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 3,
  minHeight: 25,
  padding: '2px 7px',
  borderRadius: 6,
  border: '1px solid #cbd5e1',
  background: '#ffffff',
  color: '#0f172a',
  fontSize: 11,
  fontWeight: 700,
  cursor: 'pointer',
  lineHeight: 1.2,
  userSelect: 'none',
  WebkitTapHighlightColor: 'transparent',
  transition: 'background 0.12s ease, border-color 0.12s ease, color 0.12s ease'
};

function stripBulletPrefixPreserveSpaces(line = '') {
  return String(line ?? '').replace(LEADING_BULLET_PREFIX_RE, '');
}

/**
 * Crisp 3D shaded arrowhead bullet (`➢`) matching OfficialWelcomeSpeechDocument.jsx
 */
function EditorArrowBullet() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      aria-hidden="true"
      style={{ display: 'inline-block', verticalAlign: '-2px', flexShrink: 0 }}
    >
      <polygon points="1,2 15,8 4.6,8" fill="#ffffff" stroke="#0f172a" strokeWidth="1.05" strokeLinejoin="miter" />
      <polygon points="4.6,8 15,8 1,14" fill="#0f172a" stroke="#0f172a" strokeWidth="1.05" strokeLinejoin="miter" />
    </svg>
  );
}

/**
 * Single visual WYSIWYG bullet row (contentEditable — displays real Bold & Muol Light, zero ** or ==).
 */
function BulletEditableRow({
  idx,
  value,
  registerRef,
  onFocusRow,
  onBlurRow,
  onInputRow,
  onKeyDownRow,
  onPasteRow,
  onSelectionSync
}) {
  const elRef = useRef(null);
  const lastSyncedRef = useRef(null);
  const isComposingRef = useRef(false);

  useLayoutEffect(() => {
    const el = elRef.current;
    if (!el) return;
    registerRef(idx, el, lastSyncedRef);
    const normalized = normalizeEditorText(value);
    if (normalized === lastSyncedRef.current) return;
    el.innerHTML = markersToEditorHtml(normalized, { isMultiline: false });
    lastSyncedRef.current = normalized;
  }, [idx, value, registerRef]);

  useEffect(() => {
    return () => {
      registerRef(idx, null, null);
    };
  }, [idx, registerRef]);

  const flushDom = (e) => {
    if (isComposingRef.current || e?.nativeEvent?.isComposing) return;
    const el = elRef.current;
    if (!el) return;
    const runs = readDomRuns(el);
    const nextMarkers = serializeRunsToMarkers(runs).replace(/\n/g, ' ');
    lastSyncedRef.current = nextMarkers;
    onInputRow(idx, nextMarkers);
    onSelectionSync(idx, el);
  };

  return (
    <div
      ref={el => {
        elRef.current = el;
        registerRef(idx, el, lastSyncedRef);
      }}
      className="khmer-wysiwyg-editor"
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-multiline="false"
      onFocus={() => {
        onFocusRow(idx);
        if (elRef.current) onSelectionSync(idx, elRef.current);
      }}
      onBlur={onBlurRow}
      onInput={flushDom}
      onCompositionStart={() => {
        isComposingRef.current = true;
      }}
      onCompositionEnd={() => {
        isComposingRef.current = false;
        flushDom();
      }}
      onKeyDown={e => {
        if (isComposingRef.current || e.nativeEvent?.isComposing) return;
        onKeyDownRow(e, idx, elRef.current, lastSyncedRef);
      }}
      onKeyUp={() => {
        if (elRef.current) onSelectionSync(idx, elRef.current);
      }}
      onMouseUp={() => {
        if (elRef.current) onSelectionSync(idx, elRef.current);
      }}
      onTouchEnd={() => {
        if (elRef.current) onSelectionSync(idx, elRef.current);
      }}
      onPaste={e => onPasteRow(e, idx, elRef.current, lastSyncedRef)}
      style={{
        flex: 1,
        width: '100%',
        minHeight: 23,
        border: 'none',
        outline: 'none',
        padding: 0,
        margin: 0,
        background: 'transparent',
        fontSize: 13.2,
        lineHeight: '23px',
        color: '#0f172a',
        fontFamily: "'Khmer OS Siemreap', 'Battambang', 'Kantumruy Pro', sans-serif",
        cursor: 'text'
      }}
    />
  );
}

/**
 * HangingBulletEditor:
 * Renders each bullet item (➢, ❖ or -) with a true hanging indent AND visual WYSIWYG formatting
 * ([B ដិត] / Ctrl+B, [មូល], [✕ ធម្មតា] — ZERO visible ** or == markers!) matching the A4 paper.
 */
export default function HangingBulletEditor({
  value = '',
  onChange,
  bullet = '-',
  rows = 5,
  minHeight = null,
  maxHeight = 320,
  fillHeight = false
}) {
  const rowRefs = useRef([]);
  const rowSyncRefs = useRef([]);
  const activeRowIdxRef = useRef(0);
  const savedSelRef = useRef({ rowIdx: 0, start: 0, end: 0 });
  const [isFocused, setIsFocused] = useState(false);
  const [activeStyle, setActiveStyle] = useState({ isBold: false, isMoul: false });

  const items = useMemo(() => {
    const raw = normalizeEditorText(value);
    if (!raw) return [''];
    return raw.split('\n').map(stripBulletPrefixPreserveSpaces);
  }, [value]);

  const registerRowRef = useCallback((idx, el, syncRef) => {
    rowRefs.current[idx] = el;
    rowSyncRefs.current[idx] = syncRef;
  }, []);

  const updateActiveStyleSafe = useCallback((nextBold, nextMoul) => {
    setActiveStyle(prev =>
      prev.isBold === nextBold && prev.isMoul === nextMoul
        ? prev
        : { isBold: nextBold, isMoul: nextMoul }
    );
  }, []);

  const commitItems = useCallback(
    (nextItems) => {
      const safeItems = nextItems.length > 0 ? nextItems : [''];
      const serialized = safeItems.map(line => `${bullet} ${line}`).join('\n');
      if (onChange) onChange(serialized);
    },
    [bullet, onChange]
  );

  const syncRowSelection = useCallback(
    (idx, el) => {
      if (!el) return;
      const sel = getPlainSelectionOffsets(el);
      if (!sel) return;
      activeRowIdxRef.current = idx;
      savedSelRef.current = { rowIdx: idx, start: sel.start, end: sel.end };
      const runs = readDomRuns(el);
      const det = detectActiveStyleAtSelection(runs, sel.start, sel.end);
      updateActiveStyleSafe(det.isBold, det.isMoul);
    },
    [updateActiveStyleSafe]
  );

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const onSelChange = () => {
      for (let i = 0; i < rowRefs.current.length; i++) {
        const el = rowRefs.current[i];
        if (!el) continue;
        const sel = getPlainSelectionOffsets(el);
        if (sel) {
          activeRowIdxRef.current = i;
          savedSelRef.current = { rowIdx: i, start: sel.start, end: sel.end };
          const det = detectActiveStyleAtSelection(readDomRuns(el), sel.start, sel.end);
          updateActiveStyleSafe(det.isBold, det.isMoul);
          return;
        }
      }
    };
    document.addEventListener('selectionchange', onSelChange);
    return () => document.removeEventListener('selectionchange', onSelChange);
  }, [updateActiveStyleSafe]);

  const focusRowAt = useCallback((targetIdx, plainStart = null, plainEnd = null) => {
    requestAnimationFrame(() => {
      const el = rowRefs.current[targetIdx];
      if (!el) return;
      activeRowIdxRef.current = targetIdx;
      el.focus();
      const totalPlain = readDomRuns(el).reduce((sum, r) => sum + r.text.length, 0);
      const s = plainStart !== null ? Math.max(0, Math.min(totalPlain, plainStart)) : totalPlain;
      const e = plainEnd !== null ? Math.max(s, Math.min(totalPlain, plainEnd)) : s;
      setPlainSelectionOffsets(el, s, e);
      savedSelRef.current = { rowIdx: targetIdx, start: s, end: e };
    });
  }, []);

  const writeRowDomAndCommit = useCallback(
    (idx, nextRuns, selStart, selEnd = selStart) => {
      const el = rowRefs.current[idx];
      const syncRef = rowSyncRefs.current[idx];
      const nextMarkers = serializeRunsToMarkers(nextRuns).replace(/\n/g, ' ');
      if (el) {
        el.innerHTML = runsToEditorHtml(nextRuns, { isMultiline: false });
      }
      if (syncRef) {
        syncRef.current = nextMarkers;
      }
      const next = [...items];
      next[idx] = nextMarkers;
      commitItems(next);
      if (el) {
        el.focus();
        setPlainSelectionOffsets(el, selStart, selEnd);
        savedSelRef.current = { rowIdx: idx, start: selStart, end: selEnd };
        const det = detectActiveStyleAtSelection(nextRuns, selStart, selEnd);
        updateActiveStyleSafe(det.isBold, det.isMoul);
      }
    },
    [commitItems, items, updateActiveStyleSafe]
  );

  const handleFormatActiveRow = useCallback(
    (action) => {
      const idx = Math.max(
        0,
        Math.min(items.length - 1, savedSelRef.current?.rowIdx ?? activeRowIdxRef.current ?? 0)
      );
      const el = rowRefs.current[idx];
      if (!el) return;

      const liveSel = getPlainSelectionOffsets(el);
      const sel =
        liveSel ||
        (savedSelRef.current?.rowIdx === idx
          ? { start: savedSelRef.current.start, end: savedSelRef.current.end }
          : { start: 0, end: 0 });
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
        writeRowDomAndCommit(idx, res.runs, sel.start, sel.end);
      } else {
        el.focus();
        setPlainSelectionOffsets(el, sel.start, sel.end);
      }
    },
    [activeStyle.isBold, activeStyle.isMoul, items.length, updateActiveStyleSafe, writeRowDomAndCommit]
  );

  const handleInputRow = useCallback(
    (idx, nextMarkers) => {
      if (nextMarkers === items[idx]) return;
      const next = [...items];
      next[idx] = nextMarkers;
      commitItems(next);
    },
    [commitItems, items]
  );

  const handlePasteRow = useCallback(
    (e, idx, el) => {
      e.preventDefault();
      if (!el) return;
      const pastedRaw = normalizeEditorText(e.clipboardData?.getData('text/plain') || '');
      if (!pastedRaw) return;
      const sel = getPlainSelectionOffsets(el) || { start: 0, end: 0 };
      const curRuns = readDomRuns(el);

      if (!pastedRaw.includes('\n')) {
        const cleanSingle = stripBulletPrefixPreserveSpaces(pastedRaw);
        const { runs: nextRuns, nextOffset } = replacePlainRangeInRuns(curRuns, sel.start, sel.end, cleanSingle);
        writeRowDomAndCommit(idx, nextRuns, nextOffset, nextOffset);
        return;
      }

      const [beforeRuns, restRuns] = splitRunsAtPlainOffset(curRuns, sel.start);
      const [, afterRuns] = splitRunsAtPlainOffset(restRuns, sel.end - sel.start);
      const pastedLines = pastedRaw.split('\n').map(stripBulletPrefixPreserveSpaces);

      const newRowStrings = pastedLines.map((ln, pIdx) => {
        if (pIdx === 0) {
          return serializeRunsToMarkers([...beforeRuns, ...(ln ? [{ text: ln, type: 'normal' }] : [])]);
        }
        if (pIdx === pastedLines.length - 1) {
          return serializeRunsToMarkers([...(ln ? [{ text: ln, type: 'normal' }] : []), ...afterRuns]);
        }
        return ln;
      });

      const next = [...items];
      next.splice(idx, 1, ...newRowStrings);
      commitItems(next);
      const targetRow = idx + pastedLines.length - 1;
      const caretOffset = pastedLines[pastedLines.length - 1].length;
      focusRowAt(targetRow, caretOffset, caretOffset);
    },
    [commitItems, focusRowAt, items, writeRowDomAndCommit]
  );

  const handleKeyDownRow = useCallback(
    (e, idx, el) => {
      if (!el) return;
      activeRowIdxRef.current = idx;

      if ((e.ctrlKey || e.metaKey) && !e.altKey && String(e.key || '').toLowerCase() === 'b') {
        e.preventDefault();
        handleFormatActiveRow('bold');
        return;
      }

      const sel = getPlainSelectionOffsets(el) || { start: 0, end: 0 };
      const curRuns = readDomRuns(el);
      const curPlainLen = curRuns.reduce((sum, r) => sum + r.text.length, 0);

      if (e.key === 'Tab') {
        e.preventDefault();
        const { runs: nextRuns, nextOffset } = replacePlainRangeInRuns(curRuns, sel.start, sel.end, '    ');
        writeRowDomAndCommit(idx, nextRuns, nextOffset, nextOffset);
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        const [beforeRuns, restRuns] = splitRunsAtPlainOffset(curRuns, sel.start);
        const [, afterRuns] = splitRunsAtPlainOffset(restRuns, sel.end - sel.start);
        const beforeMarkers = serializeRunsToMarkers(beforeRuns);
        const afterMarkers = stripBulletPrefixPreserveSpaces(serializeRunsToMarkers(afterRuns));
        const next = [...items];
        next.splice(idx, 1, beforeMarkers, afterMarkers);
        commitItems(next);
        focusRowAt(idx + 1, 0, 0);
        return;
      }

      if (e.key === 'Backspace' && sel.start === 0 && sel.end === 0) {
        if (idx > 0) {
          e.preventDefault();
          const prevMarkers = items[idx - 1] ?? '';
          const joinPlainOffset = getPlainLengthFromMarkers(prevMarkers);
          const mergedRuns = [...parseMarkersToRuns(prevMarkers), ...curRuns];
          const mergedMarkers = serializeRunsToMarkers(mergedRuns);
          const next = [...items];
          next.splice(idx - 1, 2, mergedMarkers);
          commitItems(next);
          focusRowAt(idx - 1, joinPlainOffset, joinPlainOffset);
        } else if (idx === 0 && items.length > 1 && curPlainLen === 0) {
          e.preventDefault();
          const next = items.slice(1);
          commitItems(next);
          focusRowAt(0, 0, 0);
        }
        return;
      }

      if (e.key === 'ArrowUp' && idx > 0 && sel.start === 0 && sel.end === 0) {
        e.preventDefault();
        focusRowAt(idx - 1);
        return;
      }

      if (e.key === 'ArrowDown' && idx < items.length - 1 && sel.start === curPlainLen && sel.end === curPlainLen) {
        e.preventDefault();
        focusRowAt(idx + 1, 0, 0);
      }
    },
    [commitItems, focusRowAt, handleFormatActiveRow, items, writeRowDomAndCommit]
  );

  const minHeightVal = minHeight ?? Math.max(115, rows * 25 + 16);

  return (
    <div
      style={{
        width: '100%',
        flex: fillHeight ? 1 : undefined,
        minHeight: minHeightVal,
        maxHeight: fillHeight ? undefined : maxHeight,
        borderRadius: 8,
        border: isFocused ? '1.5px solid #d97706' : '1px solid #cbd5e1',
        background: '#ffffff',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden'
      }}
    >
      {/* Compact Formatting Bar ([B ដិត], [មូល], [✕ ធម្មតា]) */}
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
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleFormatActiveRow('bold')}
            title="គូសជ្រើសពាក្យ រួចចុចដើម្បីដាក់/ដកអក្សរដិត (Ctrl+B)"
            style={{
              ...bulletToolbarBtnStyle,
              background: activeStyle.isBold ? '#d97706' : '#fffbeb',
              borderColor: activeStyle.isBold ? '#b45309' : '#fcd34d',
              color: activeStyle.isBold ? '#ffffff' : '#92400e'
            }}
          >
            <strong style={{ fontWeight: 900, fontSize: 12 }}>B</strong>
            <span>ដិត</span>
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleFormatActiveRow('moul')}
            title="គូសជ្រើសពាក្យ រួចចុចដើម្បីដាក់/ដកអក្សរមូល"
            style={{
              ...bulletToolbarBtnStyle,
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
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleFormatActiveRow('clear')}
            title="លុបអក្សរដិត/មូលត្រង់កន្លែងជ្រើស"
            style={{
              ...bulletToolbarBtnStyle,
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
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            focusRowAt(items.length - 1);
          }
        }}
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '8px 10px',
          cursor: 'text',
          display: 'flex',
          flexDirection: 'column',
          gap: 4
        }}
      >
        {items.map((lineText, idx) => (
          <div
            key={idx}
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 6,
              width: '100%'
            }}
          >
            <span
              style={{
                width: bullet === '➢' ? 18 : bullet === '❖' ? 16 : 12,
                flexShrink: 0,
                fontSize: 13,
                lineHeight: '23px',
                color: '#0f172a',
                userSelect: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                height: 23
              }}
            >
              {bullet === '➢' ? <EditorArrowBullet /> : bullet}
            </span>
            <BulletEditableRow
              idx={idx}
              value={lineText}
              registerRef={registerRowRef}
              onFocusRow={(rIdx) => {
                activeRowIdxRef.current = rIdx;
                setIsFocused(true);
              }}
              onBlurRow={() => setIsFocused(false)}
              onInputRow={handleInputRow}
              onKeyDownRow={handleKeyDownRow}
              onPasteRow={handlePasteRow}
              onSelectionSync={syncRowSelection}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
