import React, { useMemo, useRef, useState, useEffect, useLayoutEffect } from 'react';
import KhmerRoyalDivider from './KhmerRoyalDivider';
import KhmerJustifiedText from './KhmerJustifiedText';
import KhmerJustifiedLine from './KhmerJustifiedLine';
import ReportEditableZone, { renderBlocksWithEditZones } from './ReportEditableZone';
import {
  subscribeKhmerFontReady,
  getKhmerFontVersion,
  computeKhmerParagraphFlowLines
} from '../utils/khmerJustifyEngine';
import { WELCOME_SPEECH_SECTION_LABELS } from '../utils/welcomeSpeechBuilder';

const SIEMREAP_FONT = "'Khmer OS Siemreap', 'Siemreap', 'Battambang', sans-serif";
const MOUL_FONT = "'Khmer OS Muol Light', 'Khmer OS Moul Light', 'Khmer OS Muol', 'Moul', serif";
const ROMAN_FONT = "'Times New Roman', 'Liberation Serif', 'Noto Serif', Georgia, serif";
const NAVY_HEADER_COLOR = '#002060';
const MAX_PAGE_CONTENT_PX = 1045;

/**
 * Authentic Wingdings 3D shaded arrowhead bullet (`➢`) rendered as crisp inline SVG
 * so it matches Image 1 identically across PC, Mobile, Print, and html2canvas PDF export.
 */
function ThreeDArrowBullet() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      aria-hidden="true"
      style={{ display: 'inline-block', verticalAlign: '-2px', flexShrink: 0 }}
    >
      {/* Upper bright facet */}
      <polygon points="1,2 15,8 4.6,8" fill="#ffffff" stroke="#000000" strokeWidth="1.05" strokeLinejoin="miter" />
      {/* Lower solid black shaded facet */}
      <polygon points="4.6,8 15,8 1,14" fill="#000000" stroke="#000000" strokeWidth="1.05" strokeLinejoin="miter" />
    </svg>
  );
}

function mapWelcomeBlockMeta(blockId = '') {
  const id = String(blockId || '');
  if (id.startsWith('wel-sal-')) {
    return { editSectionId: 'welcome_salutations', dragGroup: null, dragId: null };
  }
  if (id === 'wel-sec1-head' || id.startsWith('wel-bg-')) {
    return { editSectionId: 'welcome_background', dragGroup: null, dragId: null };
  }
  if (id === 'wel-sec2-head' || id.startsWith('wel-staff-')) {
    return { editSectionId: 'welcome_stats_staff', dragGroup: null, dragId: null };
  }
  if (id === 'wel-sec2-subB' || id.startsWith('wel-student-')) {
    return { editSectionId: 'welcome_stats_students', dragGroup: null, dragId: null };
  }
  if (id === 'wel-sec3-head' || id.startsWith('wel-conc-')) {
    return { editSectionId: 'welcome_conclusion', dragGroup: null, dragId: null };
  }
  if (id === 'wel-closing-signature') {
    return { editSectionId: 'welcome_signature', dragGroup: null, dragId: null };
  }
  return { editSectionId: null, dragGroup: null, dragId: null };
}

function normalizeSingleSpaces(str = '') {
  return String(str || '')
    .replace(/\u200B/g, '')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

function preserveLineSpaces(str = '') {
  return String(str ?? '')
    .replace(/\u200B/g, '')
    .replace(/\t/g, '    ')
    .replace(/ +$/, '');
}

function countEstimatedVisualLines(text = '', visualCharsPerLine = 64) {
  const rawLines = String(text || '').split(/\r?\n/);
  let total = 0;
  for (const ln of rawLines) {
    const visualStr = ln
      .replace(/\u17D2[\u1780-\u17A2]/g, '')
      .replace(/[\u17B7-\u17BD\u17C6\u17C9-\u17D3\u17DD\u200B]/g, '')
      .trim();
    total += visualStr ? Math.max(1, Math.ceil(visualStr.length / visualCharsPerLine)) : 1;
  }
  return Math.max(1, total);
}

function estimateVisualHeightPx(text = '', visualCharsPerLine = 64, extraPx = 4) {
  return countEstimatedVisualLines(text, visualCharsPerLine) * 27.5 + extraPx;
}

/**
 * OfficialWelcomeSpeechDocument: Multi-Page Authentic A4 Replica for [កិច្ចស្វាគមន៍] (របាយការណ៍ស្វាគមន៍)
 * - Clean cropped watermark background (`/report-bg-pattern.jpg`, no bottom address footer)
 * - Header: Kingdom & Motto (center) + Logo / មន្ទីរធម្មការ និងសាសនាខេត្តកំពង់ចាម /
 *   សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម / លេខ...ព.ប.ហ.ណ (left)
 * - Centered Title: របាយការណ៍ស្វាគមន៍
 * - Salutation lines with 3D shaded arrowhead (`➢`)
 * - Section I: សាវតារ
 * - Section II: ស្ថិតិ គណៈគ្រប់គ្រង គ្រូ និងសមណសិស្ស (ក. គណៈគ្រូ, ខ. សមណសិស្ស ឆ្នាំចាស់ និងថ្មី)
 * - Section III: សេចក្ដីបញ្ចប់ + កាលបរិច្ឆេទ + ហត្ថលេខា
 */
const OfficialWelcomeSpeechDocument = React.memo(function OfficialWelcomeSpeechDocument({
  id = 'printable-welcome-speech-document',
  welcomeModel,
  editMode = false,
  canEdit = true,
  activeEditSection = null,
  onSelectEditSection = null,
  isMobile = false
}) {
  const measureContainerRef = useRef(null);
  const measureHeaderRef = useRef(null);
  const [measuredHeights, setMeasuredHeights] = useState(null);
  const [measuredHeaderHeight, setMeasuredHeaderHeight] = useState(290);
  const [fontVersion, setFontVersion] = useState(() => getKhmerFontVersion());

  useEffect(() => subscribeKhmerFontReady(setFontVersion), []);

  const { page1Node, flowBlocks } = useMemo(() => {
    if (!welcomeModel || fontVersion < 0) return { page1Node: null, flowBlocks: [] };

    const p1TopHeader = (
      <>
        {/* 1. Top Centered Kingdom & Motto (Navy Blue #002060) */}
        <div
          style={{
            textAlign: 'center',
            color: NAVY_HEADER_COLOR,
            lineHeight: 1.55,
            marginBottom: 0
          }}
        >
          <div style={{ fontFamily: MOUL_FONT, fontSize: 17.5 }}>
            ព្រះរាជាណាចក្រកម្ពុជា
          </div>
          <div style={{ fontFamily: MOUL_FONT, fontSize: 15.2 }}>
            ជាតិ{'\u00A0\u00A0'}សាសនា{'\u00A0\u00A0'}ព្រះមហាក្សត្រ
          </div>
          <KhmerRoyalDivider width={120} height={8} color={NAVY_HEADER_COLOR} />
        </div>

        {/* 2. Left Monastic School Header — Logo top tip aligned dead level with ───❖─── */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-start',
            position: 'relative',
            marginTop: -10,
            marginBottom: 14
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              color: NAVY_HEADER_COLOR,
              lineHeight: 1.72,
              minWidth: 280
            }}
          >
            <img
              src="/logo.png?v=nobg1"
              alt="Logo"
              style={{
                width: 50,
                height: 50,
                objectFit: 'contain',
                marginBottom: 8
              }}
            />
            <div style={{ fontFamily: MOUL_FONT, fontSize: 14.8, whiteSpace: 'nowrap', marginBottom: 6 }}>
              មន្ទីរធម្មការ និងសាសនាខេត្តកំពង់ចាម
            </div>
            <div style={{ fontFamily: MOUL_FONT, fontSize: 14.2, whiteSpace: 'nowrap', marginBottom: 6 }}>
              សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម
            </div>
            <ReportEditableZone
              editMode={editMode}
              canEdit={canEdit}
              sectionId="welcome_header"
              label="លេខលិខិត"
              activeSectionId={activeEditSection}
              onSelectSection={onSelectEditSection}
            >
              <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 15 }}>
                លេខ {welcomeModel.docNumber || '......................'}ព.ប.ហ.ណ
              </div>
            </ReportEditableZone>
          </div>
        </div>

        {/* 3. Centered Document Title: របាយការណ៍ស្វាគមន៍ */}
        <ReportEditableZone
          editMode={editMode}
          canEdit={canEdit}
          sectionId="welcome_header"
          label="ចំណងជើង"
          activeSectionId={activeEditSection}
          onSelectSection={onSelectEditSection}
        >
          <div
            style={{
              textAlign: 'center',
              fontFamily: MOUL_FONT,
              fontSize: 17,
              color: NAVY_HEADER_COLOR,
              marginTop: 2,
              marginBottom: 10,
              lineHeight: 1.6
            }}
          >
            {normalizeSingleSpaces(welcomeModel.welcomeTitle || 'របាយការណ៍ស្វាគមន៍')}
          </div>
        </ReportEditableZone>
      </>
    );

    const p1Node = (
      <div
        key="welcome-page-1-header"
        style={{
          display: 'flex',
          flexDirection: 'column'
        }}
      >
        {p1TopHeader}
      </div>
    );

    const blocks = [];

    const pushParagraphFlowLines = (
      paragraphs,
      { idPrefix, maxWidthPx, containerPaddingLeft = 0, paragraphMarginBottom = 6 }
    ) => {
      const lineItems = computeKhmerParagraphFlowLines({
        paragraphs,
        idPrefix,
        maxWidthPx,
        firstLineIndent: 0,
        fontSize: 15.2,
        lineHeight: 1.8,
        fontFamily: SIEMREAP_FONT,
        moulFontFamily: MOUL_FONT,
        paragraphMarginBottom,
        blankLineHeightPx: 22
      });
      lineItems.forEach((item) => {
        if (item.kind === 'blank') {
          blocks.push({
            id: item.id,
            isFlowLine: true,
            estPx: item.estPx,
            node: <div key={item.id} aria-hidden="true" style={{ height: item.heightPx }} />
          });
        } else {
          blocks.push({
            id: item.id,
            isFlowLine: true,
            estPx: item.estPx,
            node: (
              <KhmerJustifiedLine
                key={item.id}
                line={item.line}
                spaceW={item.spaceW}
                leftIndent={item.leftIndent}
                containerPaddingLeft={containerPaddingLeft}
                marginBottom={item.marginBottom}
                fontSize={15.2}
                lineHeight={1.8}
                fontFamily={SIEMREAP_FONT}
                moulFontFamily={MOUL_FONT}
              />
            )
          });
        }
      });
    };

    // Salutation lines with 3D shaded arrowhead (`➢`) matching Image 1
    (welcomeModel.salutationLines || []).forEach((rawLine, idx) => {
      const line = preserveLineSpaces(rawLine);
      if (!line.trim()) return;
      blocks.push({
        id: `wel-sal-${idx}`,
        estPx: estimateVisualHeightPx(line, 60, 4),
        node: (
          <div
            key={`wel-sal-${idx}`}
            style={{
              paddingLeft: 38,
              display: 'flex',
              alignItems: 'baseline',
              marginBottom: 4,
              lineHeight: 1.78
            }}
          >
            <span
              style={{
                width: 24,
                flexShrink: 0,
                display: 'inline-flex',
                alignItems: 'center'
              }}
            >
              <ThreeDArrowBullet />
            </span>
            <KhmerJustifiedText
              text={line}
              highlightMonasticTitles
              maxWidthPx={632}
              fontFamily={SIEMREAP_FONT}
              moulFontFamily={MOUL_FONT}
              fontSize={15.2}
              lineHeight={1.78}
              style={{ flex: 1, minWidth: 0 }}
            />
          </div>
        )
      });
    });

    // របាំងទី១៖ I. សាវតារ
    blocks.push({
      id: 'wel-sec1-head',
      isHeading: true,
      estPx: 36,
      node: (
        <div key="wel-sec1-head" style={{ paddingLeft: 28, paddingTop: 6, marginBottom: 4 }}>
          <span style={{ fontFamily: ROMAN_FONT, fontWeight: 700, fontSize: 15.5 }}>I. </span>
          <span style={{ fontFamily: MOUL_FONT, fontSize: 15.2 }}>សាវតារ</span>
        </div>
      )
    });

    pushParagraphFlowLines(welcomeModel.backgroundParagraphs || [], {
      idPrefix: 'wel-bg',
      maxWidthPx: 694,
      paragraphMarginBottom: 6
    });

    // របាំងទី២៖ II. ស្ថិតិ គណៈគ្រប់គ្រង គ្រូ និងសមណសិស្ស (សង្ខេបខ្លី ១–២ បន្ទាត់សម្រាប់ ក. និង ខ.)
    const cleanStaffLines = (welcomeModel.staffStatLines || [])
      .map(preserveLineSpaces)
      .filter((s) => s.trim().length > 0);
    const cleanStudentLines = (welcomeModel.studentStatLines || [])
      .map(preserveLineSpaces)
      .filter((s) => s.trim().length > 0);

    blocks.push({
      id: 'wel-sec2-head',
      isHeading: true,
      estPx: cleanStaffLines.length > 1 ? 62 : 36,
      node: (
        <div key="wel-sec2-head" style={{ paddingTop: 6, marginBottom: 4 }}>
          <div style={{ paddingLeft: 28, marginBottom: cleanStaffLines.length > 1 ? 4 : 0 }}>
            <span style={{ fontFamily: ROMAN_FONT, fontWeight: 700, fontSize: 15.5 }}>II. </span>
            <span style={{ fontFamily: MOUL_FONT, fontSize: 15.2 }}>
              ស្ថិតិ គណៈគ្រប់គ្រង គ្រូ និងសមណសិស្ស
            </span>
          </div>
          {cleanStaffLines.length > 1 && (
            <div style={{ paddingLeft: 68, fontWeight: 700 }}>
              ក. គណៈគ្រប់គ្រង មន្ត្រី និងគណៈគ្រូ
            </div>
          )}
        </div>
      )
    });

    if (cleanStaffLines.length === 1) {
      const line = cleanStaffLines[0];
      blocks.push({
        id: 'wel-staff-0',
        estPx: estimateVisualHeightPx(line, 60, 4),
        node: (
          <div
            key="wel-staff-0"
            style={{
              paddingLeft: 46,
              display: 'flex',
              alignItems: 'baseline',
              marginBottom: 4,
              lineHeight: 1.78
            }}
          >
            <span style={{ width: 24, flexShrink: 0, fontWeight: 700 }}>ក.</span>
            <KhmerJustifiedText
              text={line}
              maxWidthPx={624}
              fontFamily={SIEMREAP_FONT}
              moulFontFamily={MOUL_FONT}
              fontSize={15.2}
              lineHeight={1.78}
              style={{ flex: 1, minWidth: 0 }}
            />
          </div>
        )
      });
    } else {
      cleanStaffLines.forEach((line, idx) => {
        blocks.push({
          id: `wel-staff-${idx}`,
          estPx: estimateVisualHeightPx(line, 60, 3),
          node: (
            <div
              key={`wel-staff-${idx}`}
              style={{
                paddingLeft: 68,
                display: 'flex',
                alignItems: 'baseline',
                marginBottom: 3,
                lineHeight: 1.78
              }}
            >
              <span style={{ width: 18, flexShrink: 0 }}>-</span>
              <KhmerJustifiedText
                text={line}
                maxWidthPx={608}
                fontFamily={SIEMREAP_FONT}
                moulFontFamily={MOUL_FONT}
                fontSize={15.2}
                lineHeight={1.78}
                style={{ flex: 1, minWidth: 0 }}
              />
            </div>
          )
        });
      });
    }

    if (cleanStudentLines.length === 1) {
      const line = cleanStudentLines[0];
      blocks.push({
        id: 'wel-student-0',
        estPx: estimateVisualHeightPx(line, 60, 4),
        node: (
          <div
            key="wel-student-0"
            style={{
              paddingLeft: 46,
              display: 'flex',
              alignItems: 'baseline',
              marginBottom: 4,
              lineHeight: 1.78
            }}
          >
            <span style={{ width: 24, flexShrink: 0, fontWeight: 700 }}>ខ.</span>
            <KhmerJustifiedText
              text={line}
              maxWidthPx={624}
              fontFamily={SIEMREAP_FONT}
              moulFontFamily={MOUL_FONT}
              fontSize={15.2}
              lineHeight={1.78}
              style={{ flex: 1, minWidth: 0 }}
            />
          </div>
        )
      });
    } else {
      blocks.push({
        id: 'wel-sec2-subB',
        isHeading: true,
        estPx: 32,
        node: (
          <div
            key="wel-sec2-subB"
            style={{
              paddingLeft: 68,
              fontWeight: 700,
              paddingTop: 4,
              marginBottom: 3
            }}
          >
            ខ. សមណសិស្ស (ទិន្នន័យទាំងឆ្នាំចាស់ និងឆ្នាំថ្មី)
          </div>
        )
      });

      cleanStudentLines.forEach((line, idx) => {
        blocks.push({
          id: `wel-student-${idx}`,
          estPx: estimateVisualHeightPx(line, 60, 3),
          node: (
            <div
              key={`wel-student-${idx}`}
              style={{
                paddingLeft: 68,
                display: 'flex',
                alignItems: 'baseline',
                marginBottom: 3,
                lineHeight: 1.78
              }}
            >
              <span style={{ width: 18, flexShrink: 0 }}>-</span>
              <KhmerJustifiedText
                text={line}
                maxWidthPx={608}
                fontFamily={SIEMREAP_FONT}
                moulFontFamily={MOUL_FONT}
                fontSize={15.2}
                lineHeight={1.78}
                style={{ flex: 1, minWidth: 0 }}
              />
            </div>
          )
        });
      });
    }

    // សេចក្ដីបញ្ចប់
    blocks.push({
      id: 'wel-sec3-head',
      isHeading: true,
      estPx: 36,
      node: (
        <div key="wel-sec3-head" style={{ paddingLeft: 28, paddingTop: 6, marginBottom: 4 }}>
          <span style={{ fontFamily: ROMAN_FONT, fontWeight: 700, fontSize: 15.5 }}>III. </span>
          <span style={{ fontFamily: MOUL_FONT, fontSize: 15.2 }}>សេចក្ដីបញ្ចប់</span>
        </div>
      )
    });

    pushParagraphFlowLines(welcomeModel.conclusionParagraphs || [], {
      idPrefix: 'wel-conc',
      maxWidthPx: 666,
      containerPaddingLeft: 28,
      paragraphMarginBottom: 6
    });

    // Closing courtesy & Signature Block
    blocks.push({
      id: 'wel-closing-signature',
      estPx: 162,
      node: (
        <div key="wel-closing-signature" className="signature-block">
          {welcomeModel.closingLine1 && welcomeModel.closingLine1.trim() && (
            <div style={{ paddingLeft: 28, marginBottom: 4, boxSizing: 'border-box' }}>
              <KhmerJustifiedText
                text={welcomeModel.closingLine1}
                highlightMonasticTitles
                maxWidthPx={666}
                firstLineIndent={0}
                fontFamily={SIEMREAP_FONT}
                moulFontFamily={MOUL_FONT}
                fontSize={15.2}
                lineHeight={1.8}
              />
            </div>
          )}
          {welcomeModel.closingLine2 && welcomeModel.closingLine2.trim() && (
            <div style={{ paddingLeft: 28, marginBottom: 8, boxSizing: 'border-box' }}>
              <KhmerJustifiedText
                text={welcomeModel.closingLine2}
                highlightMonasticTitles
                maxWidthPx={666}
                firstLineIndent={0}
                fontFamily={SIEMREAP_FONT}
                moulFontFamily={MOUL_FONT}
                fontSize={15.2}
                lineHeight={1.8}
              />
            </div>
          )}

          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              marginTop: 4
            }}
          >
            <div style={{ width: '64%', textAlign: 'right', lineHeight: 1.72 }}>
              <div style={{ fontSize: 15.2 }}>{welcomeModel.lunarDateLine}</div>
              <div style={{ fontSize: 15.2, marginBottom: 6 }}>{welcomeModel.solarDateLine}</div>
              <div
                style={{
                  fontFamily: MOUL_FONT,
                  fontSize: 15.2,
                  textAlign: 'center',
                  paddingLeft: '24%',
                  marginBottom: 4
                }}
              >
                {welcomeModel.signerTitle || 'ព្រះនាយក'}
              </div>
            </div>
          </div>
        </div>
      )
    });

    return { page1Node: p1Node, flowBlocks: blocks };
  }, [welcomeModel, editMode, canEdit, activeEditSection, onSelectEditSection, fontVersion]);

  // Measure actual rendered DOM pixel heights inside the 694px content box
  useLayoutEffect(() => {
    const el = measureContainerRef.current;
    if (!el || !flowBlocks.length) return;

    const measureNow = () => {
      const children = Array.from(el.children);
      if (children.length !== flowBlocks.length) return;
      const elRect = el.getBoundingClientRect();
      const scaleFactor =
        el.offsetWidth > 0 && elRect.width > 0 ? elRect.width / el.offsetWidth : 1;
      const getH = (node) => {
        if (!node) return 0;
        const r = node.getBoundingClientRect();
        return scaleFactor > 0 ? r.height / scaleFactor : r.height;
      };

      const heights = children.map(getH);
      setMeasuredHeights((prev) => {
        if (prev && prev.length === heights.length && prev.every((v, i) => Math.abs(v - heights[i]) <= 0.5)) {
          return prev;
        }
        return heights;
      });

      if (measureHeaderRef.current) {
        const hdrH = Math.max(200, getH(measureHeaderRef.current));
        setMeasuredHeaderHeight((prev) => (Math.abs(prev - hdrH) > 0.5 ? hdrH : prev));
      }
    };

    measureNow();
    if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
      document.fonts.ready.then(measureNow).catch(() => { });
    }
  }, [flowBlocks, fontVersion]);

  // Paginate blocks across A4 pages
  const pages = useMemo(() => {
    if (!page1Node) return [];

    const firstPageAvailablePx = Math.max(240, MAX_PAGE_CONTENT_PX - measuredHeaderHeight - 10);
    const allPages = [[{ id: '__p1_header__', node: page1Node }]];
    let currentPage = allPages[0];
    let usedPx = 0;
    let currentLimitPx = firstPageAvailablePx;

    const getBlockH = (idx) => {
      const blk = flowBlocks[idx];
      if (measuredHeights && measuredHeights[idx] > 0) {
        return blk?.isFlowLine ? measuredHeights[idx] : measuredHeights[idx] + 3;
      }
      return blk?.estPx || 32;
    };

    const startNextPage = () => {
      currentPage = [];
      allPages.push(currentPage);
      usedPx = 0;
      currentLimitPx = MAX_PAGE_CONTENT_PX;
    };

    for (let i = 0; i < flowBlocks.length; i++) {
      const blk = flowBlocks[i];
      const h = getBlockH(i);
      const meta = mapWelcomeBlockMeta(blk.id);

      let requiredPx = h;
      if (blk.isHeading && i + 1 < flowBlocks.length) {
        const nxt1 = flowBlocks[i + 1];
        const h1 = getBlockH(i + 1);
        if (nxt1?.isFlowLine) {
          const h2 = flowBlocks[i + 2]?.isFlowLine ? getBlockH(i + 2) : 0;
          requiredPx = h + Math.min(h1 + h2, 96);
        } else {
          requiredPx = h + Math.min(h1, 120);
        }
      }

      if (usedPx > 0 && usedPx + requiredPx > currentLimitPx) {
        startNextPage();
      }

      currentPage.push({
        id: blk.id,
        editSectionId: meta.editSectionId,
        dragGroup: meta.dragGroup,
        dragId: meta.dragId,
        node: blk.node
      });
      usedPx += h;
    }

    return allPages;
  }, [page1Node, flowBlocks, measuredHeights, measuredHeaderHeight]);

  const totalPages = pages.length;

  return (
    <div
      id={id}
      className="printable-document admin-multi-page-wrapper"
      style={{
        width: '794px',
        margin: '0 auto',
        background: 'transparent',
        padding: 0,
        boxShadow: 'none',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 18
      }}
    >
      {/* Hidden Measurement Sandbox (exact 694px inner content width) */}
      <div
        aria-hidden="true"
        className="no-print"
        style={{
          position: 'fixed',
          top: 0,
          left: -10000,
          width: 694,
          minWidth: 694,
          maxWidth: 694,
          visibility: 'hidden',
          pointerEvents: 'none',
          fontFamily: SIEMREAP_FONT,
          fontSize: 15.2,
          lineHeight: 1.78
        }}
      >
        <div ref={measureHeaderRef} style={{ display: 'flow-root' }}>
          {page1Node}
        </div>
        <div ref={measureContainerRef}>
          {flowBlocks.map((b) => (
            <div key={`m-${b.id}`} style={{ display: 'flow-root' }}>
              {b.node}
            </div>
          ))}
        </div>
      </div>

      {/* Rendered A4 Pages (Matches OfficialAdminReportDocument watermark crop — zero bottom footer strip) */}
      {pages.map((pageBlocks, idx) => {
        const pageNum = idx + 1;
        const isLastPage = pageNum === totalPages;

        return (
          <div
            key={pageNum}
            className={`admin-a4-page-sheet${isLastPage ? ' is-last-page' : ''}`}
            style={{
              position: 'relative',
              width: 794,
              minWidth: 794,
              maxWidth: 794,
              height: 1123,
              minHeight: 1123,
              maxHeight: 1123,
              background: '#ffffff',
              overflow: 'hidden',
              boxShadow: '0 10px 28px rgba(15, 23, 42, 0.16), 0 0 0 1px rgba(0, 0, 0, 0.06)',
              borderRadius: 2,
              boxSizing: 'border-box',
              fontFamily: SIEMREAP_FONT,
              fontSize: 15.2,
              lineHeight: 1.78,
              color: '#000000',
              margin: '0 auto',
              flexShrink: 0,
              WebkitPrintColorAdjust: 'exact',
              printColorAdjust: 'exact'
            }}
          >
            {/* Cropped Authentic Background Watermark (crops out the bottom address strip cleanly) */}
            <img
              src="/report-bg-pattern.jpg"
              alt=""
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: '-14%',
                top: '-9%',
                width: '128%',
                height: '118%',
                objectFit: 'fill',
                pointerEvents: 'none',
                userSelect: 'none',
                zIndex: 0
              }}
            />

            {/* Page Content Area */}
            <div
              style={{
                position: 'relative',
                zIndex: 1,
                padding: '36px 46px 42px 54px',
                width: '100%',
                height: '100%',
                boxSizing: 'border-box',
                overflow: 'hidden'
              }}
            >
              {renderBlocksWithEditZones(pageBlocks, {
                editMode,
                canEdit,
                activeSectionId: activeEditSection,
                onSelectSection: onSelectEditSection,
                sectionLabels: WELCOME_SPEECH_SECTION_LABELS,
                isMobile
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
});

export default OfficialWelcomeSpeechDocument;
