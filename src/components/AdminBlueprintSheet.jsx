import React from 'react';
import KhmerRoyalDivider from './KhmerRoyalDivider';
import ReportEditableZone from './ReportEditableZone';
import KhmerInlineFormatted from './KhmerInlineFormatted';
import KhmerJustifiedText from './KhmerJustifiedText';
import { parseInlineFormattedRuns } from '../utils/khmerJustifyEngine';
import {
  DOC_FONTS,
  DOC_TYPOGRAPHY,
  getSingleLineAutoFitStyle,
  getDottedBlankStyle
} from '../utils/documentTypographyStandard';
import { DEFAULT_PROTECTED_KHMER_WORDS } from '../utils/adminDocBlueprint';

const SIEMREAP_FONT = DOC_FONTS.SIEMREAP;
const MOUL_FONT = DOC_FONTS.MOUL;
const T = DOC_TYPOGRAPHY;

/**
 * Split inline-formatted runs so protected compound words (e.g. `នាងខ្ញុំ`, `ខ្ញុំបាទ/នាងខ្ញុំ`)
 * receive `noBreak: true` without touching the legacy `khmerJustifyEngine.js` compound dictionary.
 */
function buildProtectedJustifiedRuns(rawText, protectWords = DEFAULT_PROTECTED_KHMER_WORDS) {
  const baseRuns = parseInlineFormattedRuns(String(rawText ?? ''), {});
  if (!Array.isArray(protectWords) || protectWords.length === 0) return baseRuns;
  const escaped = protectWords
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (escaped.length === 0) return baseRuns;
  const re = new RegExp(`(${escaped.join('|')})`, 'g');
  const out = [];
  baseRuns.forEach((run) => {
    if (run.noBreak || !run.text || !re.test(run.text)) {
      re.lastIndex = 0;
      out.push(run);
      return;
    }
    re.lastIndex = 0;
    const parts = run.text.split(re);
    parts.forEach((part) => {
      if (!part) return;
      const isProtected = protectWords.includes(part);
      out.push(isProtected ? { ...run, text: part, noBreak: true } : { ...run, text: part });
    });
  });
  return out;
}

function renderBlueprintRuns(runs = []) {
  return runs.map((r, idx) => {
    if (!r || !r.text) return null;
    if (r.kind === 'moul') {
      return (
        <strong key={idx} style={{ fontFamily: MOUL_FONT, fontWeight: 400 }}>
          {r.text}
        </strong>
      );
    }
    if (r.kind === 'mottoMoul') {
      return (
        <span key={idx} style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.motto.screenPx }}>
          {r.text}
        </span>
      );
    }
    if (r.kind === 'bold') {
      return <strong key={idx}>{r.text}</strong>;
    }
    if (r.kind === 'dotted') {
      return (
        <span key={idx} style={getDottedBlankStyle('body')}>
          {r.text}
        </span>
      );
    }
    if (r.kind === 'dottedMeta') {
      return (
        <span key={idx} style={getDottedBlankStyle('meta')}>
          {r.text}
        </span>
      );
    }
    return <React.Fragment key={idx}>{r.text}</React.Fragment>;
  });
}

function getTitleRoleFontSize(role) {
  if (role === 'titleMain') return T.titleMain.screenPx;
  if (role === 'titleSchool') return T.titleSchool.screenPx;
  return T.titleSub.screenPx;
}

function renderSigLine(line, idx, { isDual = false } = {}) {
  if (!line) return null;
  if (line.kind === 'runs' && Array.isArray(line.runs)) {
    return (
      <div key={idx} style={{ marginTop: line.marginTop || 0, whiteSpace: 'nowrap' }}>
        {renderBlueprintRuns(line.runs)}
      </div>
    );
  }
  if (line.kind === 'dottedMeta') {
    return (
      <div
        key={idx}
        style={{
          ...getDottedBlankStyle('meta'),
          marginTop: line.marginTop || 0,
          whiteSpace: 'nowrap'
        }}
      >
        {line.text}
      </div>
    );
  }
  if (line.kind === 'mottoMoul') {
    return (
      <div
        key={idx}
        style={{
          fontFamily: MOUL_FONT,
          fontWeight: 400,
          fontSize: T.motto.screenPx,
          marginTop: line.marginTop || 0,
          whiteSpace: 'nowrap'
        }}
      >
        {line.text}
      </div>
    );
  }
  if (line.kind === 'sigTitle') {
    return (
      <div
        key={idx}
        style={{
          fontFamily: MOUL_FONT,
          fontWeight: 400,
          fontSize: T.signatureTitle.screenPx,
          marginTop: line.marginTop || 0,
          whiteSpace: 'nowrap'
        }}
      >
        {line.text}
      </div>
    );
  }
  if (line.kind === 'dateMeta') {
    return (
      <div
        key={idx}
        style={{
          ...getDottedBlankStyle('meta'),
          ...getSingleLineAutoFitStyle(line.text, {
            baseFontSize: T.dottedBlank.metaPx,
            maxChars: isDual ? 48 : 50,
            minFontSize: 12.2
          }),
          marginTop: line.marginTop || 0
        }}
      >
        {line.text}
      </div>
    );
  }
  if (line.kind === 'dateFilled') {
    return (
      <div
        key={idx}
        style={{
          fontFamily: SIEMREAP_FONT,
          fontWeight: 400,
          ...getSingleLineAutoFitStyle(line.text, {
            baseFontSize: T.signatureDate.screenPx,
            maxChars: isDual ? 48 : 50,
            minFontSize: 12.2
          }),
          marginTop: line.marginTop || 0
        }}
      >
        {line.text}
      </div>
    );
  }
  return (
    <div key={idx} style={{ marginTop: line.marginTop || 0 }}>
      {line.text}
    </div>
  );
}

function renderBlueprintBlock(block, key, defaultLineHeight, { highlightExternalAttachments = false } = {}) {
  if (!block) return null;

  if (block.type === 'titleBlock') {
    return (
      <div
        key={key}
        style={{
          textAlign: 'center',
          marginTop: block.marginTop || 0,
          marginBottom: block.marginBottom ?? 12,
          lineHeight: block.lineHeight || T.titleMain.lineHeight
        }}
      >
        {(block.lines || []).map((ln, idx) => (
          <div
            key={idx}
            style={{
              fontFamily: MOUL_FONT,
              fontWeight: 400,
              fontSize: getTitleRoleFontSize(ln.role),
              marginTop: ln.marginTop || 0
            }}
          >
            {Array.isArray(ln.runs) ? renderBlueprintRuns(ln.runs) : ln.text}
          </div>
        ))}
      </div>
    );
  }

  if (block.type === 'sectionHeading') {
    return (
      <div
        key={key}
        style={{
          fontFamily: MOUL_FONT,
          fontWeight: 400,
          fontSize: T.sectionHeading.screenPx,
          marginTop: block.marginTop || 0,
          marginBottom: block.marginBottom ?? 3
        }}
      >
        {block.text}
      </div>
    );
  }

  if (block.type === 'justified') {
    const protectedRuns = block.protectWords
      ? buildProtectedJustifiedRuns(block.text, block.protectWords)
      : null;
    return (
      <div
        key={key}
        style={{
          marginTop: block.marginTop || 0,
          marginBottom: block.marginBottom ?? 10
        }}
      >
        <KhmerJustifiedText
          text={protectedRuns ? '' : block.text}
          runs={protectedRuns}
          maxWidthPx={block.maxWidthPx || 703}
          firstLineIndent={block.firstLineIndent ?? 0}
          fontSize={T.body.screenPx}
          lineHeight={block.lineHeight || defaultLineHeight}
        />
      </div>
    );
  }

  if (block.type === 'plainLines') {
    return (
      <div
        key={key}
        style={{
          paddingLeft: block.paddingLeft || 0,
          marginTop: block.marginTop || 0,
          marginBottom: block.marginBottom ?? 8,
          fontWeight: block.bold ? 700 : 400,
          fontSize: T.body.screenPx,
          lineHeight: block.lineHeight || defaultLineHeight
        }}
      >
        {(block.lines || []).map((ln, idx) => (
          <div key={idx}>
            {Array.isArray(ln.runs) ? renderBlueprintRuns(ln.runs) : ln.text}
          </div>
        ))}
      </div>
    );
  }

  if (block.type === 'bulletList') {
    const hasExternalItems = Boolean(
      highlightExternalAttachments && (block.items || []).some((it) => it?.isExternalPaper)
    );
    return (
      <div key={key} style={{ marginTop: block.marginTop || 0, marginBottom: block.marginBottom ?? 4 }}>
        {block.heading && (
          <div style={{ marginBottom: 4, fontWeight: 700, fontSize: T.body.screenPx }}>
            <span>{block.heading}</span>
            {hasExternalItems && (
              <span className="public-external-paper-note">
                (ពណ៌ក្រហម = ត្រូវយកក្រដាសមកជូនសាលាផ្ទាល់)
              </span>
            )}
          </div>
        )}
        <div
          style={{
            paddingLeft: block.paddingLeft ?? 28,
            lineHeight: block.lineHeight || 1.76,
            fontSize: T.body.screenPx
          }}
        >
          {(block.items || []).map((it, idx) => {
            const isExtAlert = Boolean(highlightExternalAttachments && it?.isExternalPaper);
            const content = Array.isArray(it.runs) ? renderBlueprintRuns(it.runs) : it.text;
            return (
              <div key={idx}>
                {isExtAlert ? (
                  <span className="public-external-paper-alert public-external-paper-alert--inline">
                    {content}
                  </span>
                ) : (
                  content
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (block.type === 'infoGrid') {
    const rowStyle = {
      display: 'flex',
      gap: 8,
      fontFamily: SIEMREAP_FONT,
      fontSize: T.body.screenPx,
      lineHeight: block.lineHeight || 1.78,
      marginBottom: 4
    };
    const lblStyle = {
      width: block.labelWidthPx || 178,
      flexShrink: 0,
      fontWeight: block.boldLabels ? 700 : 400
    };
    return (
      <div
        key={key}
        style={{
          padding: block.paddingX ? `0 ${block.paddingX}px` : undefined,
          marginBottom: block.marginBottom ?? 0
        }}
      >
        {(block.rows || []).map((row, idx) => (
          <div key={idx} style={rowStyle}>
            <span style={lblStyle}>{row.label}</span>
            {Array.isArray(row.subLines) && row.subLines.length > 0 ? (
              <div>
                <div>
                  ៖ {Array.isArray(row.valueRuns) ? renderBlueprintRuns(row.valueRuns) : row.valueText}
                </div>
                {row.subLines.map((sl, sIdx) => (
                  <div key={sIdx} style={{ paddingLeft: 14 }}>
                    {sl}
                  </div>
                ))}
              </div>
            ) : (
              <span>
                ៖ {Array.isArray(row.valueRuns) ? renderBlueprintRuns(row.valueRuns) : row.valueText}
              </span>
            )}
          </div>
        ))}
      </div>
    );
  }

  if (block.type === 'hangingField') {
    return (
      <div
        key={key}
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: 10,
          marginBottom: block.marginBottom ?? 10,
          fontSize: T.body.screenPx,
          lineHeight: block.lineHeight || defaultLineHeight
        }}
      >
        <span
          style={{
            fontFamily: block.labelMoul ? MOUL_FONT : SIEMREAP_FONT,
            fontWeight: block.labelMoul ? 400 : 700,
            width: block.labelWidthPx || 88,
            flexShrink: 0,
            fontSize: block.labelMoul ? T.sectionHeading.screenPx : T.body.screenPx
          }}
        >
          {block.label}
        </span>
        <span style={{ flex: 1 }}>
          ៖{' '}
          {Array.isArray(block.valueRuns) ? (
            renderBlueprintRuns(block.valueRuns)
          ) : block.inlineFormattedText !== undefined ? (
            <KhmerInlineFormatted text={block.inlineFormattedText} />
          ) : (
            block.valueText
          )}
        </span>
      </div>
    );
  }

  if (block.type === 'signatures') {
    if (block.layout === 'right_only') {
      return (
        <div
          key={key}
          className="signature-block avoid-break"
          style={{ display: 'flex', justifyContent: 'flex-end', marginTop: block.marginTop ?? 16 }}
        >
          <div style={{ width: `${block.rightWidthPct || 54}%`, textAlign: 'center', lineHeight: T.signatureDate.lineHeight }}>
            {(block.rightLines || []).map((ln, idx) => renderSigLine(ln, idx, { isDual: false }))}
          </div>
        </div>
      );
    }

    if (block.layout === 'center_date_dual') {
      return (
        <div key={key} className="signature-block avoid-break" style={{ marginTop: block.marginTop ?? 4 }}>
          {(block.centerDateLines || []).length > 0 && (
            <div style={{ textAlign: 'center', lineHeight: T.signatureDate.lineHeight, marginBottom: 12 }}>
              {block.centerDateLines.map((ln, idx) => renderSigLine(ln, idx, { isDual: false }))}
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', textAlign: 'center', marginTop: 8 }}>
            <div style={{ width: `${block.leftWidthPct || 46}%` }}>
              {(block.leftLines || []).map((ln, idx) => renderSigLine(ln, idx, { isDual: true }))}
            </div>
            <div style={{ width: `${block.rightWidthPct || 46}%` }}>
              {(block.rightLines || []).map((ln, idx) => renderSigLine(ln, idx, { isDual: true }))}
            </div>
          </div>
        </div>
      );
    }

    return (
      <div
        key={key}
        className="signature-block avoid-break"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          marginTop: block.marginTop ?? 18,
          lineHeight: T.signatureDate.lineHeight
        }}
      >
        <div style={{ width: `${block.leftWidthPct || 49}%`, textAlign: 'center', paddingTop: block.leftPadTop ?? 18 }}>
          {(block.leftLines || []).map((ln, idx) => renderSigLine(ln, idx, { isDual: true }))}
        </div>
        <div style={{ width: `${block.rightWidthPct || 49}%`, textAlign: 'center' }}>
          {(block.rightLines || []).map((ln, idx) => renderSigLine(ln, idx, { isDual: true }))}
        </div>
      </div>
    );
  }

  return null;
}

function renderBlueprintHeader(header) {
  if (!header) return null;
  const kingdomSize = header.kingdomPx ?? T.kingdom.screenPx;
  const mottoSize = header.mottoPx ?? T.motto.screenPx;
  const dividerHeight = kingdomSize >= 18 ? 9 : 8;

  if (header.layout === 'kingdom_center') {
    return (
      <div style={{ textAlign: 'center', lineHeight: T.kingdom.lineHeight, marginBottom: header.marginBottom ?? 8 }}>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: kingdomSize, whiteSpace: 'nowrap' }}>
          ព្រះរាជាណាចក្រកម្ពុជា
        </div>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: mottoSize, whiteSpace: 'nowrap' }}>
          ជាតិ{'\u00A0\u00A0\u00A0'}សាសនា{'\u00A0\u00A0\u00A0'}ព្រះមហាក្សត្រ
        </div>
        <div style={{ marginTop: 2 }}>
          <KhmerRoyalDivider width={header.dividerWidth || 116} height={dividerHeight} color="#000000" />
        </div>
      </div>
    );
  }

  if (header.layout === 'kingdom_center_org_left') {
    return (
      <div style={{ marginBottom: header.marginBottom ?? 10 }}>
        <div style={{ textAlign: 'center', lineHeight: T.kingdom.lineHeight }}>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: kingdomSize, whiteSpace: 'nowrap' }}>
            ព្រះរាជាណាចក្រកម្ពុជា
          </div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: mottoSize, whiteSpace: 'nowrap' }}>
            ជាតិ{'\u00A0\u00A0\u00A0'}សាសនា{'\u00A0\u00A0\u00A0'}ព្រះមហាក្សត្រ
          </div>
          <div style={{ marginTop: 2 }}>
            <KhmerRoyalDivider width={header.dividerWidth || 124} height={dividerHeight} color="#000000" />
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-start', marginTop: header.orgMarginTop ?? 4 }}>
          <div style={{ width: 'fit-content', maxWidth: '58%', textAlign: header.leftAlign || 'center', lineHeight: T.orgLeft.lineHeight }}>
            {(header.leftLines || []).map((ln, idx) => (
              <div
                key={idx}
                style={{
                  fontFamily: MOUL_FONT,
                  fontWeight: 400,
                  ...getSingleLineAutoFitStyle(ln.text, {
                    baseFontSize: ln.isMain ? T.orgLeft.screenPx : T.orgLeft.subLinePx,
                    maxChars: ln.isMain ? 34 : 36,
                    minFontSize: ln.isMain ? 12.2 : 12
                  })
                }}
              >
                {ln.text}
              </div>
            ))}
            {header.docNoLine && (
              <div style={{ ...getDottedBlankStyle('meta'), marginTop: 2 }}>{header.docNoLine}</div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (header.layout === 'kingdom_center_org_left_photo') {
    const pBox = header.photoBox || { label: 'រូបថត ៤×៦', widthPx: 78, heightPx: 96 };
    return (
      <>
        <div style={{ textAlign: 'center', lineHeight: T.kingdom.lineHeight, marginBottom: header.marginBottom ?? 8 }}>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: kingdomSize, whiteSpace: 'nowrap' }}>
            ព្រះរាជាណាចក្រកម្ពុជា
          </div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: mottoSize, whiteSpace: 'nowrap' }}>
            ជាតិ{'\u00A0\u00A0\u00A0'}សាសនា{'\u00A0\u00A0\u00A0'}ព្រះមហាក្សត្រ
          </div>
          <div style={{ marginTop: 2 }}>
            <KhmerRoyalDivider width={header.dividerWidth || 116} height={dividerHeight} color="#000000" />
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
          <div style={{ lineHeight: header.leftLineHeight ?? T.orgLeft.lineHeight, textAlign: header.leftAlign || 'left', paddingTop: header.leftPadTop || 0 }}>
            {(header.leftLines || []).map((ln, idx) => (
              <div
                key={idx}
                style={{
                  fontFamily: MOUL_FONT,
                  fontWeight: 400,
                  ...getSingleLineAutoFitStyle(ln.text, {
                    baseFontSize: ln.isMain ? T.orgLeft.screenPx : T.orgLeft.subLinePx,
                    maxChars: ln.isMain ? 36 : 38,
                    minFontSize: ln.isMain ? 12.5 : 12.2
                  })
                }}
              >
                {ln.text}
              </div>
            ))}
          </div>
          <div
            style={{
              width: pBox.widthPx || 78,
              height: pBox.heightPx || 96,
              marginRight: pBox.offsetRightPx || 0,
              border: '1px solid #475569',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 12,
              color: '#64748b',
              flexShrink: 0,
              overflow: 'hidden',
              background: '#ffffff'
            }}
          >
            {pBox.photoDataUrl ? (
              <img
                src={pBox.photoDataUrl}
                alt={pBox.label || 'រូបថត ៤×៦'}
                crossOrigin={String(pBox.photoDataUrl).startsWith('http') ? 'anonymous' : undefined}
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            ) : (
              pBox.label
            )}
          </div>
        </div>
      </>
    );
  }

  if (header.layout === 'two_col_official') {
    return (
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: header.marginBottom ?? 12 }}>
        <div style={{ width: '54%', textAlign: 'center', paddingTop: 18, lineHeight: T.orgLeft.lineHeight }}>
          {(header.leftLines || []).map((ln, idx) => (
            <div
              key={idx}
              style={{
                fontFamily: MOUL_FONT,
                fontWeight: 400,
                ...getSingleLineAutoFitStyle(ln.text, {
                  baseFontSize: ln.isMain ? T.orgLeft.screenPx : T.orgLeft.subLinePx,
                  maxChars: ln.isMain ? 34 : 36,
                  minFontSize: ln.isMain ? 12.2 : 12
                })
              }}
            >
              {ln.text}
            </div>
          ))}
          {header.docNoLine && (
            <div style={{ ...getDottedBlankStyle('meta'), marginTop: 2 }}>{header.docNoLine}</div>
          )}
        </div>
        <div style={{ width: '44%', textAlign: 'center', lineHeight: T.kingdom.lineHeight }}>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: kingdomSize, whiteSpace: 'nowrap' }}>
            ព្រះរាជាណាចក្រកម្ពុជា
          </div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: mottoSize, whiteSpace: 'nowrap' }}>
            ជាតិ{'\u00A0\u00A0'}សាសនា{'\u00A0\u00A0'}ព្រះមហាក្សត្រ
          </div>
          <div style={{ marginTop: 2 }}>
            <KhmerRoyalDivider width={header.dividerWidth || 114} height={dividerHeight} color="#000000" />
          </div>
        </div>
      </div>
    );
  }

  return null;
}

/**
 * Group consecutive blueprint items sharing the same `zone.id` so <ReportEditableZone>
 * wraps the exact same visual groups as before without duplicating a single line of JSX.
 */
function groupByZone(items = []) {
  const groups = [];
  items.forEach((item, idx) => {
    const zId = item?.zone?.id || null;
    const prev = groups[groups.length - 1];
    if (zId && prev && prev.zoneId === zId) {
      prev.items.push({ item, idx });
    } else {
      groups.push({
        zoneId: zId,
        zoneLabel: item?.zone?.label || '',
        items: [{ item, idx }]
      });
    }
  });
  return groups;
}

/**
 * AdminBlueprintSheet:
 * Renders ANY Single Document Blueprint to an official A4 `.printable-document` sheet
 * (100% shared by PC Screen, Mobile A4 Preview, PDF Export, and Print).
 */
function AdminBlueprintSheet({
  id,
  blueprint,
  editMode = false,
  canEdit = false,
  activeEditSection = null,
  onSelectEditSection = null,
  isMobile = false,
  highlightExternalAttachments = false
}) {
  if (!blueprint) return null;
  const defaultLineHeight = blueprint.lineHeight || T.body.lineHeight;
  const zoneProps = {
    editMode,
    canEdit,
    activeSectionId: activeEditSection,
    onSelectSection: onSelectEditSection,
    isMobile
  };

  // Combine header + blocks into one ordered list so a header zone (like Certificate's header+title) groups seamlessly!
  const stream = [];
  if (blueprint.header) {
    stream.push({ __isHeader: true, zone: blueprint.header.zone || null, header: blueprint.header });
  }
  (blueprint.blocks || []).forEach((b) => stream.push(b));
  const groups = groupByZone(stream);

  return (
    <div
      id={id}
      className="printable-document"
      data-orientation={blueprint.orientation || 'portrait'}
      data-print-unwrap-zones="true"
      style={{
        background: '#ffffff',
        color: '#000000',
        fontFamily: SIEMREAP_FONT,
        fontSize: T.body.screenPx,
        lineHeight: defaultLineHeight
      }}
    >
      {groups.map((grp, gIdx) => {
        const rendered = grp.items.map(({ item, idx }) =>
          item.__isHeader
            ? <React.Fragment key={`hdr-${idx}`}>{renderBlueprintHeader(item.header)}</React.Fragment>
            : renderBlueprintBlock(item, `blk-${idx}`, defaultLineHeight, { highlightExternalAttachments })
        );
        if (grp.zoneId) {
          return (
            <ReportEditableZone
              key={`zone-${grp.zoneId}-${gIdx}`}
              {...zoneProps}
              sectionId={grp.zoneId}
              label={grp.zoneLabel}
            >
              {rendered}
            </ReportEditableZone>
          );
        }
        return <React.Fragment key={`grp-${gIdx}`}>{rendered}</React.Fragment>;
      })}
    </div>
  );
}

export default React.memo(AdminBlueprintSheet);
