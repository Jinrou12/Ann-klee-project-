/**
 * Pure text-selection formatting helpers for inline Bold (**...**) and Moul (==...==) markers.
 * Keeps leading/trailing spaces outside the markers so indentation and Khmer spacing stay 100% intact.
 */

export function toggleInlineMarkerInText(fullText = '', selStart = 0, selEnd = 0, marker = '**') {
  const text = String(fullText ?? '');
  const len = marker.length;
  const otherMarker = marker === '**' ? '==' : '**';
  const start = Math.max(0, Math.min(text.length, Number(selStart) || 0));
  const end = Math.max(start, Math.min(text.length, Number(selEnd) || start));

  // Case 1: Collapsed cursor (no selection)
  if (start === end) {
    // If cursor sits right between empty markers (e.g. `**|`), remove them cleanly
    if (text.slice(start - len, start) === marker && text.slice(start, start + len) === marker) {
      return {
        nextText: text.slice(0, start - len) + text.slice(start + len),
        nextStart: start - len,
        nextEnd: start - len
      };
    }
    const inserted = `${marker}${marker}`;
    return {
      nextText: text.slice(0, start) + inserted + text.slice(end),
      nextStart: start + len,
      nextEnd: start + len
    };
  }

  const selected = text.slice(start, end);
  const before = text.slice(0, start);
  const after = text.slice(end);

  const leadSpaces = (selected.match(/^[ \t]*/) || [''])[0];
  const trailSpaces = (selected.match(/[ \t]*$/) || [''])[0];
  const core = selected.slice(leadSpaces.length, selected.length - trailSpaces.length);

  // Case 2: Multi-line selection -> operate line-by-line (BEFORE single-line marker checks!)
  if (core.includes('\n')) {
    const rawLines = selected.split('\n');
    const parsed = rawLines.map(ln => {
      const lSp = (ln.match(/^[ \t]*/) || [''])[0];
      const tSp = (ln.match(/[ \t]*$/) || [''])[0];
      const body = ln.slice(lSp.length, ln.length - tSp.length);
      return { ln, lSp, tSp, body };
    });
    const nonEmpty = parsed.filter(p => p.body.length > 0);
    const allWrappedSame =
      nonEmpty.length > 0 &&
      nonEmpty.every(p => p.body.startsWith(marker) && p.body.endsWith(marker) && p.body.length > len * 2);

    const nextLines = parsed
      .map(({ ln, lSp, tSp, body }) => {
        if (!body) return ln;
        if (allWrappedSame) {
          return lSp + body.slice(len, -len) + tSp;
        }
        if (body.startsWith(marker) && body.endsWith(marker) && body.length > len * 2) {
          return ln;
        }
        if (body.startsWith(otherMarker) && body.endsWith(otherMarker) && body.length > len * 2) {
          return `${lSp}${marker}${body.slice(len, -len)}${marker}${tSp}`;
        }
        return `${lSp}${marker}${body}${marker}${tSp}`;
      })
      .join('\n');

    return {
      nextText: before + nextLines + after,
      nextStart: start,
      nextEnd: start + nextLines.length
    };
  }

  // Case 3: Markers sit immediately OUTSIDE the single-line selection -> unwrap them
  if (before.endsWith(marker) && after.startsWith(marker)) {
    const nextText = before.slice(0, -len) + selected + after.slice(len);
    return {
      nextText,
      nextStart: start - len,
      nextEnd: end - len
    };
  }

  // Case 4: Selection includes the markers directly (ignoring leading/trailing spaces) -> unwrap them
  if (core.startsWith(marker) && core.endsWith(marker) && core.length > len * 2) {
    const unwrappedCore = core.slice(len, -len);
    const replacement = leadSpaces + unwrappedCore + trailSpaces;
    return {
      nextText: before + replacement + after,
      nextStart: start + leadSpaces.length,
      nextEnd: start + leadSpaces.length + unwrappedCore.length
    };
  }

  // Case 5: Switching from the OTHER marker (outside or inside) -> replace cleanly
  if (before.endsWith(otherMarker) && after.startsWith(otherMarker)) {
    const nextText = before.slice(0, -len) + marker + selected + marker + after.slice(len);
    return {
      nextText,
      nextStart: start,
      nextEnd: end
    };
  }
  if (core.startsWith(otherMarker) && core.endsWith(otherMarker) && core.length > len * 2) {
    const swappedCore = marker + core.slice(len, -len) + marker;
    const replacement = leadSpaces + swappedCore + trailSpaces;
    return {
      nextText: before + replacement + after,
      nextStart: start + leadSpaces.length + len,
      nextEnd: start + leadSpaces.length + swappedCore.length - len
    };
  }

  // Case 6: Standard single-line selection -> wrap non-whitespace core cleanly
  if (!core) {
    return { nextText: text, nextStart: start, nextEnd: end };
  }
  const wrapped = `${leadSpaces}${marker}${core}${marker}${trailSpaces}`;
  return {
    nextText: before + wrapped + after,
    nextStart: start + leadSpaces.length + len,
    nextEnd: start + leadSpaces.length + len + core.length
  };
}

/**
 * Strip **bold** and ==moul== markers from the selected range (or the current line if collapsed).
 */
export function clearInlineMarkersInText(fullText = '', selStart = 0, selEnd = 0) {
  const text = String(fullText ?? '');
  const start = Math.max(0, Math.min(text.length, Number(selStart) || 0));
  const end = Math.max(start, Math.min(text.length, Number(selEnd) || start));

  const strip = (s) =>
    s
      .replace(/\*\*([^*\n]+?)\*\*/g, '$1')
      .replace(/==([^=\n]+?)==/g, '$1');

  if (start === end) {
    const lineStart = text.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
    const nextNl = text.indexOf('\n', start);
    const lineEnd = nextNl === -1 ? text.length : nextNl;
    const cleanedLine = strip(text.slice(lineStart, lineEnd));
    const nextText = text.slice(0, lineStart) + cleanedLine + text.slice(lineEnd);
    const pos = Math.min(lineStart + cleanedLine.length, start);
    return { nextText, nextStart: pos, nextEnd: pos };
  }

  // Also include immediately surrounding markers if user selected only the inner word
  let rangeStart = start;
  let rangeEnd = end;
  const before2 = text.slice(Math.max(0, rangeStart - 2), rangeStart);
  const after2 = text.slice(rangeEnd, rangeEnd + 2);
  if ((before2 === '**' && after2 === '**') || (before2 === '==' && after2 === '==')) {
    rangeStart -= 2;
    rangeEnd += 2;
  }

  const cleaned = strip(text.slice(rangeStart, rangeEnd));
  const nextText = text.slice(0, rangeStart) + cleaned + text.slice(rangeEnd);
  return {
    nextText,
    nextStart: rangeStart,
    nextEnd: rangeStart + cleaned.length
  };
}
