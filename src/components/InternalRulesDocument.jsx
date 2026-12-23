import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import KhmerRoyalDivider from './KhmerRoyalDivider';
import KhmerJustifiedText from './KhmerJustifiedText';
import DraggableOfficialStampBlock from './DraggableOfficialStampBlock';
import { toKhmerDigits } from '../utils/khmerNumerals';
import { formatOfficialDocNo } from '../utils/fillableFieldHelpers';
import {
  DOC_FONTS,
  DOC_TYPOGRAPHY,
  getSingleLineAutoFitStyle,
  getDottedBlankStyle
} from '../utils/documentTypographyStandard';

const MOUL_FONT = DOC_FONTS.MOUL;
const BATTAMBANG_FONT = DOC_FONTS.BATTAMBANG;
const SIEMREAP_FONT = DOC_FONTS.SIEMREAP;

const NAVY = '#002060';
const PAGE_W = 794;
const PAGE_H = 1123;
const PAD_X = 56; // ~15mm matching source doc_06
const PAD_TOP = 52;
const PAD_BOTTOM = 54;
const CONTENT_W = PAGE_W - PAD_X * 2; // 682px
const FOOTER_H = 44;
const USABLE_H = PAGE_H - PAD_TOP - PAD_BOTTOM - FOOTER_H; // ~973px

const HEADING_ARTICLES = new Set(['ប្រការ៥', 'ប្រការ៨', 'ប្រការ១៨', 'ប្រការ១៩']);

function RulesBlockRow({ block, canEdit = false, onEditBlock = null }) {
  const interactiveProps = canEdit && onEditBlock
    ? {
        onDoubleClick: () => onEditBlock(block),
        title: 'ចុចពីរដង ដើម្បីកែប្រែចំណុចនេះ',
        style: { cursor: 'pointer' }
      }
    : {};

  if (block.kind === 'chapter') {
    return (
      <div
        {...interactiveProps}
        style={{
          ...(interactiveProps.style || {}),
          textAlign: 'center',
          fontFamily: MOUL_FONT,
          fontWeight: 400,
          fontSize: 16.5,
          lineHeight: 1.6,
          color: '#000000',
          marginTop: 10,
          marginBottom: 1
        }}
      >
        {block.text}
      </div>
    );
  }

  if (block.kind === 'chapter_title') {
    return (
      <div
        {...interactiveProps}
        style={{
          ...(interactiveProps.style || {}),
          textAlign: 'center',
          fontFamily: MOUL_FONT,
          fontWeight: 400,
          fontSize: 15.5,
          lineHeight: 1.6,
          color: '#000000',
          marginBottom: 5
        }}
      >
        {block.text}
      </div>
    );
  }

  if (block.kind === 'part') {
    return (
      <div
        {...interactiveProps}
        style={{
          ...(interactiveProps.style || {}),
          fontFamily: MOUL_FONT,
          fontWeight: 400,
          fontSize: DOC_TYPOGRAPHY.sectionHeading.screenPx,
          lineHeight: 1.65,
          color: '#000000',
          marginTop: 7,
          marginBottom: 2
        }}
      >
        {block.text}
      </div>
    );
  }

  if (block.kind === 'article') {
    const label = String(block.label || '').trim();
    const isHeading = HEADING_ARTICLES.has(label);
    if (isHeading) {
      return (
        <div
          {...interactiveProps}
          style={{
            ...(interactiveProps.style || {}),
            fontFamily: MOUL_FONT,
            fontWeight: 400,
            fontSize: DOC_TYPOGRAPHY.sectionHeading.screenPx,
            lineHeight: 1.65,
            color: '#000000',
            marginTop: 6,
            marginBottom: 2
          }}
        >
          <span>{label}</span>
          {block.text ? <span>{'\u00A0\u00A0'}{block.text}</span> : null}
        </div>
      );
    }

    return (
      <div
        {...interactiveProps}
        style={{
          ...(interactiveProps.style || {}),
          fontFamily: BATTAMBANG_FONT,
          fontWeight: 400,
          fontSize: DOC_TYPOGRAPHY.body.screenPx,
          lineHeight: 1.74,
          color: '#000000',
          marginTop: 5,
          marginBottom: 2
        }}
      >
        <KhmerJustifiedText
          text={`==${label}==  ${block.text || ''}`}
          fontFamily={BATTAMBANG_FONT}
          moulFontFamily={MOUL_FONT}
          fontSize={DOC_TYPOGRAPHY.body.screenPx}
          lineHeight={1.74}
          firstLineIndent={0}
          style={{ width: '100%' }}
        />
      </div>
    );
  }

  if (block.kind === 'subhead') {
    return (
      <div
        {...interactiveProps}
        style={{
          ...(interactiveProps.style || {}),
          fontFamily: BATTAMBANG_FONT,
          fontWeight: 700,
          fontSize: DOC_TYPOGRAPHY.body.screenPx,
          lineHeight: 1.7,
          color: '#000000',
          paddingLeft: 18,
          marginTop: 4,
          marginBottom: 2
        }}
      >
        {block.text}
      </div>
    );
  }

  if (block.kind === 'letter_item') {
    return (
      <div
        {...interactiveProps}
        style={{
          ...(interactiveProps.style || {}),
          fontFamily: BATTAMBANG_FONT,
          fontWeight: 400,
          fontSize: DOC_TYPOGRAPHY.body.screenPx,
          lineHeight: 1.74,
          color: '#000000',
          paddingLeft: 26,
          marginBottom: 2
        }}
      >
        <KhmerJustifiedText
          text={block.text || ''}
          fontFamily={BATTAMBANG_FONT}
          moulFontFamily={MOUL_FONT}
          fontSize={DOC_TYPOGRAPHY.body.screenPx}
          lineHeight={1.74}
          firstLineIndent={0}
          style={{ width: '100%' }}
        />
      </div>
    );
  }

  if (block.kind === 'bullet') {
    return (
      <div
        {...interactiveProps}
        style={{
          ...(interactiveProps.style || {}),
          display: 'flex',
          alignItems: 'flex-start',
          gap: 8,
          paddingLeft: 20,
          fontFamily: BATTAMBANG_FONT,
          fontWeight: 400,
          fontSize: DOC_TYPOGRAPHY.body.screenPx,
          lineHeight: 1.74,
          color: '#000000',
          marginBottom: 2
        }}
      >
        <span style={{ flexShrink: 0, width: 10, textAlign: 'center' }}>-</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <KhmerJustifiedText
            text={block.text || ''}
            fontFamily={BATTAMBANG_FONT}
            moulFontFamily={MOUL_FONT}
            fontSize={DOC_TYPOGRAPHY.body.screenPx}
            lineHeight={1.74}
            firstLineIndent={0}
            style={{ width: '100%' }}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      {...interactiveProps}
      style={{
        ...(interactiveProps.style || {}),
        fontFamily: BATTAMBANG_FONT,
        fontWeight: 400,
        fontSize: DOC_TYPOGRAPHY.body.screenPx,
        lineHeight: 1.74,
        color: '#000000',
        marginBottom: 2
      }}
    >
      <KhmerJustifiedText
        text={block.text || ''}
        fontFamily={BATTAMBANG_FONT}
        moulFontFamily={MOUL_FONT}
        fontSize={DOC_TYPOGRAPHY.body.screenPx}
        lineHeight={1.74}
        firstLineIndent={0}
        style={{ width: '100%' }}
      />
    </div>
  );
}

function RulesPageHeaderAndPreamble({ rules }) {
  return (
    <div>
      {/* Top-Centered Kingdom (#002060) */}
      <div style={{ textAlign: 'center', color: NAVY, lineHeight: 1.48 }}>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 17.5 }}>
          {rules.kingdom}
        </div>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 15.5, marginTop: 1 }}>
          {rules.motto}
        </div>
        <div style={{ marginTop: 2 }}>
          <KhmerRoyalDivider width={114} height={9} color={NAVY} />
        </div>
      </div>

      {/* Left-Below Red School Logo + Org Lines (#002060) */}
      <div style={{ marginTop: -20, width: '54%', textAlign: 'center', color: NAVY }}>
        <img
          src="/logo-red.png"
          alt="Logo"
          style={{ width: 88, height: 88, objectFit: 'contain', display: 'block', margin: '0 auto 3px' }}
        />
        {(rules.orgLines || []).map((line, i) => (
          <div
            key={i}
            style={{
              fontFamily: MOUL_FONT,
              fontWeight: 400,
              fontSize: 13.8,
              lineHeight: 1.52
            }}
          >
            {line}
          </div>
        ))}
        <div
          style={{
            ...getDottedBlankStyle('meta'),
            lineHeight: 1.5,
            marginTop: 1
          }}
        >
          {formatOfficialDocNo(rules.docNo, { prefix: 'លេខ : ', suffix: ' ព.ប.ហ.ណ', fallbackDots: '............../...........' })}
        </div>
      </div>

      {/* Centered Navy Title Block */}
      <div style={{ textAlign: 'center', color: NAVY, marginTop: 8 }}>
        {(rules.titleLines || []).map((line, i) => (
          <div
            key={i}
            style={{
              fontFamily: MOUL_FONT,
              fontWeight: 400,
              fontSize: i === 0 ? 16 : 15.2,
              lineHeight: 1.62
            }}
          >
            {line}
          </div>
        ))}
        <div style={{ marginTop: 1, marginBottom: 4 }}>
          <KhmerRoyalDivider width={118} height={9} color="#000000" />
        </div>
      </div>

      {/* Issuer Heading */}
      <div
        style={{
          textAlign: 'center',
          fontFamily: MOUL_FONT,
          fontWeight: 400,
          fontSize: 14.8,
          lineHeight: 1.62,
          color: '#000000',
          marginBottom: 6
        }}
      >
        {rules.issuerHeading}
      </div>

      {/* Preamble Bullets */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {(rules.preamble || []).map((item, idx) => (
          <div
            key={idx}
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 8,
              paddingLeft: 14,
              fontFamily: BATTAMBANG_FONT,
              fontWeight: 400,
              fontSize: DOC_TYPOGRAPHY.body.screenPx,
              lineHeight: 1.7,
              color: '#000000'
            }}
          >
            <span style={{ flexShrink: 0, width: 10, textAlign: 'center' }}>-</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <KhmerJustifiedText
                text={item}
                fontFamily={BATTAMBANG_FONT}
                moulFontFamily={MOUL_FONT}
                fontSize={DOC_TYPOGRAPHY.body.screenPx}
                lineHeight={1.7}
                firstLineIndent={0}
                style={{ width: '100%' }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Decision Heading */}
      <div
        style={{
          textAlign: 'center',
          fontFamily: MOUL_FONT,
          fontWeight: 400,
          fontSize: 16.5,
          lineHeight: 1.7,
          color: '#000000',
          marginTop: 8,
          marginBottom: 4
        }}
      >
        {rules.decisionHeading || 'សម្រេច'}
      </div>
    </div>
  );
}

function RulesClosingSignatureAndCc({ rules, canDragStamp = false, onChangeStampOffsets = null }) {
  return (
    <div style={{ marginTop: 14 }}>
      {/* Right Signature Block */}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <div
          style={{
            width: '56%',
            textAlign: 'center',
            fontFamily: BATTAMBANG_FONT,
            fontSize: 14.5,
            lineHeight: 1.62,
            color: '#000000',
            position: 'relative'
          }}
        >
          <div style={{ ...getSingleLineAutoFitStyle(rules.signatureLunar, { baseFontSize: DOC_TYPOGRAPHY.signatureDate.screenPx, maxChars: 48, minFontSize: 12.2 }) }}>
            {rules.signatureLunar}
          </div>
          <div style={{ ...getSingleLineAutoFitStyle(rules.signatureSolar, { baseFontSize: DOC_TYPOGRAPHY.signatureDate.screenPx, maxChars: 46, minFontSize: 12.2 }) }}>
            {rules.signatureSolar}
          </div>
          <DraggableOfficialStampBlock
            variant="rules"
            signerTitle={rules.signatureRole || 'ព្រះនាយក'}
            titleFontSize={15}
            titleColor="#000000"
            signerName={rules.signatureName || ''}
            signerNameColor={rules.showOfficialStamp ? '#FF0000' : '#000000'}
            signerNameFontSize={15}
            showStampAndSignature={Boolean(rules.showOfficialStamp)}
            offsets={rules.stampOffsets}
            canDrag={canDragStamp}
            onChangeOffsets={onChangeStampOffsets}
          />
        </div>
      </div>

      {/* Left CC List (ចម្លងប្រគេន-ជូន) */}
      <div
        style={{
          marginTop: -64,
          width: '48%',
          fontFamily: BATTAMBANG_FONT,
          fontSize: 12.6,
          lineHeight: 1.56,
          color: '#000000'
        }}
      >
        <div
          style={{
            fontFamily: MOUL_FONT,
            fontWeight: 400,
            fontSize: 12.8,
            textDecoration: 'underline',
            marginBottom: 2
          }}
        >
          {rules.ccHeading || 'ចម្លងប្រគេន-ជូន'}
        </div>
        {(rules.ccItems || []).map((cc, i) => (
          <div key={i} style={{ paddingLeft: 4 }}>
            -{cc}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function InternalRulesDocument({
  id,
  rules,
  useKhmerNumerals = true,
  canEdit = false,
  onEditBlock = null,
  onChangeStampOffsets = null
}) {
  const probeRef = useRef(null);
  const [fontTick, setFontTick] = useState(0);
  const blocks = useMemo(() => (Array.isArray(rules?.blocks) ? rules.blocks : []), [rules]);

  // Re-measure once custom Khmer webfonts finish loading
  useEffect(() => {
    let active = true;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (active) setFontTick((t) => t + 1);
      });
    }
    return () => {
      active = false;
    };
  }, []);

  // Fallback pagination before DOM measurement runs
  const fallbackPages = useMemo(() => {
    const pages = [];
    let cur = [];
    let est = 580; // Page 1 header + title + preamble estimate
    blocks.forEach((b, idx) => {
      const h =
        b.kind === 'chapter' || b.kind === 'chapter_title'
          ? 34
          : Math.max(28, Math.ceil((String(b.text || '').length + 20) / 72) * 26 + 6);
      if (cur.length > 0 && est + h > USABLE_H) {
        pages.push({ blocks: cur, showClosing: false });
        cur = [];
        est = 0;
      }
      cur.push({ block: b, idx });
      est += h;
    });
    if (est + 230 > USABLE_H && cur.length > 0) {
      pages.push({ blocks: cur, showClosing: false });
      pages.push({ blocks: [], showClosing: true });
    } else {
      pages.push({ blocks: cur, showClosing: true });
    }
    return pages;
  }, [blocks]);

  const [measuredPages, setMeasuredPages] = useState(null);

  useLayoutEffect(() => {
    const probe = probeRef.current;
    if (!probe) return;
    const headerEl = probe.querySelector('[data-probe="header"]');
    const closingEl = probe.querySelector('[data-probe="closing"]');
    const blockEls = probe.querySelectorAll('[data-probe-block]');
    if (!headerEl || !closingEl || blockEls.length !== blocks.length) return;

    const probeRectW = probe.getBoundingClientRect().width;
    const probeScale = probe.offsetWidth > 0 && probeRectW > 0 ? probeRectW / probe.offsetWidth : 1;
    const measureUnscaledH = (el) => {
      if (!el) return 0;
      const rectH = el.getBoundingClientRect().height;
      if (probeScale > 0.05 && Math.abs(probeScale - 1) > 0.01 && rectH > 0) {
        return rectH / probeScale;
      }
      return el.offsetHeight || rectH;
    };

    const headerH = Math.ceil(measureUnscaledH(headerEl));
    const closingH = Math.ceil(measureUnscaledH(closingEl));
    if (headerH <= 0) return;

    const heights = Array.from(blockEls).map((el) => {
      const cs = window.getComputedStyle(el);
      const mt = parseFloat(cs.marginTop) || 0;
      const mb = parseFloat(cs.marginBottom) || 0;
      return Math.ceil(measureUnscaledH(el) + mt + mb);
    });

    const pages = [];
    let cur = [];
    let curH = headerH;

    for (let i = 0; i < blocks.length; i += 1) {
      const bh = heights[i] || 28;
      // Avoid orphan chapter/part/heading at very bottom of page
      const isHeading = ['chapter', 'chapter_title', 'part', 'subhead'].includes(blocks[i].kind);
      const nextH = isHeading && i + 1 < blocks.length ? (heights[i + 1] || 28) : 0;
      const needed = isHeading ? bh + Math.min(nextH, 68) : bh;

      if (cur.length > 0 && curH + needed > USABLE_H) {
        pages.push({ blocks: cur, showClosing: false });
        cur = [];
        curH = 0;
      }
      cur.push({ block: blocks[i], idx: i });
      curH += bh;
    }

    if (curH + closingH > USABLE_H && cur.length > 0) {
      pages.push({ blocks: cur, showClosing: false });
      pages.push({ blocks: [], showClosing: true });
    } else {
      pages.push({ blocks: cur, showClosing: true });
    }

    setMeasuredPages(pages);
  }, [blocks, rules, fontTick]);

  const pages = measuredPages || fallbackPages;
  const fmtPage = (n) => (useKhmerNumerals ? toKhmerDigits(n) : String(n));

  return (
    <div style={{ position: 'relative' }}>
      {/* Hidden DOM Measurement Probe (exact A4 content width = 682px) */}
      <div
        ref={probeRef}
        className="admin-a4-measure-probe no-print"
        aria-hidden="true"
        style={{
          position: 'fixed',
          left: -99999,
          top: 0,
          width: CONTENT_W,
          visibility: 'hidden',
          pointerEvents: 'none',
          zIndex: -1,
          background: '#ffffff',
          color: '#000000'
        }}
      >
        <div data-probe="header">
          <RulesPageHeaderAndPreamble rules={rules} />
        </div>
        {blocks.map((b) => (
          <div key={b.id} data-probe-block={b.id}>
            <RulesBlockRow block={b} />
          </div>
        ))}
        <div data-probe="closing">
          <RulesClosingSignatureAndCc rules={rules} />
        </div>
      </div>

      {/* Discrete A4 Portrait Pages (1:1 Screen === Print === PDF) */}
      <div
        id={id}
        className="admin-multi-page-wrapper"
        data-orientation="portrait"
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 18
        }}
      >
        {pages.map((page, pageIdx) => {
          const isFirst = pageIdx === 0;
          const isLast = pageIdx === pages.length - 1;
          return (
            <div
              key={pageIdx}
              className="admin-a4-page-sheet"
              style={{
                width: PAGE_W,
                minHeight: PAGE_H,
                height: PAGE_H,
                position: 'relative',
                overflow: 'hidden',
                background: '#ffffff',
                color: '#000000',
                padding: `${PAD_TOP}px ${PAD_X}px ${PAD_BOTTOM}px ${PAD_X}px`,
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between'
              }}
            >
              {/* Full-Bleed Diagonal Pale-Blue School Watermark BG (from source image2.jpeg) */}
              <img
                src="/rules-bg-pattern.jpg"
                alt=""
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  opacity: 0.9,
                  pointerEvents: 'none',
                  zIndex: 0
                }}
              />

              {/* Foreground Page Content */}
              <div style={{ position: 'relative', zIndex: 1, flex: 1 }}>
                {isFirst && <RulesPageHeaderAndPreamble rules={rules} />}
                {page.blocks.map(({ block }) => (
                  <RulesBlockRow
                    key={block.id}
                    block={block}
                    canEdit={canEdit}
                    onEditBlock={onEditBlock}
                  />
                ))}
                {page.showClosing && (
                  <RulesClosingSignatureAndCc
                    rules={rules}
                    canDragStamp={Boolean(canEdit && onChangeStampOffsets)}
                    onChangeStampOffsets={onChangeStampOffsets}
                  />
                )}
              </div>

              {/* Page Footer: School Address on Last Page + Blue Page Number matching Doc 06 */}
              <div style={{ position: 'relative', zIndex: 1, paddingTop: 6 }}>
                {isLast && (rules.footerAddress || rules.footerFacebook) && (
                  <div
                    style={{
                      textAlign: 'center',
                      fontFamily: SIEMREAP_FONT,
                      fontSize: 10.5,
                      lineHeight: 1.45,
                      color: '#0070C0',
                      borderTop: '0.75px solid #93c5fd',
                      paddingTop: 4,
                      marginBottom: 2
                    }}
                  >
                    <div>
                      <span style={{ fontStyle: 'italic', textDecoration: 'underline', fontWeight: 700 }}>
                        អាសយដ្ឋានៈ
                      </span>{' '}
                      {rules.footerAddress}
                    </div>
                    {rules.footerFacebook && (
                      <div style={{ fontSize: 10, color: '#0070C0' }}>{rules.footerFacebook}</div>
                    )}
                  </div>
                )}
                <div
                  style={{
                    textAlign: 'right',
                    fontFamily: SIEMREAP_FONT,
                    fontSize: 11.5,
                    color: '#4F81BD',
                    fontWeight: 600
                  }}
                >
                  ទំព័រ {fmtPage(pageIdx + 1)} / {fmtPage(pages.length)}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
