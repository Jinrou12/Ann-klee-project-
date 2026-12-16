import React from 'react';
import { KHMER_SIEMREAP_FONT, KHMER_MOUL_FONT } from '../utils/khmerJustifyEngine';

/**
 * Render an atomic Khmer token's pieces (normal / bold / moul).
 * Every piece stays unbroken on one line so html2canvas renders intact Khmer subscripts (ជើងអក្សរ).
 */
function renderTokenPieces(pieces, moulFontFamily) {
  if (pieces.length === 1) {
    const p = pieces[0];
    if (p.type === 'moul') {
      return <span style={{ fontFamily: moulFontFamily, fontWeight: 400 }}>{p.text}</span>;
    }
    if (p.type === 'bold') {
      return <strong style={{ fontWeight: 700, fontSynthesis: 'weight' }}>{p.text}</strong>;
    }
    return p.text;
  }

  return pieces.map((p, idx) => {
    if (p.type === 'moul') {
      return (
        <span key={idx} style={{ fontFamily: moulFontFamily, fontWeight: 400 }}>
          {p.text}
        </span>
      );
    }
    if (p.type === 'bold') {
      return (
        <strong key={idx} style={{ fontWeight: 700, fontSynthesis: 'weight' }}>
          {p.text}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{p.text}</React.Fragment>;
  });
}

/**
 * KhmerJustifiedLine:
 * Renders a single pre-laid-out justified (or natural last-line) Khmer line block.
 * Shared by BOTH <KhmerJustifiedText /> and multi-page A4 line-by-line paragraph flow
 * so single-block and cross-page split paragraphs are 100% pixel-identical.
 */
function KhmerJustifiedLine({
  line,
  spaceW = 5,
  leftIndent = 0,
  containerPaddingLeft = 0,
  marginBottom = 0,
  fontSize = null,
  lineHeight = null,
  fontFamily = null,
  moulFontFamily = KHMER_MOUL_FONT
}) {
  if (!line || !Array.isArray(line.tokens)) return null;

  const totalPadLeft = (containerPaddingLeft || 0) + (leftIndent || 0);
  const typographyStyle = {
    fontFamily: fontFamily || undefined,
    fontSize: fontSize || undefined,
    lineHeight: lineHeight || undefined,
    wordSpacing: fontFamily ? 'normal' : undefined,
    letterSpacing: fontFamily ? 0 : undefined,
    marginBottom: marginBottom || undefined
  };

  // Micro horizontal fit (only triggers on iOS CoreText when a PC-matching line is 0.1%–4.5% wider than lineMaxW):
  // keeps exact 1:1 PC line breaks on iPhone with zero right-edge overflow and zero broken Khmer subscripts.
  const hasMicroFit = typeof line.fitScale === 'number' && line.fitScale > 0.9 && line.fitScale < 0.999;
  if (hasMicroFit) {
    return (
      <div
        style={{
          ...typographyStyle,
          display: 'block',
          width: '100%',
          paddingLeft: totalPadLeft || undefined,
          boxSizing: 'border-box',
          overflow: 'visible',
          whiteSpace: 'nowrap',
          fontFamily: fontFamily || KHMER_SIEMREAP_FONT
        }}
      >
        <span
          style={{
            display: 'inline-block',
            whiteSpace: 'nowrap',
            transform: `scaleX(${line.fitScale})`,
            transformOrigin: 'left center'
          }}
        >
          {line.tokens.map((tok, tIdx) => {
            const gapSpaces = tIdx > 0 ? (tok.spaceCount ?? (tok.spaceBefore ? 1 : 0)) : 0;
            return (
              <React.Fragment key={tIdx}>
                {gapSpaces === 1 ? (
                  ' '
                ) : gapSpaces > 1 ? (
                  <span
                    aria-hidden="true"
                    style={{
                      display: 'inline-block',
                      width: gapSpaces * spaceW
                    }}
                  />
                ) : null}
                {renderTokenPieces(tok.pieces, moulFontFamily)}
              </React.Fragment>
            );
          })}
        </span>
      </div>
    );
  }

  // Non-last lines with >= 2 tokens: weighted flex spacers snap both left & right edges cleanly
  if (line.shouldJustify) {
    return (
      <div
        style={{
          ...typographyStyle,
          display: 'flex',
          alignItems: 'baseline',
          width: '100%',
          paddingLeft: totalPadLeft || undefined,
          boxSizing: 'border-box',
          whiteSpace: 'nowrap'
        }}
      >
        {line.tokens.map((tok, tIdx) => {
          const prevLocked = tIdx > 0 && Boolean(line.tokens[tIdx - 1]?.noStretchAfter);
          const gapSpaces = tIdx > 0 ? (tok.spaceCount ?? (tok.spaceBefore ? 1 : 0)) : 0;
          const baseGapPx = gapSpaces * spaceW;
          return (
            <React.Fragment key={tIdx}>
              {tIdx > 0 && (
                <span
                  aria-hidden="true"
                  style={{
                    display: 'inline-block',
                    flexGrow: prevLocked ? 0 : (gapSpaces > 0 ? line.spaceWeight : 1),
                    flexShrink: 0,
                    flexBasis: baseGapPx,
                    minWidth: baseGapPx
                  }}
                />
              )}
              <span style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>
                {renderTokenPieces(tok.pieces, moulFontFamily)}
              </span>
            </React.Fragment>
          );
        })}
      </div>
    );
  }

  // Last line (or single-token line): natural left-aligned text preserving exact user spaces
  const isSingleWideToken = line.tokens.length === 1;
  return (
    <div
      style={{
        ...typographyStyle,
        display: 'block',
        width: '100%',
        paddingLeft: totalPadLeft || undefined,
        boxSizing: 'border-box',
        textAlign: 'left',
        wordBreak: isSingleWideToken ? 'break-word' : 'normal',
        fontFamily: fontFamily || KHMER_SIEMREAP_FONT
      }}
    >
      {line.tokens.map((tok, tIdx) => {
        const gapSpaces = tIdx > 0 ? (tok.spaceCount ?? (tok.spaceBefore ? 1 : 0)) : 0;
        return (
          <React.Fragment key={tIdx}>
            {gapSpaces === 1 ? (
              ' '
            ) : gapSpaces > 1 ? (
              <span
                aria-hidden="true"
                style={{
                  display: 'inline-block',
                  width: gapSpaces * spaceW
                }}
              />
            ) : null}
            {renderTokenPieces(tok.pieces, moulFontFamily)}
          </React.Fragment>
        );
      })}
    </div>
  );
}

export default React.memo(KhmerJustifiedLine);

