import React, { useMemo, useState, useEffect, useLayoutEffect, useRef } from 'react';
import {
  KHMER_SIEMREAP_FONT,
  KHMER_MOUL_FONT,
  parseInlineFormattedRuns,
  layoutJustifiedLines,
  measureSpaceWidth,
  subscribeKhmerFontReady,
  getKhmerFontVersion,
  normalizeKhmerSpaces,
  preserveKhmerSpaces
} from '../utils/khmerJustifyEngine';
import KhmerJustifiedLine from './KhmerJustifiedLine';

/**
 * KhmerJustifiedText:
 * Renders razor-straight left & right edges (Microsoft Word-grade Khmer justification)
 * on BOTH Screen Preview (PC & Mobile /mp) AND html2canvas PDF export — with ZERO giant rivers
 * and ZERO detached Khmer subscripts (ជើងអក្សរ).
 *
 * Props:
 * - text: plain Khmer string (used when `runs` is not provided)
 * - boldPhrases: optional array of phrases to bold (plus automatic Muol Light for monastic titles when `highlightMonasticTitles` is true)
 * - highlightMonasticTitles: boolean (default false)
 * - runs: optional pre-built array of `{ text, type: 'normal'|'bold'|'moul', noBreak? }`
 * - maxWidthPx: exact content width in px (preferred for A4 sheets & measurement probe); if omitted, auto-measures container via ResizeObserver
 * - firstLineIndent: px indent for line 0 (replaces CSS textIndent)
 * - fontSize: px number (default 15.2)
 * - lineHeight: number (default 1.78)
 * - fontFamily: body font family
 * - moulFontFamily: monastic title font family
 * - style: extra outer container styles (margins, padding, color, etc.)
 */
function KhmerJustifiedText({
  text = '',
  boldPhrases = null,
  highlightMonasticTitles = false,
  firstParagraphPrefixBold = '',
  indentFirstParagraphOnly = false,
  runs = null,
  maxWidthPx = null,
  firstLineIndent = 0,
  fontSize = 15.2,
  lineHeight = 1.78,
  fontFamily = KHMER_SIEMREAP_FONT,
  moulFontFamily = KHMER_MOUL_FONT,
  style = null,
  className = ''
}) {
  const containerRef = useRef(null);
  const [measuredWidth, setMeasuredWidth] = useState(() =>
    typeof maxWidthPx === 'number' && maxWidthPx > 0 ? maxWidthPx : 0
  );
  const [fontVersion, setFontVersion] = useState(() => getKhmerFontVersion());

  useEffect(() => subscribeKhmerFontReady(setFontVersion), []);

  // Auto-measure container width only when fixed maxWidthPx is not provided (e.g. fluid mobile cards)
  useLayoutEffect(() => {
    if (typeof maxWidthPx === 'number' && maxWidthPx > 0) {
      return undefined;
    }
    const el = containerRef.current;
    if (!el) return undefined;

    const updateW = () => {
      const w = el.clientWidth;
      if (w > 40) {
        setMeasuredWidth(prev => (Math.abs(prev - w) > 1 ? w : prev));
      }
    };
    updateW();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateW);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateW);
    return () => window.removeEventListener('resize', updateW);
  }, [maxWidthPx]);

  const effectiveWidth =
    typeof maxWidthPx === 'number' && maxWidthPx > 0 ? maxWidthPx : measuredWidth;

  // Support explicit Enter (\n) line breaks, leading spaces/tabs (manual indent), and multiple inline spaces:
  // each non-empty line becomes its own justified paragraph preserving exact leading & internal spacing.
  const paragraphEntries = useMemo(() => {
    if (Array.isArray(runs) && runs.length > 0) {
      return [{ isBlank: false, leadingSpaceCount: 0, runs }];
    }
    const rawText = String(text ?? '').replace(/\u200B/g, '');
    if (!rawText.trim()) return [];
    const prefixClean = normalizeKhmerSpaces(firstParagraphPrefixBold);
    const rawLines = rawText.split(/\r?\n/);
    while (rawLines.length > 0 && !rawLines[0].trim()) rawLines.shift();
    while (rawLines.length > 0 && !rawLines[rawLines.length - 1].trim()) rawLines.pop();
    let appliedPrefix = false;
    return rawLines.map(rawLine => {
      const expandedLine = preserveKhmerSpaces(rawLine);
      if (!expandedLine.trim()) {
        return { isBlank: true, leadingSpaceCount: 0, runs: [] };
      }
      const leadMatch = expandedLine.match(/^ +/);
      const leadingSpaceCount = leadMatch ? leadMatch[0].length : 0;
      let cleanLine = expandedLine.slice(leadingSpaceCount);
      let prependPrefixRuns = [];
      if (prefixClean && !appliedPrefix) {
        appliedPrefix = true;
        if (cleanLine.startsWith(prefixClean)) {
          cleanLine = cleanLine.slice(prefixClean.length).replace(/^ /, '');
        }
        prependPrefixRuns = [
          { text: prefixClean, type: 'bold', noBreak: true, noStretchAfter: true },
          ...(cleanLine ? [{ text: ' ', type: 'normal', noBreak: false }] : [])
        ];
      }
      const lineRuns = !cleanLine
        ? []
        : parseInlineFormattedRuns(cleanLine, {
            boldPhrases: boldPhrases || [],
            highlightMonasticTitles
          });
      return { isBlank: false, leadingSpaceCount, runs: [...prependPrefixRuns, ...lineRuns] };
    });
  }, [runs, text, boldPhrases, highlightMonasticTitles, firstParagraphPrefixBold]);

  const layoutBlocks = useMemo(() => {
    if (!paragraphEntries.length || !effectiveWidth || effectiveWidth < 60 || fontVersion < 0) {
      return [];
    }
    const baseSpaceW = measureSpaceWidth(fontSize, fontFamily, moulFontFamily);
    let seenNonBlank = false;
    return paragraphEntries.map(entry => {
      if (entry.isBlank) {
        return { isBlank: true, lines: [], spaceW: baseSpaceW, blockIndent: 0 };
      }
      const baseIndent = indentFirstParagraphOnly && seenNonBlank ? 0 : firstLineIndent;
      const explicitIndentPx = entry.leadingSpaceCount > 0 ? Math.min(effectiveWidth * 0.7, entry.leadingSpaceCount * baseSpaceW) : 0;
      const blockIndent = baseIndent + explicitIndentPx;
      seenNonBlank = true;
      const res = layoutJustifiedLines({
        runs: entry.runs,
        maxWidthPx: effectiveWidth,
        firstLineIndent: blockIndent,
        fontSize,
        fontFamily,
        moulFontFamily
      });
      return { isBlank: false, lines: res.lines, spaceW: res.spaceW, blockIndent };
    });
  }, [
    paragraphEntries,
    effectiveWidth,
    firstLineIndent,
    indentFirstParagraphOnly,
    fontSize,
    fontFamily,
    moulFontFamily,
    fontVersion
  ]);

  const outerStyle = {
    width: '100%',
    boxSizing: 'border-box',
    fontFamily,
    fontSize,
    lineHeight,
    wordSpacing: 'normal',
    letterSpacing: 0,
    ...style
  };

  const blankLineHeightPx = Math.round(fontSize * lineHeight);

  // Fallback before fluid ResizeObserver completes on frame 0
  if (!layoutBlocks.length) {
    return (
      <div
        ref={containerRef}
        className={className || undefined}
        style={{
          ...outerStyle,
          textAlign: 'left'
        }}
      >
        {paragraphEntries.map((entry, pIdx) =>
          entry.isBlank ? (
            <div key={pIdx} aria-hidden="true" style={{ height: blankLineHeightPx }} />
          ) : (
            <div
              key={pIdx}
              style={{
                textIndent: firstLineIndent || undefined,
                whiteSpace: 'pre-wrap'
              }}
            >
              {entry.leadingSpaceCount > 0 ? ' '.repeat(entry.leadingSpaceCount) : ''}
              {entry.runs.map((r, i) => {
                if (r.type === 'moul') {
                  return (
                    <span key={i} style={{ fontFamily: moulFontFamily, fontWeight: 400, whiteSpace: 'nowrap' }}>
                      {r.text}
                    </span>
                  );
                }
                if (r.type === 'bold') {
                  return (
                    <strong key={i} style={{ fontWeight: 700, fontSynthesis: 'weight' }}>
                      {r.text}
                    </strong>
                  );
                }
                return <React.Fragment key={i}>{r.text}</React.Fragment>;
              })}
            </div>
          )
        )}
      </div>
    );
  }

  return (
    <div ref={containerRef} className={className || undefined} style={outerStyle}>
      {layoutBlocks.map((block, pIdx) => {
        if (block.isBlank) {
          return <div key={`blank-${pIdx}`} aria-hidden="true" style={{ height: blankLineHeightPx }} />;
        }

        return (
          <React.Fragment key={`para-${pIdx}`}>
            {block.lines.map((line, lineIdx) => {
              const leftIndent = line.isFirst && block.blockIndent > 0 ? block.blockIndent : 0;
              return (
                <KhmerJustifiedLine
                  key={`${pIdx}-${lineIdx}`}
                  line={line}
                  spaceW={block.spaceW}
                  leftIndent={leftIndent}
                  fontFamily={fontFamily}
                  moulFontFamily={moulFontFamily}
                />
              );
            })}
          </React.Fragment>
        );
      })}
    </div>
  );
}

export default React.memo(KhmerJustifiedText);

