import React from 'react';
import { parseInlineFormattedRuns, KHMER_MOUL_FONT } from '../utils/khmerJustifyEngine';

/**
 * KhmerInlineFormatted:
 * Lightweight inline renderer for Mobile Card Views & compact previews.
 * Renders user **bold** and ==moul== markers cleanly while preserving exact user spaces.
 */
export default function KhmerInlineFormatted({
  text = '',
  highlightMonasticTitles = false,
  boldPhrases = null,
  moulFontFamily = KHMER_MOUL_FONT,
  style = null,
  as = 'span'
}) {
  const raw = String(text ?? '');
  const Tag = as === 'p' ? 'p' : as === 'div' ? 'div' : 'span';

  // Preserve leading spaces explicitly since parseInlineFormattedRuns keeps them intact
  const lines = raw.split(/\r?\n/);

  return (
    <Tag style={{ whiteSpace: 'pre-wrap', ...style }}>
      {lines.map((ln, lIdx) => {
        const runs = parseInlineFormattedRuns(ln, {
          boldPhrases: boldPhrases || [],
          highlightMonasticTitles
        });
        return (
          <React.Fragment key={lIdx}>
            {lIdx > 0 && '\n'}
            {runs.length === 0
              ? ln
              : runs.map((r, rIdx) => {
                  if (r.type === 'moul') {
                    return (
                      <span key={rIdx} style={{ fontFamily: moulFontFamily, fontWeight: 400 }}>
                        {r.text}
                      </span>
                    );
                  }
                  if (r.type === 'bold') {
                    return (
                      <strong key={rIdx} style={{ fontWeight: 700, fontSynthesis: 'weight' }}>
                        {r.text}
                      </strong>
                    );
                  }
                  return <React.Fragment key={rIdx}>{r.text}</React.Fragment>;
                })}
          </React.Fragment>
        );
      })}
    </Tag>
  );
}

