import React, { useMemo, useRef, useState, useEffect, useLayoutEffect } from 'react';
import KhmerRoyalDivider from './KhmerRoyalDivider';
import KhmerJustifiedText from './KhmerJustifiedText';
import KhmerJustifiedLine from './KhmerJustifiedLine';
import KhmerInlineFormatted from './KhmerInlineFormatted';
import ReportEditableZone, { renderBlocksWithEditZones } from './ReportEditableZone';
import {
  subscribeKhmerFontReady,
  getKhmerFontVersion,
  computeKhmerParagraphFlowLines
} from '../utils/khmerJustifyEngine';
import {
  WELCOME_SPEECH_SECTION_LABELS,
  parseStatRowColumns
} from '../utils/welcomeSpeechBuilder';

const SIEMREAP_FONT = "'Khmer OS Siemreap', 'Siemreap', 'Battambang', sans-serif";
const MOUL_FONT = "'Khmer OS Muol Light', 'Khmer OS Moul Light', 'Khmer OS Muol', 'Moul', serif";
const NAVY_HEADER_COLOR = '#002060';
const MAX_PAGE_CONTENT_PX = 1028;

// Authentic vector glyph outline of "ros" from the embedded TacteingA font in the original Zin PDF
const TACTEING_ROS_PATH =
  'M689 416Q785 416 864 460Q942 504 985 585Q987 588 979 594Q936 545 876 518Q816 490 751 490Q700 490 655 507Q607 522 542 563Q453 619 433 629Q369 661 316 661Q294 661 276 658Q258 655 235 646Q212 631 197 610Q182 588 182 563Q182 558 184 548Q193 523 207 505Q225 482 248 479Q257 482 288 506Q313 525 334 525Q389 525 450 498Q511 471 568 445Q637 416 689 416ZM767 514Q821 514 863 528Q904 542 939 576L939 585Q887 578 835 570Q815 570 795 576Q728 594 653 644Q588 692 523 739Q444 795 384 817Q335 833 282 833Q202 833 130 797Q57 760 0 695Q5 679 27 679Q36 679 46 680Q56 681 67 682Q71 682 76 682Q80 680 81 680Q96 680 131 669Q166 658 183 658Q198 658 209 663Q219 667 232 683Q244 698 267 706Q289 713 316 713Q330 713 346 712Q361 710 382 706Q436 689 508 638Q611 565 629 555Q702 514 767 514ZM879 605Q906 608 925 627Q940 643 951 671Q951 695 949 710Q946 725 935 736Q912 756 889 768Q865 779 839 779Q833 779 821 777Q769 769 742 725Q737 713 737 700Q737 686 742 674Q753 657 776 657Q781 658 784 658Q800 674 826 674Q836 674 845 671Q856 670 864 658Q872 643 875 637Q872 620 872 614Q872 608 879 605ZM829 543Q820 541 810 541Q799 541 794 541Q717 541 632 593Q405 733 387 737Q369 741 348 744Q327 747 314 747Q273 747 243 734Q212 721 190 690Q157 695 124 700Q89 707 64 723Q79 735 103 749Q119 758 175 783Q203 793 229 797Q254 801 280 801Q369 801 468 740Q553 681 639 621Q743 552 829 543ZM829 467Q803 455 774 449Q744 443 719 443Q648 443 553 484Q473 520 394 555Q365 564 336 564Q305 564 280 555Q254 545 233 525Q218 535 218 557Q218 563 219 569Q220 575 221 580Q229 595 242 606Q254 616 269 620Q278 621 287 622Q296 622 305 622Q375 622 459 579Q530 540 601 500Q687 456 754 456Q775 456 791 458Q807 460 829 467ZM924 702Q927 693 927 685Q927 672 921 660Q915 647 905 637Q905 652 893 668Q881 683 875 690Q862 703 839 707Q815 711 786 711Q804 745 848 745Q875 745 895 735Q914 725 924 702ZM1274 0L1286 0Q1327 39 1350 88Q1373 136 1373 193Q1373 223 1366 250Q1366 292 1330 364Q1293 436 1293 473Q1293 500 1304 525Q1347 474 1380 456Q1412 437 1444 437Q1462 437 1486 445Q1511 461 1527 485Q1543 508 1546 536Q1546 567 1536 588Q1525 608 1499 618Q1494 622 1483 622Q1472 622 1469 623Q1480 608 1485 601Q1494 587 1494 576Q1494 566 1486 558Q1456 527 1411 527Q1401 527 1383 531Q1341 555 1321 601Q1301 646 1301 699Q1301 720 1304 741L1318 748Q1348 741 1443 714Q1576 676 1659 676Q1665 668 1665 655Q1665 638 1652 624Q1638 609 1621 606Q1616 606 1611 601Q1614 591 1643 587Q1671 583 1671 565L1669 553L1616 510Q1617 500 1643 493Q1669 486 1669 477Q1669 469 1654 455Q1651 439 1628 436Q1605 432 1607 416Q1632 409 1645 405Q1671 396 1671 382Q1671 373 1659 358Q1594 284 1594 190Q1594 131 1621 72Q1641 39 1652 24Q1663 8 1676 0Q1719 45 1743 96Q1767 146 1767 202Q1767 215 1767 228Q1764 240 1763 245Q1749 286 1743 301Q1722 352 1694 390Q1696 402 1696 410Q1696 421 1693 444Q1690 467 1690 478Q1690 493 1693 501Q1695 508 1703 515Q1727 482 1741 466Q1766 437 1794 437Q1802 437 1806 438Q1828 438 1852 457Q1868 470 1886 493Q1887 503 1889 512Q1890 520 1890 532Q1890 561 1881 584Q1871 606 1849 623L1843 623Q1840 602 1838 581Q1833 558 1815 551Q1796 543 1781 543Q1755 543 1733 560Q1710 576 1698 601Q1698 612 1694 629Q1690 646 1690 655Q1690 660 1692 666Q1693 672 1694 676Q1707 692 1741 695Q1774 698 1784 705Q1817 726 1850 746Q1886 773 1886 813Q1878 815 1874 815Q1859 815 1840 801Q1794 767 1780 765Q1752 753 1720 753Q1690 753 1582 791Q1531 809 1496 809Q1453 820 1411 827Q1369 833 1325 833Q1268 833 1224 821Q1180 809 1145 782Q1110 754 1088 720Q1065 685 1058 645Q1058 587 1069 547Q1079 507 1113 476Q1131 466 1149 455Q1163 449 1174 450Q1170 467 1153 483Q1110 523 1106 536Q1096 556 1096 581Q1096 602 1102 629Q1105 643 1109 657Q1135 698 1167 722Q1205 751 1244 751Q1255 751 1269 748Q1278 744 1278 738Q1278 733 1272 725Q1265 716 1263 714Q1260 712 1241 703Q1221 693 1217 683L1264 671Q1266 653 1255 633Q1244 613 1226 606L1217 606Q1219 593 1236 593L1250 593Q1269 593 1274 580L1221 525Q1240 519 1251 516Q1262 513 1269 505Q1259 491 1250 476Q1239 462 1221 455Q1225 449 1248 445Q1271 440 1274 426Q1276 411 1276 407Q1276 388 1264 369Q1245 339 1226 308Q1213 284 1207 256Q1201 228 1201 200Q1201 148 1221 97Q1240 45 1274 0ZM1691 308Q1693 310 1696 311Q1700 300 1700 261Q1700 215 1696 169Q1692 123 1686 123Q1684 123 1681 130Q1672 160 1672 196Q1672 227 1677 255Q1681 282 1691 308ZM1304 336Q1306 342 1310 342Q1315 342 1315 311Q1315 261 1306 194Q1296 126 1287 126Q1285 126 1282 137Q1278 148 1276 167Q1274 185 1274 202Q1274 237 1282 272Q1289 306 1304 336ZM2312 421Q2357 432 2414 454Q2497 487 2580 519Q2594 522 2599 523Q2603 524 2614 524Q2647 524 2674 509Q2700 494 2722 466Q2740 466 2756 476Q2772 486 2779 500Q2786 513 2791 529Q2796 545 2796 560Q2796 577 2789 590Q2771 628 2730 642Q2713 648 2654 655Q2582 655 2498 614Q2427 575 2356 536Q2271 494 2203 494Q2176 494 2155 498Q2096 512 2053 534Q2000 560 1966 600Q1959 597 1959 592Q1959 588 1964 581Q1969 573 1969 570Q2011 494 2085 455Q2159 416 2248 416Q2259 416 2269 417Q2279 417 2312 421ZM2155 522Q2162 522 2171 522Q2179 521 2182 521Q2259 521 2345 568Q2417 613 2490 657Q2576 705 2648 705Q2685 705 2726 693Q2743 674 2767 662Q2790 649 2815 649Q2823 649 2831 649Q2839 652 2842 653Q2854 661 2872 664Q2890 667 2908 667L2940 667Q2957 667 2968 669Q2978 670 2989 674L2987 686Q2930 756 2852 795Q2773 833 2685 833Q2635 833 2589 820Q2520 806 2428 743Q2351 691 2274 638Q2182 584 2104 584Q2067 584 2025 596Q2017 600 2010 597Q2002 593 1998 590Q2022 558 2068 542Q2095 532 2155 522ZM2064 617Q2068 624 2070 640Q2072 656 2076 662Q2093 686 2124 686Q2134 686 2145 683Q2156 674 2164 670Q2172 666 2182 666Q2190 666 2198 671Q2216 686 2216 710Q2216 721 2214 727Q2207 748 2187 764Q2182 768 2148 788Q2089 788 2068 783Q2025 773 2005 736Q1995 716 1995 693Q1995 680 2001 664Q2006 648 2024 636Q2042 623 2064 617ZM2679 743Q2672 744 2663 744Q2654 744 2650 744Q2577 744 2497 702Q2489 698 2360 618Q2275 565 2212 552Q2192 549 2168 549Q2145 549 2124 552Q2206 552 2294 604Q2370 657 2446 709Q2538 772 2610 786Q2654 797 2695 797Q2827 797 2916 710Q2863 692 2794 680Q2781 709 2745 725Q2720 736 2679 743ZM2458 514Q2410 483 2351 463Q2292 443 2237 443Q2178 443 2129 466Q2167 457 2201 457Q2268 457 2344 493Q2409 529 2475 564Q2555 606 2615 615Q2635 618 2657 618Q2691 618 2716 609Q2741 600 2755 576Q2758 565 2758 554Q2758 527 2741 510L2720 534Q2681 563 2627 563Q2589 563 2539 547Q2502 535 2458 514ZM2083 710Q2069 704 2055 684Q2045 669 2035 653L2023 676Q2017 714 2050 743Q2076 757 2104 757Q2117 757 2124 755Q2147 745 2150 743Q2165 733 2165 719Q2154 722 2143 722Q2130 722 2112 717Q2093 712 2083 710Z';

function TacteingRosFlourish({ width = 76, height = 21, color = '#000000' }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', marginTop: 2, marginBottom: 4 }}>
      <svg
        width={width}
        height={height}
        viewBox="0 0 2989 833"
        preserveAspectRatio="xMidYMid meet"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="ros"
      >
        <path d={TACTEING_ROS_PATH} fill={color} fillRule="nonzero" />
      </svg>
    </div>
  );
}

/**
 * Authentic Wingdings 3D shaded arrowhead bullet (`➢`)
 */
export function ThreeDArrowBullet() {
  return (
    <svg
      width="13.5"
      height="13.5"
      viewBox="0 0 16 16"
      aria-hidden="true"
      style={{ display: 'inline-block', verticalAlign: '-1.5px', flexShrink: 0 }}
    >
      <polygon points="1,2 15,8 4.6,8" fill="#ffffff" stroke="#000000" strokeWidth="1.05" strokeLinejoin="miter" />
      <polygon points="4.6,8 15,8 1,14" fill="#000000" stroke="#000000" strokeWidth="1.05" strokeLinejoin="miter" />
    </svg>
  );
}

/**
 * Authentic Wingdings Checkmark bullet (`✓`) matching Pages 3 & 4 of the Zin PDF
 */
export function WingdingsCheckBullet() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      aria-hidden="true"
      style={{ display: 'inline-block', verticalAlign: '-1.5px', flexShrink: 0 }}
    >
      <path
        d="M2.2 8.9 C3.2 9.4 4.1 11.2 4.8 13.1 C7.3 8.8 10.6 4.7 14.2 1.8 L14.6 2.3 C11.2 5.7 8.1 10.1 5.3 14.6 L4.5 14.6 C3.7 12.4 2.7 10.5 1.4 9.7 Z"
        fill="#000000"
      />
    </svg>
  );
}

/**
 * Authentic Wingdings 4-Diamond bullet (`❖`) matching Page 3 of the Zin PDF
 */
export function FourDiamondBullet() {
  return (
    <svg
      width="13.5"
      height="13.5"
      viewBox="0 0 16 16"
      aria-hidden="true"
      style={{ display: 'inline-block', verticalAlign: '-1.5px', flexShrink: 0 }}
    >
      <polygon points="8,0.8 11,3.8 8,6.8 5,3.8" fill="#000000" />
      <polygon points="12.2,5 15.2,8 12.2,11 9.2,8" fill="#000000" />
      <polygon points="8,9.2 11,12.2 8,15.2 5,12.2" fill="#000000" />
      <polygon points="3.8,5 6.8,8 3.8,11 0.8,8" fill="#000000" />
    </svg>
  );
}

function mapWelcomeBlockMeta(blockId = '') {
  const id = String(blockId || '');
  if (id.startsWith('wel-sal-') || id.startsWith('wel-open-')) {
    return { editSectionId: 'welcome_salutations', dragGroup: null, dragId: null };
  }
  if (id === 'wel-bg-head' || id.startsWith('wel-bg-') || id === 'wel-trained-sum') {
    return { editSectionId: 'welcome_background', dragGroup: null, dragId: null };
  }
  if (
    id === 'wel-trans-sal' ||
    id.startsWith('wel-trans-intro-') ||
    id === 'wel-sec1-head' ||
    id.startsWith('wel-staff-')
  ) {
    return { editSectionId: 'welcome_stats_staff', dragGroup: null, dragId: null };
  }
  if (id.startsWith('wel-student-')) {
    return { editSectionId: 'welcome_stats_students', dragGroup: null, dragId: null };
  }
  if (
    id === 'wel-sec2-head' ||
    id.startsWith('wel-ach-') ||
    id === 'wel-sec3-head' ||
    id === 'wel-sec3-intro' ||
    id.startsWith('wel-purp-')
  ) {
    return { editSectionId: 'welcome_achievements', dragGroup: null, dragId: null };
  }
  if (id.startsWith('wel-conc-') || id === 'wel-final-thanks') {
    return { editSectionId: 'welcome_conclusion', dragGroup: null, dragId: null };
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

/**
 * OfficialWelcomeSpeechDocument: Authentic A4 Replica of `5_6073319442874379226.pdf` (របាយការណ៍ស្វាគមន៍)
 * with Word-Style Natural Line-by-Line A4 Pagination (Rule 14 — zero big empty bottom gaps!)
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
  const [measuredHeaderHeight, setMeasuredHeaderHeight] = useState(395);
  const [fontVersion, setFontVersion] = useState(() => getKhmerFontVersion());

  useEffect(() => subscribeKhmerFontReady(setFontVersion), []);

  const { page1Node, flowBlocks } = useMemo(() => {
    if (!welcomeModel || fontVersion < 0) return { page1Node: null, flowBlocks: [] };

    const subtitleLines = Array.isArray(welcomeModel.eventSubtitleLines)
      ? welcomeModel.eventSubtitleLines
      : [];

    const p1TopHeader = (
      <ReportEditableZone
        editMode={editMode}
        canEdit={canEdit}
        sectionId="welcome_header"
        label={WELCOME_SPEECH_SECTION_LABELS.welcome_header}
        activeSectionId={activeEditSection}
        onSelectSection={onSelectEditSection}
      >
        {/* 1. Top Centered Kingdom & Motto (Navy Blue #002060, subtly offset right per PDF x=229..427pt) */}
        <div
          style={{
            textAlign: 'center',
            color: NAVY_HEADER_COLOR,
            paddingLeft: 26,
            marginBottom: 0
          }}
        >
          <div style={{ fontFamily: MOUL_FONT, fontSize: 17.5, lineHeight: 1.55, marginBottom: 4 }}>
            ព្រះរាជាណាចក្រកម្ពុជា
          </div>
          <div style={{ fontFamily: MOUL_FONT, fontSize: 17.5, lineHeight: 1.55, marginBottom: 2 }}>
            ជាតិ{'\u00A0\u00A0'}សាសនា{'\u00A0\u00A0'}ព្រះមហាក្សត្រ
          </div>
          <KhmerRoyalDivider width={114} height={8} color={NAVY_HEADER_COLOR} />
        </div>

        {/* 2. Left Monastic School Header with Red Stamp Logo aligned cleanly below ព្រះរាជាណាចក្រកម្ពុជា */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-start',
            position: 'relative',
            marginTop: -48,
            marginBottom: 4
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              color: NAVY_HEADER_COLOR,
              width: 272,
              marginLeft: -12
            }}
          >
            <div style={{ width: '100%', display: 'flex', justifyContent: 'center', marginBottom: 4 }}>
              <img
                src="/logo-red.png"
                alt="Logo"
                style={{
                  width: 70,
                  height: 86,
                  objectFit: 'contain'
                }}
              />
            </div>
            <div
              style={{
                width: '100%',
                fontFamily: MOUL_FONT,
                fontSize: 13.6,
                lineHeight: 1.75,
                whiteSpace: 'nowrap',
                textAlign: 'center',
                marginBottom: 2
              }}
            >
              មន្ទីរធម្មការ និងសាសនា ខេត្តកំពង់ចាម
            </div>
            <div
              style={{
                width: '100%',
                fontFamily: MOUL_FONT,
                fontSize: 13.6,
                lineHeight: 1.75,
                whiteSpace: 'nowrap',
                textAlign: 'center',
                marginBottom: 2
              }}
            >
              ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង
            </div>
            <div
              style={{
                width: '100%',
                fontFamily: MOUL_FONT,
                fontSize: 13.6,
                lineHeight: 1.75,
                whiteSpace: 'nowrap',
                textAlign: 'center'
              }}
            >
              ក្រុងកំពង់ចាម
            </div>
          </div>
        </div>

        {/* 3. Centered Document Title + 4-Line Event Subtitle + Event Date + Tacteing ros Flourish */}
        <div
          style={{
            textAlign: 'center',
            color: NAVY_HEADER_COLOR,
            marginTop: -10,
            marginBottom: 8
          }}
        >
          <div
            style={{
              fontFamily: MOUL_FONT,
              fontSize: 15.8,
              lineHeight: 1.78,
              marginBottom: 1
            }}
          >
            {normalizeSingleSpaces(welcomeModel.welcomeTitle || 'របាយការណ៍ស្វាគមន៍')}
          </div>

          {subtitleLines.map((ln, idx) => (
            <div
              key={`sub-${idx}`}
              style={{
                fontFamily: MOUL_FONT,
                fontSize: idx === 0 ? 15.5 : 14.3,
                lineHeight: 1.76
              }}
            >
              {ln}
            </div>
          ))}

          {welcomeModel.eventDateLine && (
            <div
              style={{
                fontFamily: SIEMREAP_FONT,
                fontSize: 15.2,
                lineHeight: 1.76,
                color: NAVY_HEADER_COLOR,
                marginTop: 1
              }}
            >
              {welcomeModel.eventDateLine}
            </div>
          )}

          <TacteingRosFlourish width={78} height={22} color="#000000" />
        </div>
      </ReportEditableZone>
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
      {
        idPrefix,
        maxWidthPx = 650,
        containerPaddingLeft = 0,
        firstLineIndent = 0,
        fontSize = 15.2,
        lineHeight = 2.02,
        fontFamily = SIEMREAP_FONT,
        paragraphMarginBottom = 6
      }
    ) => {
      const lineItems = computeKhmerParagraphFlowLines({
        paragraphs,
        idPrefix,
        maxWidthPx,
        firstLineIndent,
        fontSize,
        lineHeight,
        fontFamily,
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
                fontSize={fontSize}
                lineHeight={lineHeight}
                fontFamily={fontFamily}
                moulFontFamily={MOUL_FONT}
              />
            )
          });
        }
      });
    };

    const pushBulletFlowLines = (
      rawLine,
      {
        idPrefix,
        paddingLeft = 70,
        bulletWidth = 24,
        maxWidthPx = 556,
        fontSize = 15.2,
        lineHeight = 2.02,
        bulletNode = null,
        itemMarginBottom = 4
      }
    ) => {
      const line = preserveLineSpaces(rawLine);
      if (!line.trim()) return;
      const lineItems = computeKhmerParagraphFlowLines({
        paragraphs: [line],
        idPrefix,
        maxWidthPx,
        firstLineIndent: 0,
        fontSize,
        lineHeight,
        fontFamily: SIEMREAP_FONT,
        moulFontFamily: MOUL_FONT,
        paragraphMarginBottom: itemMarginBottom,
        blankLineHeightPx: 20
      });
      let visualLineIdx = 0;
      lineItems.forEach((item) => {
        if (item.kind === 'blank') return;
        const isFirstLine = visualLineIdx === 0;
        visualLineIdx += 1;
        blocks.push({
          id: item.id,
          isFlowLine: true,
          estPx: item.estPx,
          node: isFirstLine ? (
            <div
              key={item.id}
              style={{
                paddingLeft,
                display: 'flex',
                alignItems: 'baseline',
                marginBottom: item.marginBottom || 0,
                lineHeight
              }}
            >
              <span
                style={{
                  width: bulletWidth,
                  flexShrink: 0,
                  display: 'inline-flex',
                  alignItems: 'center'
                }}
              >
                {bulletNode}
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <KhmerJustifiedLine
                  line={item.line}
                  spaceW={item.spaceW}
                  leftIndent={0}
                  containerPaddingLeft={0}
                  marginBottom={0}
                  fontSize={fontSize}
                  lineHeight={lineHeight}
                  fontFamily={SIEMREAP_FONT}
                  moulFontFamily={MOUL_FONT}
                />
              </div>
            </div>
          ) : (
            <KhmerJustifiedLine
              key={item.id}
              line={item.line}
              spaceW={item.spaceW}
              leftIndent={0}
              containerPaddingLeft={paddingLeft + bulletWidth}
              marginBottom={item.marginBottom}
              fontSize={fontSize}
              lineHeight={lineHeight}
              fontFamily={SIEMREAP_FONT}
              moulFontFamily={MOUL_FONT}
            />
          )
        });
      });
    };

    // 4. Salutation lines with 3D shaded arrowhead (`➢`) flowing line-by-line
    (welcomeModel.salutationLines || []).forEach((rawLine, idx) => {
      pushBulletFlowLines(rawLine, {
        idPrefix: `wel-sal-${idx}`,
        paddingLeft: 36,
        bulletWidth: 24,
        maxWidthPx: 590,
        fontSize: 15.2,
        lineHeight: 2.02,
        bulletNode: <ThreeDArrowBullet />,
        itemMarginBottom: 4
      });
    });

    // 5. Opening Welcome Paragraph (natural Word-style line-by-line flow across A4 pages)
    if (welcomeModel.openingWelcomeParagraph && welcomeModel.openingWelcomeParagraph.trim()) {
      pushParagraphFlowLines([welcomeModel.openingWelcomeParagraph], {
        idPrefix: 'wel-open',
        maxWidthPx: 650,
        firstLineIndent: 36,
        fontSize: 15.2,
        lineHeight: 2.02,
        fontFamily: SIEMREAP_FONT,
        paragraphMarginBottom: 12
      });
    }

    // 6. Background Section (2-line Moul Heading + 3 Siemreap Paragraphs)
    const bgHeadLines = String(welcomeModel.backgroundHeading || '')
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (bgHeadLines.length > 0) {
      blocks.push({
        id: 'wel-bg-head',
        isHeading: true,
        estPx: bgHeadLines.length * 30 + 12,
        node: (
          <div
            key="wel-bg-head"
            style={{
              paddingLeft: 44,
              paddingTop: 6,
              marginBottom: 10,
              fontFamily: MOUL_FONT,
              fontSize: 14.3,
              lineHeight: 1.98,
              color: '#000000'
            }}
          >
            {bgHeadLines.map((ln, idx) => (
              <div key={idx}>{ln}</div>
            ))}
          </div>
        )
      });
    }

    pushParagraphFlowLines(welcomeModel.backgroundParagraphs || [], {
      idPrefix: 'wel-bg',
      maxWidthPx: 650,
      firstLineIndent: 0,
      fontSize: 14.1,
      lineHeight: 1.84,
      fontFamily: SIEMREAP_FONT,
      paragraphMarginBottom: 4
    });

    // 7. 16-year trained total: `✓ បណ្តុះបណ្តាលសមណៈសិស្សរយៈពេល១៦ឆ្នាំនេះ សរុបរួមមានចំនួន ១,៣៣០ អង្គ/នាក់។`
    if (welcomeModel.trainedStudentsSummaryLine && welcomeModel.trainedStudentsSummaryLine.trim()) {
      const trainedRaw = welcomeModel.trainedStudentsSummaryLine;
      const trainedMatch = trainedRaw.match(/^(.*?)([០-៩0-9]+[\s,]+[០-៩0-9]+)(.*)$/);
      blocks.push({
        id: 'wel-trained-sum',
        estPx: 36,
        node: (
          <div
            key="wel-trained-sum"
            style={{
              paddingLeft: 70,
              display: 'flex',
              alignItems: 'baseline',
              marginTop: 2,
              marginBottom: 6,
              lineHeight: 2.02,
              fontSize: 15.2,
              fontFamily: SIEMREAP_FONT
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
              <WingdingsCheckBullet />
            </span>
            {trainedMatch ? (
              <div style={{ flex: 1, minWidth: 0, maxWidth: 556, lineHeight: 2.02 }}>
                <span>{trainedMatch[1]}</span>
                <span style={{ fontSize: 17.6 }}>{trainedMatch[2]}</span>
                <span>{trainedMatch[3]}</span>
              </div>
            ) : (
              <KhmerJustifiedText
                text={trainedRaw}
                maxWidthPx={556}
                fontFamily={SIEMREAP_FONT}
                moulFontFamily={MOUL_FONT}
                fontSize={15.2}
                lineHeight={2.02}
                style={{ flex: 1, minWidth: 0 }}
              />
            )}
          </div>
        )
      });
    }

    // 8. Transition Salutation & Intro on Page 3
    if (welcomeModel.reportTransitionSalutation && welcomeModel.reportTransitionSalutation.trim()) {
      blocks.push({
        id: 'wel-trans-sal',
        isHeading: true,
        estPx: 34,
        node: (
          <div
            key="wel-trans-sal"
            style={{
              paddingLeft: 44,
              fontFamily: MOUL_FONT,
              fontSize: 14.3,
              lineHeight: 1.98,
              marginBottom: 2
            }}
          >
            {welcomeModel.reportTransitionSalutation}
          </div>
        )
      });
    }

    if (welcomeModel.reportTransitionIntro && welcomeModel.reportTransitionIntro.trim()) {
      const introParts = String(welcomeModel.reportTransitionIntro)
        .split(/\r?\n/)
        .filter((s) => s.trim().length > 0);
      pushParagraphFlowLines(introParts, {
        idPrefix: 'wel-trans-intro',
        maxWidthPx: 650,
        firstLineIndent: 0,
        fontSize: 15.2,
        lineHeight: 2.02,
        fontFamily: SIEMREAP_FONT,
        paragraphMarginBottom: 10
      });
    }

    // 9. Section 1: `១.ស្ថានភាពបុគ្គលិក និងសមណៈសិស្ស/សិស្ស` (with 2-column tab-aligned rows)
    blocks.push({
      id: 'wel-sec1-head',
      isHeading: true,
      estPx: 36,
      node: (
        <div
          key="wel-sec1-head"
          style={{
            paddingLeft: 44,
            fontFamily: SIEMREAP_FONT,
            fontWeight: 700,
            fontSize: 15.2,
            lineHeight: 1.98,
            marginBottom: 2
          }}
        >
          {welcomeModel.section1Heading || '១.ស្ថានភាពបុគ្គលិក និងសមណៈសិស្ស/សិស្ស'}
        </div>
      )
    });

    const renderTwoColumnStatRow = (key, rawLine) => {
      const { isDiamond, leftText, rightText } = parseStatRowColumns(rawLine);
      return (
        <div
          key={key}
          style={{
            paddingLeft: 70,
            display: 'flex',
            alignItems: 'baseline',
            lineHeight: 2.02,
            fontSize: 15.2,
            fontFamily: SIEMREAP_FONT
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
            {isDiamond ? <FourDiamondBullet /> : <WingdingsCheckBullet />}
          </span>
          {rightText ? (
            <div style={{ display: 'flex', alignItems: 'baseline', flex: 1, minWidth: 0 }}>
              <span style={{ width: 238, flexShrink: 0 }}>
                <KhmerInlineFormatted text={leftText} />
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <KhmerInlineFormatted text={rightText} />
              </span>
            </div>
          ) : (
            <div style={{ flex: 1, minWidth: 0 }}>
              <KhmerInlineFormatted text={leftText} />
            </div>
          )}
        </div>
      );
    };

    (welcomeModel.staffStatLines || []).forEach((rawLine, idx) => {
      if (!String(rawLine || '').trim()) return;
      blocks.push({
        id: `wel-staff-${idx}`,
        estPx: 32,
        node: renderTwoColumnStatRow(`wel-staff-${idx}`, rawLine)
      });
    });

    (welcomeModel.studentStatLines || []).forEach((rawLine, idx) => {
      if (!String(rawLine || '').trim()) return;
      blocks.push({
        id: `wel-student-${idx}`,
        estPx: 32,
        node: renderTwoColumnStatRow(`wel-student-${idx}`, rawLine)
      });
    });

    // 10. Section 2: `២.លទ្ធផលសិក្សា និងស្នាដៃលេចធ្លោ` (line-by-line natural A4 flow)
    blocks.push({
      id: 'wel-sec2-head',
      isHeading: true,
      estPx: 36,
      node: (
        <div
          key="wel-sec2-head"
          style={{
            paddingLeft: 44,
            fontFamily: SIEMREAP_FONT,
            fontWeight: 700,
            fontSize: 15.2,
            lineHeight: 1.98,
            marginTop: 2,
            marginBottom: 2
          }}
        >
          {welcomeModel.section2Heading || '២.លទ្ធផលសិក្សា និងស្នាដៃលេចធ្លោ'}
        </div>
      )
    });

    (welcomeModel.achievementLines || []).forEach((rawLine, idx) => {
      pushBulletFlowLines(rawLine, {
        idPrefix: `wel-ach-${idx}`,
        paddingLeft: 70,
        bulletWidth: 24,
        maxWidthPx: 556,
        fontSize: 15.2,
        lineHeight: 2.02,
        bulletNode: <WingdingsCheckBullet />,
        itemMarginBottom: 4
      });
    });

    // 11. Section 3: `៣.គោលបំណងនៃកម្មវិធីនាថ្ងៃនេះ`
    blocks.push({
      id: 'wel-sec3-head',
      isHeading: true,
      estPx: 36,
      node: (
        <div
          key="wel-sec3-head"
          style={{
            paddingLeft: 44,
            fontFamily: SIEMREAP_FONT,
            fontWeight: 700,
            fontSize: 15.2,
            lineHeight: 1.98,
            marginTop: 2,
            marginBottom: 2
          }}
        >
          {welcomeModel.section3Heading || '៣.គោលបំណងនៃកម្មវិធីនាថ្ងៃនេះ'}
        </div>
      )
    });

    if (welcomeModel.section3Intro && welcomeModel.section3Intro.trim()) {
      blocks.push({
        id: 'wel-sec3-intro',
        estPx: 32,
        node: (
          <div
            key="wel-sec3-intro"
            style={{
              paddingLeft: 44,
              fontFamily: SIEMREAP_FONT,
              fontSize: 15.2,
              lineHeight: 2.02,
              marginBottom: 2
            }}
          >
            <KhmerInlineFormatted text={welcomeModel.section3Intro} />
          </div>
        )
      });
    }

    (welcomeModel.purposeLines || []).forEach((rawLine, idx) => {
      pushBulletFlowLines(rawLine, {
        idPrefix: `wel-purp-${idx}`,
        paddingLeft: 70,
        bulletWidth: 24,
        maxWidthPx: 556,
        fontSize: 15.2,
        lineHeight: 2.02,
        bulletNode: <WingdingsCheckBullet />,
        itemMarginBottom: 4
      });
    });

    // 12. Closing Paragraphs & Final Right-Aligned Italic Moul Sign-Off on Page 4
    const concParas = welcomeModel.conclusionParagraphs || [];
    concParas.forEach((rawP, pIdx) => {
      if (!String(rawP || '').trim()) return;
      // In the Zin PDF Page 4:
      // - Closing block starts with "ជាថ្មីម្តងទៀត..." (indented 1 line, gap 10px) then "ណៈសិស្ស/សិស្ស..." (flush left, gap 14px)
      // - Final blessing paragraph ("ជាទីបញ្ចប់...") has ALL lines indented at containerPaddingLeft=44px!
      const isLastClosingBlock =
        pIdx === concParas.length - 1 && concParas.length >= 2 && !/^ {4,}/.test(rawP);
      pushParagraphFlowLines([rawP], {
        idPrefix: `wel-conc-${pIdx}`,
        maxWidthPx: isLastClosingBlock ? 606 : 650,
        containerPaddingLeft: isLastClosingBlock ? 44 : 0,
        firstLineIndent: 0,
        fontSize: 15.2,
        lineHeight: 2.02,
        fontFamily: SIEMREAP_FONT,
        paragraphMarginBottom: isLastClosingBlock ? 6 : 11
      });
    });

    if (welcomeModel.finalThanksLine && welcomeModel.finalThanksLine.trim()) {
      blocks.push({
        id: 'wel-final-thanks',
        estPx: 42,
        node: (
          <div
            key="wel-final-thanks"
            style={{
              textAlign: 'right',
              fontFamily: MOUL_FONT,
              fontStyle: 'italic',
              fontSize: 15.2,
              lineHeight: 2.0,
              paddingRight: 4,
              marginTop: 4
            }}
          >
            {welcomeModel.finalThanksLine}
          </div>
        )
      });
    }

    return { page1Node: p1Node, flowBlocks: blocks };
  }, [welcomeModel, editMode, canEdit, activeEditSection, onSelectEditSection, fontVersion]);

  // Measure actual rendered DOM pixel heights inside the 640px content box
  useLayoutEffect(() => {
    const el = measureContainerRef.current;
    if (!el || !flowBlocks.length) return;

    const measureNow = () => {
      if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('print').matches) return;
      const children = Array.from(el.children);
      if (children.length !== flowBlocks.length) return;
      const elRect = el.getBoundingClientRect();
      if (el.offsetWidth <= 0 || elRect.width <= 0) return;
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
        const hdrH = Math.max(240, getH(measureHeaderRef.current));
        setMeasuredHeaderHeight((prev) => (Math.abs(prev - hdrH) > 0.5 ? hdrH : prev));
      }
    };

    measureNow();
    if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
      document.fonts.ready.then(measureNow).catch(() => {});
    }
  }, [flowBlocks, fontVersion]);

  // Paginate blocks across A4 pages
  const pages = useMemo(() => {
    if (!page1Node) return [];

    const firstPageAvailablePx = Math.max(240, MAX_PAGE_CONTENT_PX - measuredHeaderHeight - 6);
    const allPages = [[{ id: '__p1_header__', node: page1Node }]];
    let currentPage = allPages[0];
    let usedPx = 0;
    let currentLimitPx = firstPageAvailablePx;

    const getBlockH = (idx) => {
      const blk = flowBlocks[idx];
      if (measuredHeights && measuredHeights[idx] > 0) {
        return blk?.isFlowLine ? measuredHeights[idx] : measuredHeights[idx] + 2;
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
          requiredPx = h + Math.min(h1 + h2, 92);
        } else {
          requiredPx = h + Math.min(h1, 110);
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
      className="admin-multi-page-wrapper"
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
      {/* Hidden Measurement Sandbox (exact 650px inner content width matching 794px - 72px*2 padding) */}
      <div
        aria-hidden="true"
        className="admin-a4-measure-probe"
        style={{
          position: 'fixed',
          top: 0,
          left: -10000,
          width: 650,
          minWidth: 650,
          maxWidth: 650,
          visibility: 'hidden',
          pointerEvents: 'none',
          fontFamily: SIEMREAP_FONT,
          fontSize: 15.2,
          lineHeight: 2.02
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

      {/* Rendered Pure-White A4 Pages (100% faithful to 5_6073319442874379226.pdf) */}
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
              lineHeight: 2.02,
              color: '#000000',
              margin: '0 auto',
              flexShrink: 0,
              WebkitPrintColorAdjust: 'exact',
              printColorAdjust: 'exact'
            }}
          >
            {/* Page Content Area (48px top / 46px bottom / 72px left-right -> 650×1029px usable A4 content box) */}
            <div
              style={{
                position: 'relative',
                zIndex: 1,
                padding: '48px 72px 46px 72px',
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
