/**
 * Visual WYSIWYG Khmer Inline Formatting Engine (Zero visible ** or == markers in editor!)
 *
 * Internally stores clean portable markers (**bold** and ==moul==) in state/storage so A4 Preview,
 * Mobile Cards, Print, PDF, Word (.docx) and Excel (.xlsx) stay 100% compatible, while the user
 * edits real visual Bold and Khmer OS Muol Light directly inside contentEditable boxes like MS Word.
 */

const INLINE_MARKER_RE = /(\*\*[^*\n]+?\*\*|==[^=\n]+?==)/g;

export function normalizeEditorText(str = '') {
  return String(str ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\u00A0/g, ' ')
    .replace(/\u200B/g, '');
}

export function escapeHtml(str = '') {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Merge consecutive runs with identical style type and drop empty runs.
 */
export function mergeAdjacentRuns(runs = []) {
  const merged = [];
  for (const r of runs || []) {
    if (!r) continue;
    const text = normalizeEditorText(r.text);
    if (!text) continue;
    const type = r.type === 'bold' || r.type === 'moul' ? r.type : 'normal';
    const prev = merged[merged.length - 1];
    if (prev && prev.type === type) {
      prev.text += text;
    } else {
      merged.push({ text, type });
    }
  }
  return merged;
}

/**
 * Parse internal marker string (**bold** and ==moul==) into flat visual runs,
 * preserving every newline, leading space, trailing space, and multi-space verbatim.
 */
export function parseMarkersToRuns(markerText = '') {
  const raw = normalizeEditorText(markerText);
  if (!raw) return [];

  const runs = [];
  let lastIdx = 0;
  INLINE_MARKER_RE.lastIndex = 0;
  let match;

  while ((match = INLINE_MARKER_RE.exec(raw)) !== null) {
    if (match.index > lastIdx) {
      runs.push({ text: raw.slice(lastIdx, match.index), type: 'normal' });
    }
    const tok = match[0];
    if (tok.startsWith('**') && tok.endsWith('**')) {
      const inner = tok.slice(2, -2);
      if (inner) runs.push({ text: inner, type: 'bold' });
    } else if (tok.startsWith('==') && tok.endsWith('==')) {
      const inner = tok.slice(2, -2);
      if (inner) runs.push({ text: inner, type: 'moul' });
    }
    lastIdx = match.index + tok.length;
  }

  if (lastIdx < raw.length) {
    runs.push({ text: raw.slice(lastIdx), type: 'normal' });
  }

  return mergeAdjacentRuns(runs);
}

/**
 * Serialize visual runs back into clean internal markers (**bold** / ==moul==).
 * - Splits across newlines so markers never span multiple lines.
 * - Keeps leading/trailing spaces outside markers so paragraph indentation stays intact.
 */
export function serializeRunsToMarkers(runs = []) {
  const merged = mergeAdjacentRuns(runs);
  if (!merged.length) return '';

  return merged
    .map(r => {
      if (r.type === 'normal') return r.text;
      const marker = r.type === 'bold' ? '**' : '==';
      return r.text
        .split('\n')
        .map(seg => {
          const lead = (seg.match(/^[ \t]*/) || [''])[0];
          const trail = (seg.match(/[ \t]*$/) || [''])[0];
          const core = seg.slice(lead.length, seg.length - trail.length);
          if (!core) return seg;
          return `${lead}${marker}${core}${marker}${trail}`;
        })
        .join('\n');
    })
    .join('');
}

export function getPlainTextFromRuns(runs = []) {
  return (runs || []).map(r => normalizeEditorText(r.text)).join('');
}

export function getPlainLengthFromMarkers(markerText = '') {
  return getPlainTextFromRuns(parseMarkersToRuns(markerText)).length;
}

/**
 * Split runs into [beforeRuns, afterRuns] at an exact plain-text character offset.
 */
export function splitRunsAtPlainOffset(runs = [], rawOffset = 0) {
  const merged = mergeAdjacentRuns(runs);
  const totalLen = getPlainTextFromRuns(merged).length;
  const offset = Math.max(0, Math.min(totalLen, Number(rawOffset) || 0));

  const before = [];
  const after = [];
  let pos = 0;

  for (const r of merged) {
    const end = pos + r.text.length;
    if (end <= offset) {
      before.push({ ...r });
    } else if (pos >= offset) {
      after.push({ ...r });
    } else {
      const cut = offset - pos;
      const leftTxt = r.text.slice(0, cut);
      const rightTxt = r.text.slice(cut);
      if (leftTxt) before.push({ text: leftTxt, type: r.type });
      if (rightTxt) after.push({ text: rightTxt, type: r.type });
    }
    pos = end;
  }

  return [mergeAdjacentRuns(before), mergeAdjacentRuns(after)];
}

/**
 * Replace plain-text range [plainStart, plainEnd] with plain string `insertStr`.
 * Inherits surrounding style only when strictly inside a styled run and insertStr has no newline.
 */
export function replacePlainRangeInRuns(runs = [], plainStart = 0, plainEnd = 0, insertStr = '') {
  const merged = mergeAdjacentRuns(runs);
  const totalLen = getPlainTextFromRuns(merged).length;
  const start = Math.max(0, Math.min(totalLen, Number(plainStart) || 0));
  const end = Math.max(start, Math.min(totalLen, Number(plainEnd) || start));
  const cleanInsert = normalizeEditorText(insertStr);

  const [before, rest] = splitRunsAtPlainOffset(merged, start);
  const [, after] = splitRunsAtPlainOffset(rest, end - start);

  let insertType = 'normal';
  if (cleanInsert && !cleanInsert.includes('\n')) {
    const prevRun = before[before.length - 1];
    const nextRun = after[0];
    if (prevRun && nextRun && prevRun.type === nextRun.type && prevRun.type !== 'normal') {
      insertType = prevRun.type;
    }
  }

  const middle = cleanInsert ? [{ text: cleanInsert, type: insertType }] : [];
  return {
    runs: mergeAdjacentRuns([...before, ...middle, ...after]),
    nextOffset: start + cleanInsert.length
  };
}

/**
 * Toggle/apply 'bold' | 'moul' | 'clear' over plain character range [plainStart, plainEnd].
 * Supports partial un-bolding, bold <-> moul swap, multi-line ranges, and collapsed cursor actions.
 */
export function applyStyleToRuns(runs = [], plainStart = 0, plainEnd = 0, action = 'bold') {
  const merged = mergeAdjacentRuns(runs);
  const plainText = getPlainTextFromRuns(merged);
  const totalLen = plainText.length;
  const start = Math.max(0, Math.min(totalLen, Number(plainStart) || 0));
  const end = Math.max(start, Math.min(totalLen, Number(plainEnd) || start));

  // Collapsed cursor (no highlighted text)
  if (start === end) {
    if (action === 'clear') {
      const lineStart = plainText.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
      const nextNl = plainText.indexOf('\n', start);
      const lineEnd = nextNl === -1 ? totalLen : nextNl;
      if (lineStart === lineEnd) {
        return { runs: merged, changed: false, needsTypingAnchor: false };
      }
      const [before, rest] = splitRunsAtPlainOffset(merged, lineStart);
      const [mid, after] = splitRunsAtPlainOffset(rest, lineEnd - lineStart);
      const cleared = mid.map(r => ({ text: r.text, type: 'normal' }));
      return {
        runs: mergeAdjacentRuns([...before, ...cleared, ...after]),
        changed: true,
        needsTypingAnchor: false
      };
    }

    // If cursor sits strictly inside an existing styled run, toggle/swap that run cleanly
    let pos = 0;
    for (let i = 0; i < merged.length; i++) {
      const r = merged[i];
      const runEnd = pos + r.text.length;
      if (r.type !== 'normal' && start > pos && start < runEnd) {
        const nextType = r.type === action ? 'normal' : action;
        const nextRuns = merged.map((item, idx) => (idx === i ? { ...item, type: nextType } : item));
        return {
          runs: mergeAdjacentRuns(nextRuns),
          changed: true,
          needsTypingAnchor: false
        };
      }
      pos = runEnd;
    }

    return { runs: merged, changed: false, needsTypingAnchor: true };
  }

  // Range selection [start, end]
  const [before, rest] = splitRunsAtPlainOffset(merged, start);
  const [middle, after] = splitRunsAtPlainOffset(rest, end - start);

  if (!middle.length) {
    return { runs: merged, changed: false, needsTypingAnchor: false };
  }

  if (action === 'clear') {
    const cleared = middle.map(r => ({ text: r.text, type: 'normal' }));
    return {
      runs: mergeAdjacentRuns([...before, ...cleared, ...after]),
      changed: true,
      needsTypingAnchor: false
    };
  }

  const hasNonSpace = middle.some(r => /\S/.test(r.text));
  if (!hasNonSpace) {
    return { runs: merged, changed: false, needsTypingAnchor: false };
  }

  const allAlreadyTarget = middle.every(r => !/\S/.test(r.text) || r.type === action);
  const nextType = allAlreadyTarget ? 'normal' : action;
  const styledMid = middle.map(r => ({ text: r.text, type: nextType }));

  return {
    runs: mergeAdjacentRuns([...before, ...styledMid, ...after]),
    changed: true,
    needsTypingAnchor: false
  };
}

/**
 * Inspect whether current plain selection / caret is actively bold or moul (for toolbar highlights).
 */
export function detectActiveStyleAtSelection(runs = [], plainStart = 0, plainEnd = 0) {
  const merged = mergeAdjacentRuns(runs);
  const totalLen = getPlainTextFromRuns(merged).length;
  if (!totalLen) return { isBold: false, isMoul: false };

  const start = Math.max(0, Math.min(totalLen, Number(plainStart) || 0));
  const end = Math.max(start, Math.min(totalLen, Number(plainEnd) || start));

  if (start === end) {
    const probe = start > 0 ? start - 1 : 0;
    let pos = 0;
    for (const r of merged) {
      const rEnd = pos + r.text.length;
      if (probe >= pos && probe < rEnd) {
        return { isBold: r.type === 'bold', isMoul: r.type === 'moul' };
      }
      pos = rEnd;
    }
    return { isBold: false, isMoul: false };
  }

  const [, rest] = splitRunsAtPlainOffset(merged, start);
  const [middle] = splitRunsAtPlainOffset(rest, end - start);
  const hasNonSpace = middle.some(r => /\S/.test(r.text));
  if (!hasNonSpace) return { isBold: false, isMoul: false };

  return {
    isBold: middle.every(r => !/\S/.test(r.text) || r.type === 'bold'),
    isMoul: middle.every(r => !/\S/.test(r.text) || r.type === 'moul')
  };
}

/**
 * Render runs to clean visual HTML for contentEditable (zero ** or == visible).
 */
export function runsToEditorHtml(runs = [], { isMultiline = true } = {}) {
  const merged = mergeAdjacentRuns(runs);
  if (!merged.length) return '';

  const html = merged
    .map(r => {
      const safe = escapeHtml(r.text);
      if (r.type === 'bold') {
        return `<strong data-kfmt="bold">${safe}</strong>`;
      }
      if (r.type === 'moul') {
        return `<span data-kfmt="moul">${safe}</span>`;
      }
      return safe;
    })
    .join('');

  if (isMultiline && getPlainTextFromRuns(merged).endsWith('\n')) {
    return `${html}<br data-kfmt-sentinel="1">`;
  }
  return html;
}

export function markersToEditorHtml(markerText = '', opts = { isMultiline: true }) {
  return runsToEditorHtml(parseMarkersToRuns(markerText), opts);
}

// ---- DOM Traversal & Selection Mapping (Browser Runtime) ----

function resolveElementStyle(el, inheritedStyle) {
  if (!el || el.nodeType !== 1) return inheritedStyle;
  const kfmt = el.getAttribute?.('data-kfmt');
  if (kfmt === 'moul') return 'moul';
  if (kfmt === 'bold') return 'bold';
  const tag = String(el.tagName || '').toUpperCase();
  if (tag === 'STRONG' || tag === 'B') return 'bold';
  const fw = el.style?.fontWeight;
  if (fw === 'bold' || Number(fw) >= 600) return 'bold';
  const ff = String(el.style?.fontFamily || '').toLowerCase();
  if (ff.includes('muol') || ff.includes('moul')) return 'moul';
  return inheritedStyle;
}

function isBlockTag(tag) {
  return tag === 'DIV' || tag === 'P' || tag === 'LI';
}

/**
 * Walk a contentEditable root and extract clean visual runs [{ text, type }].
 */
export function readDomRuns(rootEl) {
  if (!rootEl) return [];
  const rawRuns = [];

  const push = (text, type) => {
    const clean = normalizeEditorText(text);
    if (clean) rawRuns.push({ text: clean, type });
  };

  const walk = (node, style, isRoot = false) => {
    const children = Array.from(node.childNodes || []);
    children.forEach((child, idx) => {
      if (child.nodeType === 3) {
        push(child.nodeValue || '', style);
        return;
      }
      if (child.nodeType !== 1) return;

      const tag = String(child.tagName || '').toUpperCase();
      if (tag === 'BR') {
        if (child.getAttribute?.('data-kfmt-sentinel') === '1') return;
        // Ignore Chrome's lone placeholder <br> inside an otherwise empty block or empty root
        const isOnlyChild = children.length === 1;
        if (isOnlyChild && (!isRoot || rawRuns.length === 0)) return;
        // Ignore a trailing <br> right at the end of a non-empty block div
        if (!isRoot && idx === children.length - 1 && isBlockTag(String(node.tagName || '').toUpperCase())) {
          return;
        }
        push('\n', 'normal');
        return;
      }

      if (isBlockTag(tag)) {
        if (idx > 0 || rawRuns.length > 0) {
          push('\n', 'normal');
        }
        const nextStyle = resolveElementStyle(child, style);
        walk(child, nextStyle, false);
        return;
      }

      const nextStyle = resolveElementStyle(child, style);
      walk(child, nextStyle, false);
    });
  };

  walk(rootEl, 'normal', true);
  return mergeAdjacentRuns(rawRuns);
}

/**
 * Compute plain-text character offset inside `rootEl` for a DOM (container, offset) point.
 */
function domPointToPlainOffset(rootEl, targetContainer, targetOffset) {
  let count = 0;
  let found = false;

  const walk = (node, isRoot = false) => {
    if (found) return;

    if (node === targetContainer && node.nodeType === 3) {
      const slice = (node.nodeValue || '').slice(0, targetOffset);
      count += normalizeEditorText(slice).length;
      found = true;
      return;
    }

    const children = Array.from(node.childNodes || []);
    if (node === targetContainer && targetOffset === 0) {
      found = true;
      return;
    }

    for (let idx = 0; idx < children.length; idx++) {
      if (node === targetContainer && idx === targetOffset) {
        found = true;
        return;
      }

      const child = children[idx];
      if (child.nodeType === 3) {
        if (child === targetContainer) {
          const slice = (child.nodeValue || '').slice(0, targetOffset);
          count += normalizeEditorText(slice).length;
          found = true;
          return;
        }
        count += normalizeEditorText(child.nodeValue || '').length;
      } else if (child.nodeType === 1) {
        const tag = String(child.tagName || '').toUpperCase();
        if (tag === 'BR') {
          if (child.getAttribute?.('data-kfmt-sentinel') !== '1') {
            const isOnlyChild = children.length === 1;
            const isTrailingInBlock =
              !isRoot && idx === children.length - 1 && isBlockTag(String(node.tagName || '').toUpperCase());
            if (!(isOnlyChild && (!isRoot || count === 0)) && !isTrailingInBlock) {
              count += 1;
            }
          }
        } else if (isBlockTag(tag)) {
          if (idx > 0 || count > 0) count += 1;
          walk(child, false);
          if (found) return;
        } else {
          walk(child, false);
          if (found) return;
        }
      }
    }

    if (node === targetContainer && targetOffset >= children.length) {
      found = true;
    }
  };

  walk(rootEl, true);
  return count;
}

/**
 * Get current selection as plain-text offsets { start, end } inside `rootEl`, or null if outside.
 */
export function getPlainSelectionOffsets(rootEl) {
  if (!rootEl || typeof window === 'undefined') return null;
  const sel = window.getSelection?.();
  if (!sel || sel.rangeCount === 0) return null;
  const range = sel.getRangeAt(0);
  if (!rootEl.contains(range.startContainer) || !rootEl.contains(range.endContainer)) {
    return null;
  }
  const a = domPointToPlainOffset(rootEl, range.startContainer, range.startOffset);
  const b = domPointToPlainOffset(rootEl, range.endContainer, range.endOffset);
  return { start: Math.min(a, b), end: Math.max(a, b) };
}

/**
 * Resolve a plain-text character offset into a DOM { container, offset } inside `rootEl`.
 */
function plainOffsetToDomPoint(rootEl, targetOffset) {
  let remaining = Math.max(0, Number(targetOffset) || 0);
  let lastTextNode = null;

  const find = (node) => {
    const children = Array.from(node.childNodes || []);
    for (let idx = 0; idx < children.length; idx++) {
      const child = children[idx];
      if (child.nodeType === 3) {
        lastTextNode = child;
        const raw = child.nodeValue || '';
        const cleanLen = normalizeEditorText(raw).length;
        if (remaining <= cleanLen) {
          // Walk raw string mapping clean offset to raw code-unit index
          let cleanIdx = 0;
          let rawIdx = 0;
          while (rawIdx < raw.length && cleanIdx < remaining) {
            if (raw[rawIdx] !== '\u200B') cleanIdx += 1;
            rawIdx += 1;
          }
          return { container: child, offset: rawIdx };
        }
        remaining -= cleanLen;
      } else if (child.nodeType === 1) {
        const tag = String(child.tagName || '').toUpperCase();
        if (tag === 'BR') {
          if (child.getAttribute?.('data-kfmt-sentinel') === '1') {
            if (remaining === 0) return { container: node, offset: idx };
            continue;
          }
          if (remaining === 0) return { container: node, offset: idx };
          remaining = Math.max(0, remaining - 1);
          if (remaining === 0) return { container: node, offset: idx + 1 };
        } else {
          const hit = find(child);
          if (hit) return hit;
        }
      }
    }
    return null;
  };

  const found = find(rootEl);
  if (found) return found;

  // Check if root ends with a sentinel <br>; place caret right BEFORE the sentinel
  const lastChild = rootEl.lastChild;
  if (lastChild && lastChild.nodeType === 1 && lastChild.getAttribute?.('data-kfmt-sentinel') === '1') {
    return { container: rootEl, offset: Math.max(0, rootEl.childNodes.length - 1) };
  }
  if (lastTextNode) {
    return { container: lastTextNode, offset: (lastTextNode.nodeValue || '').length };
  }
  return { container: rootEl, offset: rootEl.childNodes.length };
}

/**
 * Restore DOM selection / caret to exact plain-text offsets inside `rootEl`.
 */
export function setPlainSelectionOffsets(rootEl, startOffset, endOffset = startOffset) {
  if (!rootEl || typeof window === 'undefined' || typeof document === 'undefined') return;
  const sel = window.getSelection?.();
  if (!sel) return;
  try {
    const startPt = plainOffsetToDomPoint(rootEl, startOffset);
    const endPt = plainOffsetToDomPoint(rootEl, endOffset);
    const range = document.createRange();
    range.setStart(startPt.container, startPt.offset);
    range.setEnd(endPt.container, endPt.offset);
    sel.removeAllRanges();
    sel.addRange(range);
  } catch {
    // Ignore selection errors if element unmounted
  }
}

/**
 * Insert a zero-width styled caret anchor at a collapsed selection so the user can
 * click [B ដិត] or [មូល] first and start typing immediately in that style (MS Word behavior).
 */
export function insertTypingStyleAnchor(rootEl, styleType = 'bold') {
  if (!rootEl || typeof window === 'undefined' || typeof document === 'undefined') return;
  const sel = window.getSelection?.();
  if (!sel || sel.rangeCount === 0) return;
  const range = sel.getRangeAt(0);
  if (!rootEl.contains(range.startContainer)) return;

  try {
    // Check if caret is already inside a styled ancestor of same type -> step out to normal
    let cur = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
    let styledAncestor = null;
    while (cur && cur !== rootEl) {
      const kfmt = cur.getAttribute?.('data-kfmt');
      if (kfmt === 'bold' || kfmt === 'moul') {
        styledAncestor = cur;
        break;
      }
      cur = cur.parentElement;
    }

    if (styledAncestor && styledAncestor.getAttribute('data-kfmt') === styleType) {
      const zwsp = document.createTextNode('\u200B');
      styledAncestor.parentNode.insertBefore(zwsp, styledAncestor.nextSibling);
      const nextRange = document.createRange();
      nextRange.setStart(zwsp, 1);
      nextRange.collapse(true);
      sel.removeAllRanges();
      sel.addRange(nextRange);
      return;
    }

    const wrapper =
      styleType === 'bold' ? document.createElement('strong') : document.createElement('span');
    wrapper.setAttribute('data-kfmt', styleType);
    const zwsp = document.createTextNode('\u200B');
    wrapper.appendChild(zwsp);

    range.deleteContents();
    range.insertNode(wrapper);

    const nextRange = document.createRange();
    nextRange.setStart(zwsp, 1);
    nextRange.collapse(true);
    sel.removeAllRanges();
    sel.addRange(nextRange);
  } catch {
    // ignore
  }
}

