// Styled OpenXML (.xlsx) Excel Exporter matching the Official A4 Documents in the App
import {
  toKhmerDigits,
  formatKhmerCurrency,
  formatMoney,
  sumByCurrency,
  combineCurrencyTotals,
  formatCurrencyTotals,
  formatExpenseTotals,
  isFinanceDeficit,
  normalizeRecordDateStr,
  sortRecordsByDateAsc
} from './khmerNumerals.js';
import { getMonthEndReportDates } from './khmerCalendar.js';
import { buildFinanceSummaryModel } from './financeSummaryBuilder.js';
import { buildZipArchive, escapeXml, triggerBlobDownload, loadOfficialLogoBytes, loadRedOfficialLogoBytes } from './openXmlZip.js';
import { stripInlineFormatMarkers } from './khmerJustifyEngine.js';

const FONT_XL_MOUL = 'Khmer OS Muol Light';
const FONT_XL_SIEMREAP = 'Khmer OS Siemreap';
const FONT_XL_BATTAMBANG = 'Khmer OS Battambang';
const FONT_XL_ROMAN = 'Times New Roman';

// Authentic vector glyph outlines matching KhmerRoyalDivider.jsx ("3", mirrored symmetric) & OfficialWelcomeSpeechDocument.jsx ("ros")
const TACTEING_CHAR_3_PATH =
  'M918 7Q928 6 933 6Q946 6 952 16L944 40Q904 44 850 44L838 44Q820 44 801.5 44Q783 44 765 43L755 43Q775 39 794.5 38Q814 37 841 37Q857 37 873.5 37.5Q890 38 907 38Q909 34 910 22Q911 10 918 7ZM723 29Q727 23 732 23Q738 23 741.5 30.5Q745 38 742 44Q735 51 725 49Q723 48 723 29ZM1033 28L1054 55Q1057 71 1045 85.5Q1033 100 1018 103Q1003 106 988 88Q978 77 973 75Q930 71 870.5 69Q811 67 753 67Q712 67 670.5 67.5Q629 68 588 68Q585 80 576.5 83.5Q568 87 553 87L538 67L0 67L0 61L540 61Q548 42 567 42Q575 42 581 48Q579 54 584.5 59.5Q590 65 595 63L942 59Q961 64 981.5 42.5Q1002 21 1013 21Q1022 21 1033 28ZM674 42Q674 31 686 31Q695 31 699 38Q701 42 698 45Q695 48 692 51Q679 53 674 42ZM680 78Q698 74 696 88Q698 96 686 101Q679 97 675 96ZM731 78Q735 76 747 88Q747 100 740 104L723 97ZM938 88L953 100Q950 108 948 114Q946 120 938 122Q924 126 913.5 116Q903 106 908 93L756 87Q785 87 813 86Q841 85 870 84Q907 84 938 88ZM1144 33L1185 4Q1213 8 1223 11Q1244 18 1249 37Q1273 2 1318 2Q1331 2 1343 5L1353 12Q1342 23 1335 30Q1320 44 1324 56Q1321 47 1309.5 40Q1298 33 1286 33Q1280 33 1270 37Q1259 48 1259 59Q1259 63 1263 71Q1273 84 1292 84Q1301 84 1308 80L1317 70L1359 110Q1341 115 1330.5 117Q1320 119 1307 119Q1289 119 1277 111L1258 85Q1246 96 1235 107Q1222 117 1207 119Q1185 119 1180 118Q1156 113 1144 89Q1127 122 1081 122Q1062 122 1048 115L1043 112Q1053 102 1064 90Q1075 78 1073 65Q1078 74 1087.5 81Q1097 88 1107 88Q1117 88 1124 81Q1127 76 1131 70Q1135 64 1135 59Q1135 51 1127 47Q1116 36 1102 36Q1095 36 1090 38.5Q1085 41 1082.5 49Q1080 57 1073 55Q1074 42 1063.5 29Q1053 16 1042 14Q1055 8 1065 5.5Q1075 3 1087 3Q1097 3 1106 6ZM1241 48Q1233 17 1194 17Q1161 17 1151 43Q1150 48 1150 58Q1150 75 1154.5 86.5Q1159 98 1174 104Q1189 110 1202 110Q1211 110 1218 106.5Q1225 103 1229.5 93Q1234 83 1238.5 74.5Q1243 66 1243 59Q1243 56 1241 48ZM1182 38Q1192 38 1203 38Q1221 38 1223 53Q1226 79 1207 86Q1184 89 1173 73Q1172 67 1173 56.5Q1174 46 1182 38ZM1482 7Q1489 10 1490 22Q1491 34 1493 38Q1510 38 1526.5 37.5Q1543 37 1559 37Q1586 37 1605.5 38Q1625 39 1645 43L1635 43Q1617 44 1598.5 44Q1580 44 1562 44L1550 44Q1496 44 1456 40L1448 16Q1454 6 1467 6Q1472 6 1482 7ZM1677 29Q1677 48 1675 49Q1665 51 1658 44Q1655 38 1658.5 30.5Q1662 23 1668 23Q1673 23 1677 29ZM1367 28Q1378 21 1387 21Q1398 21 1418.5 42.5Q1439 64 1458 59L1805 63Q1810 65 1815.5 59.5Q1821 54 1819 48Q1825 42 1833 42Q1852 42 1860 61L2400 61L2400 67L1862 67L1847 87Q1832 87 1823.5 83.5Q1815 80 1812 68Q1771 68 1729.5 67.5Q1688 67 1647 67Q1589 67 1529.5 69Q1470 71 1427 75Q1422 77 1412 88Q1397 106 1382 103Q1367 100 1355 85.5Q1343 71 1346 55ZM1726 42Q1721 53 1708 51Q1705 48 1702 45Q1699 42 1701 38Q1705 31 1714 31Q1726 31 1726 42ZM1720 78L1725 96Q1721 97 1714 101Q1702 96 1704 88Q1702 74 1720 78ZM1669 78L1677 97L1660 104Q1653 100 1653 88Q1665 76 1669 78ZM1462 88Q1493 84 1530 84Q1559 85 1587 86Q1615 87 1644 87L1492 93Q1497 106 1486.5 116Q1476 126 1462 122Q1454 120 1452 114Q1450 108 1447 100Z';
const TACTEING_ROS_PATH =
  'M689 416Q785 416 864 460Q942 504 985 585Q987 588 979 594Q936 545 876 518Q816 490 751 490Q700 490 655 507Q607 522 542 563Q453 619 433 629Q369 661 316 661Q294 661 276 658Q258 655 235 646Q212 631 197 610Q182 588 182 563Q182 558 184 548Q193 523 207 505Q225 482 248 479Q257 482 288 506Q313 525 334 525Q389 525 450 498Q511 471 568 445Q637 416 689 416ZM767 514Q821 514 863 528Q904 542 939 576L939 585Q887 578 835 570Q815 570 795 576Q728 594 653 644Q588 692 523 739Q444 795 384 817Q335 833 282 833Q202 833 130 797Q57 760 0 695Q5 679 27 679Q36 679 46 680Q56 681 67 682Q71 682 76 682Q80 680 81 680Q96 680 131 669Q166 658 183 658Q198 658 209 663Q219 667 232 683Q244 698 267 706Q289 713 316 713Q330 713 346 712Q361 710 382 706Q436 689 508 638Q611 565 629 555Q702 514 767 514ZM879 605Q906 608 925 627Q940 643 951 671Q951 695 949 710Q946 725 935 736Q912 756 889 768Q865 779 839 779Q833 779 821 777Q769 769 742 725Q737 713 737 700Q737 686 742 674Q753 657 776 657Q781 658 784 658Q800 674 826 674Q836 674 845 671Q856 670 864 658Q872 643 875 637Q872 620 872 614Q872 608 879 605ZM829 543Q820 541 810 541Q799 541 794 541Q717 541 632 593Q405 733 387 737Q369 741 348 744Q327 747 314 747Q273 747 243 734Q212 721 190 690Q157 695 124 700Q89 707 64 723Q79 735 103 749Q119 758 175 783Q203 793 229 797Q254 801 280 801Q369 801 468 740Q553 681 639 621Q743 552 829 543ZM829 467Q803 455 774 449Q744 443 719 443Q648 443 553 484Q473 520 394 555Q365 564 336 564Q305 564 280 555Q254 545 233 525Q218 535 218 557Q218 563 219 569Q220 575 221 580Q229 595 242 606Q254 616 269 620Q278 621 287 622Q296 622 305 622Q375 622 459 579Q530 540 601 500Q687 456 754 456Q775 456 791 458Q807 460 829 467ZM924 702Q927 693 927 685Q927 672 921 660Q915 647 905 637Q905 652 893 668Q881 683 875 690Q862 703 839 707Q815 711 786 711Q804 745 848 745Q875 745 895 735Q914 725 924 702ZM1274 0L1286 0Q1327 39 1350 88Q1373 136 1373 193Q1373 223 1366 250Q1366 292 1330 364Q1293 436 1293 473Q1293 500 1304 525Q1347 474 1380 456Q1412 437 1444 437Q1462 437 1486 445Q1511 461 1527 485Q1543 508 1546 536Q1546 567 1536 588Q1525 608 1499 618Q1494 622 1483 622Q1472 622 1469 623Q1480 608 1485 601Q1494 587 1494 576Q1494 566 1486 558Q1456 527 1411 527Q1401 527 1383 531Q1341 555 1321 601Q1301 646 1301 699Q1301 720 1304 741L1318 748Q1348 741 1443 714Q1576 676 1659 676Q1665 668 1665 655Q1665 638 1652 624Q1638 609 1621 606Q1616 606 1611 601Q1614 591 1643 587Q1671 583 1671 565L1669 553L1616 510Q1617 500 1643 493Q1669 486 1669 477Q1669 469 1654 455Q1651 439 1628 436Q1605 432 1607 416Q1632 409 1645 405Q1671 396 1671 382Q1671 373 1659 358Q1594 284 1594 190Q1594 131 1621 72Q1641 39 1652 24Q1663 8 1676 0Q1719 45 1743 96Q1767 146 1767 202Q1767 215 1767 228Q1764 240 1763 245Q1749 286 1743 301Q1722 352 1694 390Q1696 402 1696 410Q1696 421 1693 444Q1690 467 1690 478Q1690 493 1693 501Q1695 508 1703 515Q1727 482 1741 466Q1766 437 1794 437Q1802 437 1806 438Q1828 438 1852 457Q1868 470 1886 493Q1887 503 1889 512Q1890 520 1890 532Q1890 561 1881 584Q1871 606 1849 623L1843 623Q1840 602 1838 581Q1833 558 1815 551Q1796 543 1781 543Q1755 543 1733 560Q1710 576 1698 601Q1698 612 1694 629Q1690 646 1690 655Q1690 660 1692 666Q1693 672 1694 676Q1707 692 1741 695Q1774 698 1784 705Q1817 726 1850 746Q1886 773 1886 813Q1878 815 1874 815Q1859 815 1840 801Q1794 767 1780 765Q1752 753 1720 753Q1690 753 1582 791Q1531 809 1496 809Q1453 820 1411 827Q1369 833 1325 833Q1268 833 1224 821Q1180 809 1145 782Q1110 754 1088 720Q1065 685 1058 645Q1058 587 1069 547Q1079 507 1113 476Q1131 466 1149 455Q1163 449 1174 450Q1170 467 1153 483Q1110 523 1106 536Q1096 556 1096 581Q1096 602 1102 629Q1105 643 1109 657Q1135 698 1167 722Q1205 751 1244 751Q1255 751 1269 748Q1278 744 1278 738Q1278 733 1272 725Q1265 716 1263 714Q1260 712 1241 703Q1221 693 1217 683L1264 671Q1266 653 1255 633Q1244 613 1226 606L1217 606Q1219 593 1236 593L1250 593Q1269 593 1274 580L1221 525Q1240 519 1251 516Q1262 513 1269 505Q1259 491 1250 476Q1239 462 1221 455Q1225 449 1248 445Q1271 440 1274 426Q1276 411 1276 407Q1276 388 1264 369Q1245 339 1226 308Q1213 284 1207 256Q1201 228 1201 200Q1201 148 1221 97Q1240 45 1274 0ZM1691 308Q1693 310 1696 311Q1700 300 1700 261Q1700 215 1696 169Q1692 123 1686 123Q1684 123 1681 130Q1672 160 1672 196Q1672 227 1677 255Q1681 282 1691 308ZM1304 336Q1306 342 1310 342Q1315 342 1315 311Q1315 261 1306 194Q1296 126 1287 126Q1285 126 1282 137Q1278 148 1276 167Q1274 185 1274 202Q1274 237 1282 272Q1289 306 1304 336ZM2312 421Q2357 432 2414 454Q2497 487 2580 519Q2594 522 2599 523Q2603 524 2614 524Q2647 524 2674 509Q2700 494 2722 466Q2740 466 2756 476Q2772 486 2779 500Q2786 513 2791 529Q2796 545 2796 560Q2796 577 2789 590Q2771 628 2730 642Q2713 648 2654 655Q2582 655 2498 614Q2427 575 2356 536Q2271 494 2203 494Q2176 494 2155 498Q2096 512 2053 534Q2000 560 1966 600Q1959 597 1959 592Q1959 588 1964 581Q1969 573 1969 570Q2011 494 2085 455Q2159 416 2248 416Q2259 416 2269 417Q2279 417 2312 421ZM2155 522Q2162 522 2171 522Q2179 521 2182 521Q2259 521 2345 568Q2417 613 2490 657Q2576 705 2648 705Q2685 705 2726 693Q2743 674 2767 662Q2790 649 2815 649Q2823 649 2831 649Q2839 652 2842 653Q2854 661 2872 664Q2890 667 2908 667L2940 667Q2957 667 2968 669Q2978 670 2989 674L2987 686Q2930 756 2852 795Q2773 833 2685 833Q2635 833 2589 820Q2520 806 2428 743Q2351 691 2274 638Q2182 584 2104 584Q2067 584 2025 596Q2017 600 2010 597Q2002 593 1998 590Q2022 558 2068 542Q2095 532 2155 522ZM2064 617Q2068 624 2070 640Q2072 656 2076 662Q2093 686 2124 686Q2134 686 2145 683Q2156 674 2164 670Q2172 666 2182 666Q2190 666 2198 671Q2216 686 2216 710Q2216 721 2214 727Q2207 748 2187 764Q2182 768 2148 788Q2089 788 2068 783Q2025 773 2005 736Q1995 716 1995 693Q1995 680 2001 664Q2006 648 2024 636Q2042 623 2064 617ZM2679 743Q2672 744 2663 744Q2654 744 2650 744Q2577 744 2497 702Q2489 698 2360 618Q2275 565 2212 552Q2192 549 2168 549Q2145 549 2124 552Q2206 552 2294 604Q2370 657 2446 709Q2538 772 2610 786Q2654 797 2695 797Q2827 797 2916 710Q2863 692 2794 680Q2781 709 2745 725Q2720 736 2679 743ZM2458 514Q2410 483 2351 463Q2292 443 2237 443Q2178 443 2129 466Q2167 457 2201 457Q2268 457 2344 493Q2409 529 2475 564Q2555 606 2615 615Q2635 618 2657 618Q2691 618 2716 609Q2741 600 2755 576Q2758 565 2758 554Q2758 527 2741 510L2720 534Q2681 563 2627 563Q2589 563 2539 547Q2502 535 2458 514ZM2083 710Q2069 704 2055 684Q2045 669 2035 653L2023 676Q2017 714 2050 743Q2076 757 2104 757Q2117 757 2124 755Q2147 745 2150 743Q2165 733 2165 719Q2154 722 2143 722Q2130 722 2112 717Q2093 712 2083 710Z';

const cachedDividerPngMap = {};

/**
 * Render an authentic Khmer ornamental SVG path into crisp PNG bytes via offscreen Canvas
 * so Mobile Excel viewers (which lack the desktop Tacteing font) show the true flourish instead of literal '3'.
 */
async function renderSvgPathToPngBytes({ pathD, viewW, viewH, outW, outH, color = '#000000' }) {
  const key = `${viewW}x${viewH}_${outW}x${outH}_${color}`;
  if (cachedDividerPngMap[key]) return cachedDividerPngMap[key];
  try {
    if (typeof document === 'undefined' || typeof Path2D === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.clearRect(0, 0, outW, outH);
    ctx.save();
    ctx.scale(outW / viewW, outH / viewH);
    ctx.fillStyle = color;
    ctx.fill(new Path2D(pathD));
    ctx.restore();

    const bytes = await new Promise((resolve) => {
      if (typeof canvas.toBlob === 'function') {
        canvas.toBlob(async (blob) => {
          if (!blob) {
            resolve(null);
            return;
          }
          try {
            resolve(new Uint8Array(await blob.arrayBuffer()));
          } catch {
            resolve(null);
          }
        }, 'image/png');
      } else {
        try {
          const dataUrl = canvas.toDataURL('image/png');
          const bin = atob(dataUrl.split(',')[1] || '');
          const arr = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
          resolve(arr);
        } catch {
          resolve(null);
        }
      }
    });
    if (bytes && bytes.length > 0) {
      cachedDividerPngMap[key] = bytes;
      return bytes;
    }
    return null;
  } catch {
    return null;
  }
}

function loadRoyalDividerPngBytes(color = '#000000') {
  return renderSvgPathToPngBytes({
    pathD: TACTEING_CHAR_3_PATH,
    viewW: 2400,
    viewH: 126,
    outW: 480,
    outH: 26,
    color
  });
}

function loadRosFlourishPngBytes(color = '#000000') {
  return renderSvgPathToPngBytes({
    pathD: TACTEING_ROS_PATH,
    viewW: 2989,
    viewH: 833,
    outW: 312,
    outH: 88,
    color
  });
}

/**
 * Compute centered anchor { col, colOff } across columns [startCol..endCol] for an image of width imgWidthEmu
 */
function computeSpanCenterAnchor(colWidths = [], startCol = 0, endCol = 0, imgWidthEmu = 1066800) {
  const EMU_PER_COL_UNIT = 71437;
  let spanEmu = 0;
  for (let c = startCol; c <= endCol; c++) {
    spanEmu += (colWidths[c] || 12) * EMU_PER_COL_UNIT;
  }
  let rem = Math.max(0, Math.round((spanEmu - imgWidthEmu) / 2));
  for (let c = startCol; c <= endCol; c++) {
    const colEmu = (colWidths[c] || 12) * EMU_PER_COL_UNIT;
    if (rem < colEmu || c === endCol) {
      return { col: c, colOff: Math.max(0, Math.round(rem)) };
    }
    rem -= colEmu;
  }
  return { col: startCol, colOff: 0 };
}

/**
 * Estimate wrapped Excel row height (pt) for Khmer prose/cells so multi-line text never gets clipped
 */
function estimateExcelRowHeight(text = '', colSpanWidth = 80, { minHeight = 24, lineHeightPt = 18, padPt = 7, fontSizePt = 11 } = {}) {
  const cleaned = stripInlineFormatMarkers(String(text || ''));
  if (!cleaned.trim()) return minHeight;
  const effCharsPerLine = Math.max(6, Math.floor(colSpanWidth * (11 / fontSizePt) * 0.88));
  const rawLines = cleaned.split(/\r?\n/);
  let totalVisualLines = 0;
  for (const ln of rawLines) {
    // Khmer subscripts & combining vowels have ~0 horizontal advance width
    const visualStr = ln
      .replace(/\u17D2[\u1780-\u17A2]/g, '')
      .replace(/[\u17B7-\u17BD\u17C6\u17C9-\u17D3\u17DD\u200B]/g, '')
      .trim();
    totalVisualLines += visualStr ? Math.max(1, Math.ceil(visualStr.length / effCharsPerLine)) : 1;
  }
  return Math.min(409, Math.max(minHeight, Math.ceil(totalVisualLines * lineHeightPt + padPt)));
}

function estimateTableRowHeight(cellValues = [], colWidths = [], minHeight = 25) {
  let maxH = minHeight;
  for (let i = 0; i < cellValues.length; i++) {
    const txt = String(cellValues[i] ?? '');
    if (!txt.trim()) continue;
    const h = estimateExcelRowHeight(txt, colWidths[i] || 14, { minHeight, lineHeightPt: 17.5, padPt: 7 });
    if (h > maxH) maxH = h;
  }
  return maxH;
}

/**
 * Parse inline **bold**, ==moul==, boldPhrases, and optional monastic titles into OOXML Excel rich-text runs.
 * Returns null if the text has uniform plain formatting (so simple cells stay lightweight).
 */
function buildExcelRichRuns(
  text = '',
  {
    boldPhrases = [],
    highlightMonasticTitles = false,
    baseFont = FONT_XL_SIEMREAP,
    sizePt = 11,
    color = 'FF000000'
  } = {}
) {
  const rawStr = String(text ?? '');
  if (!rawStr) return null;
  const tokens = [
    ...(highlightMonasticTitles ? ['ព្រះធម្មសាលវង្ស ព្រះអនុគណ', 'ព្រះធម្មសាលវង្ស', 'ព្រះអនុគណ'] : []),
    ...(boldPhrases || []).filter(Boolean)
  ];

  const expandAutoTokens = (plainStr) => {
    let parts = [{ text: plainStr, type: 'normal' }];
    tokens.forEach((token) => {
      const isMuol = token.includes('ព្រះអនុគណ') || token.includes('ព្រះធម្មសាលវង្ស');
      const next = [];
      parts.forEach((part) => {
        if (part.type !== 'normal' || !part.text.includes(token)) {
          next.push(part);
          return;
        }
        const segs = part.text.split(token);
        segs.forEach((seg, idx) => {
          if (seg) next.push({ text: seg, type: 'normal' });
          if (idx < segs.length - 1) next.push({ text: token, type: isMuol ? 'moul' : 'bold' });
        });
      });
      parts = next;
    });
    return parts;
  };

  const inlineRe = /(\*\*[^*\n]+?\*\*|==[^=\n]+?==)/g;
  const finalParts = [];
  let lastIdx = 0;
  let m;
  while ((m = inlineRe.exec(rawStr)) !== null) {
    if (m.index > lastIdx) {
      finalParts.push(...expandAutoTokens(rawStr.slice(lastIdx, m.index)));
    }
    const tok = m[0];
    if (tok.startsWith('**') && tok.endsWith('**')) {
      finalParts.push({ text: tok.slice(2, -2), type: 'bold' });
    } else if (tok.startsWith('==') && tok.endsWith('==')) {
      finalParts.push({ text: tok.slice(2, -2), type: 'moul' });
    }
    lastIdx = m.index + tok.length;
  }
  if (lastIdx < rawStr.length) {
    finalParts.push(...expandAutoTokens(rawStr.slice(lastIdx)));
  }

  const hasRichFormatting = finalParts.some((p) => p.type !== 'normal');
  if (!hasRichFormatting) return null;

  return finalParts
    .filter((p) => p.text.length > 0)
    .map((p) => ({
      text: p.text,
      font: p.type === 'moul' ? FONT_XL_MOUL : baseFont,
      bold: p.type === 'bold',
      sizePt,
      color
    }));
}

function splitMonkTitleAndNameExcel(fullName = '') {
  const clean = String(fullName || '').trim();
  const prefixes = ['ព្រះបុណ្ណមេធា ', 'ព្រះគ្រូរាជសីហោ ', 'ភិក្ខុ '];
  for (const prefix of prefixes) {
    if (clean.startsWith(prefix)) {
      return { prefix, personal: clean.slice(prefix.length).trim() };
    }
  }
  return { prefix: '', personal: clean };
}

/**
 * Style indices in xl/styles.xml:
 * 0..26: Existing canonical PC/Desktop styles (UNTOUCHED)
 * 27..47: Mobile WYSIWYG parity styles (Navy headers, Muol Left sections, Battambang body/tables, compact money, italic Moul, etc.)
 */
function buildExcelStylesXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="30">
    <font>
      <sz val="11"/>
      <color rgb="FF000000"/>
      <name val="Khmer OS Siemreap"/>
    </font>
    <font>
      <sz val="11"/>
      <color rgb="FF000000"/>
      <name val="Khmer OS Muol Light"/>
    </font>
    <font>
      <sz val="14"/>
      <color rgb="FF000000"/>
      <name val="Khmer OS Muol Light"/>
    </font>
    <font>
      <u/>
      <sz val="11.5"/>
      <color rgb="FF000000"/>
      <name val="Khmer OS Muol Light"/>
    </font>
    <font>
      <b/>
      <sz val="11"/>
      <color rgb="FF000000"/>
      <name val="Khmer OS Siemreap"/>
    </font>
    <font>
      <b/>
      <sz val="11"/>
      <color rgb="FF15803D"/>
      <name val="Khmer OS Siemreap"/>
    </font>
    <font>
      <b/>
      <sz val="11"/>
      <color rgb="FFB91C1C"/>
      <name val="Khmer OS Siemreap"/>
    </font>
    <font>
      <u val="single"/>
      <sz val="11"/>
      <color rgb="FF000000"/>
      <name val="Khmer OS Muol Light"/>
    </font>
    <font>
      <u val="single"/>
      <sz val="11"/>
      <color rgb="FFB91C1C"/>
      <name val="Khmer OS Muol Light"/>
    </font>
    <font>
      <u val="double"/>
      <sz val="11"/>
      <color rgb="FF000000"/>
      <name val="Khmer OS Muol Light"/>
    </font>
    <font>
      <u val="double"/>
      <sz val="11"/>
      <color rgb="FFB91C1C"/>
      <name val="Khmer OS Muol Light"/>
    </font>
    <font>
      <sz val="11"/>
      <color rgb="FF000000"/>
      <name val="Khmer OS Siemreap"/>
    </font>
    <font>
      <sz val="22"/>
      <color rgb="FF000000"/>
      <name val="Tacteing"/>
    </font>
    <font>
      <sz val="12"/>
      <color rgb="FF000000"/>
      <name val="Khmer OS Muol Light"/>
    </font>
    <font>
      <sz val="11"/>
      <color rgb="FFB91C1C"/>
      <name val="Khmer OS Muol Light"/>
    </font>
    <font>
      <sz val="13"/>
      <color rgb="FF002060"/>
      <name val="Khmer OS Muol Light"/>
    </font>
    <font>
      <sz val="11.5"/>
      <color rgb="FF002060"/>
      <name val="Khmer OS Muol Light"/>
    </font>
    <font>
      <sz val="11"/>
      <color rgb="FF002060"/>
      <name val="Khmer OS Muol Light"/>
    </font>
    <font>
      <sz val="11"/>
      <color rgb="FF002060"/>
      <name val="Khmer OS Siemreap"/>
    </font>
    <font>
      <sz val="11.5"/>
      <color rgb="FF000000"/>
      <name val="Khmer OS Muol Light"/>
    </font>
    <font>
      <sz val="11"/>
      <color rgb="FF000000"/>
      <name val="Khmer OS Battambang"/>
    </font>
    <font>
      <b/>
      <sz val="11"/>
      <color rgb="FF000000"/>
      <name val="Khmer OS Battambang"/>
    </font>
    <font>
      <sz val="9.5"/>
      <color rgb="FF000000"/>
      <name val="Khmer OS Siemreap"/>
    </font>
    <font>
      <u val="single"/>
      <sz val="9.5"/>
      <color rgb="FF000000"/>
      <name val="Khmer OS Muol Light"/>
    </font>
    <font>
      <u val="single"/>
      <sz val="9.5"/>
      <color rgb="FFB91C1C"/>
      <name val="Khmer OS Muol Light"/>
    </font>
    <font>
      <u val="double"/>
      <sz val="9.5"/>
      <color rgb="FF000000"/>
      <name val="Khmer OS Muol Light"/>
    </font>
    <font>
      <u val="double"/>
      <sz val="9.5"/>
      <color rgb="FFB91C1C"/>
      <name val="Khmer OS Muol Light"/>
    </font>
    <font>
      <i/>
      <sz val="11.5"/>
      <color rgb="FF000000"/>
      <name val="Khmer OS Muol Light"/>
    </font>
    <font>
      <b/>
      <i/>
      <sz val="11"/>
      <color rgb="FF000000"/>
      <name val="Khmer OS Siemreap"/>
    </font>
    <font>
      <b/>
      <sz val="10.5"/>
      <color rgb="FF000000"/>
      <name val="Khmer OS Siemreap"/>
    </font>
  </fonts>
  <fills count="6">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill>
      <patternFill patternType="solid">
        <fgColor rgb="FFF8FAFC"/>
        <bgColor indexed="64"/>
      </patternFill>
    </fill>
    <fill>
      <patternFill patternType="solid">
        <fgColor rgb="FFFAFAFA"/>
        <bgColor indexed="64"/>
      </patternFill>
    </fill>
    <fill>
      <patternFill patternType="solid">
        <fgColor rgb="FFF0FDF4"/>
        <bgColor indexed="64"/>
      </patternFill>
    </fill>
    <fill>
      <patternFill patternType="solid">
        <fgColor rgb="FFFEF2F2"/>
        <bgColor indexed="64"/>
      </patternFill>
    </fill>
  </fills>
  <borders count="3">
    <border>
      <left/><right/><top/><bottom/><diagonal/>
    </border>
    <border>
      <left style="thin"><color rgb="FF4B5563"/></left>
      <right style="thin"><color rgb="FF4B5563"/></right>
      <top style="thin"><color rgb="FF4B5563"/></top>
      <bottom style="thin"><color rgb="FF4B5563"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left/><right/><top/>
      <bottom style="thin"><color rgb="FF4B5563"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="48">
    <!-- 0: Default (Wrapped) -->
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1">
      <alignment vertical="center" wrapText="1"/>
    </xf>
    <!-- 1: Moul Header 11pt Center -->
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center"/>
    </xf>
    <!-- 2: Moul Main Title 14pt Center -->
    <xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center"/>
    </xf>
    <!-- 3: Moul Section Title 11.5pt Center Underline with Bottom Thin Border -->
    <xf numFmtId="0" fontId="3" fillId="0" borderId="2" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center"/>
    </xf>
    <!-- 4: Table Header (Moul 11pt Clean White Fill) -->
    <xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center"/>
    </xf>
    <!-- 5: Table Cell Center (Wrapped for multi-line counts) -->
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center" wrapText="1"/>
    </xf>
    <!-- 6: Table Cell Left -->
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="left" vertical="center" wrapText="1" indent="1"/>
    </xf>
    <!-- 7: Table Cell Right -->
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center"/>
    </xf>
    <!-- 8: Table Cell Right Bold -->
    <xf numFmtId="0" fontId="4" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center"/>
    </xf>
    <!-- 9: Subtotal Label (Moul Center Border Clean White) -->
    <xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center"/>
    </xf>
    <!-- 10: Subtotal Value Right Bold -->
    <xf numFmtId="0" fontId="4" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center"/>
    </xf>
    <!-- 11: Subtotal Note Center Bold -->
    <xf numFmtId="0" fontId="4" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center" wrapText="1"/>
    </xf>
    <!-- 12: Summary Bold Left (Wrapped) -->
    <xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1">
      <alignment horizontal="left" vertical="center" wrapText="1"/>
    </xf>
    <!-- 13: Center Normal 11pt (Dates / Divider) -->
    <xf numFmtId="0" fontId="11" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center"/>
    </xf>
    <!-- 14: Balance Positive -->
    <xf numFmtId="0" fontId="5" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center"/>
    </xf>
    <!-- 15: Balance Deficit -->
    <xf numFmtId="0" fontId="6" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center"/>
    </xf>
    <!-- 16: Summary Table Header (Moul Center Border) -->
    <xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center" wrapText="1"/>
    </xf>
    <!-- 17: Summary Subtotal Label (Siemreap Bold Center Border) -->
    <xf numFmtId="0" fontId="4" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center"/>
    </xf>
    <!-- 18: Summary Subtotal Value (Moul Single Underline Right Border, Clean White) -->
    <xf numFmtId="0" fontId="7" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center"/>
    </xf>
    <!-- 19: Summary Subtotal Value Deficit (Moul Red Single Underline Right Border, Clean White) -->
    <xf numFmtId="0" fontId="8" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center"/>
    </xf>
    <!-- 20: Summary Balance Value (Moul Double Underline Right Border, Clean White) -->
    <xf numFmtId="0" fontId="9" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center"/>
    </xf>
    <!-- 21: Summary Balance Value Deficit (Moul Red Double Underline Right Border, Clean White) -->
    <xf numFmtId="0" fontId="10" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center"/>
    </xf>
    <!-- 22: Moul 14pt Center Bottom (for ព្រះរាជាណាចក្រកម្ពុជា in Row 1 with Logo) -->
    <xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1">
      <alignment horizontal="center" vertical="bottom"/>
    </xf>
    <!-- 23: Spacer Row Bottom Thin Border (reinforces top border of table headers in Print Preview) -->
    <xf numFmtId="0" fontId="0" fillId="0" borderId="2" xfId="0" applyBorder="1"/>
    <!-- 24: Tacteing 22pt Center (for character '3' ornamental divider) -->
    <xf numFmtId="0" fontId="12" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center"/>
    </xf>
    <!-- 25: Moul 12pt Center (for ជាតិ សាសនា ព្រះមហាក្សត្រ, នាយកសាលា, អ្នកធ្វើរបាយការណ៍) -->
    <xf numFmtId="0" fontId="13" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center"/>
    </xf>
    <!-- 26: Subtotal Label Deficit (Moul Red #B91C1C Center Border, Clean White) -->
    <xf numFmtId="0" fontId="14" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center"/>
    </xf>
    <!-- 27: Navy Moul 13pt Center -->
    <xf numFmtId="0" fontId="15" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center"/>
    </xf>
    <!-- 28: Navy Moul 11.5pt Center -->
    <xf numFmtId="0" fontId="16" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center" wrapText="1"/>
    </xf>
    <!-- 29: Navy Moul 11pt Center -->
    <xf numFmtId="0" fontId="17" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center"/>
    </xf>
    <!-- 30: Navy Moul 11pt Left -->
    <xf numFmtId="0" fontId="17" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1">
      <alignment horizontal="left" vertical="center"/>
    </xf>
    <!-- 31: Navy Siemreap 11pt Center -->
    <xf numFmtId="0" fontId="18" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center"/>
    </xf>
    <!-- 32: Navy Moul 11.5pt Left Wrap -->
    <xf numFmtId="0" fontId="16" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1">
      <alignment horizontal="left" vertical="center" wrapText="1"/>
    </xf>
    <!-- 33: Black Moul 11.5pt Left Wrap (Section headings I., II., ក., ខ.) -->
    <xf numFmtId="0" fontId="19" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1">
      <alignment horizontal="left" vertical="center" wrapText="1"/>
    </xf>
    <!-- 34: Battambang 11pt Left Wrap (Ministry Full body) -->
    <xf numFmtId="0" fontId="20" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1">
      <alignment horizontal="left" vertical="center" wrapText="1"/>
    </xf>
    <!-- 35: Battambang 11pt Bold Left Wrap (Ministry Full sub-headings) -->
    <xf numFmtId="0" fontId="21" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1">
      <alignment horizontal="left" vertical="center" wrapText="1"/>
    </xf>
    <!-- 36: Battambang 11pt Center Border Wrap (Ministry Full table cells) -->
    <xf numFmtId="0" fontId="20" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center" wrapText="1"/>
    </xf>
    <!-- 37: Battambang 11pt Left Border Wrap (Ministry Full table left cells) -->
    <xf numFmtId="0" fontId="20" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="left" vertical="center" wrapText="1" indent="1"/>
    </xf>
    <!-- 38: Battambang 11pt Bold Center Border Wrap (Ministry Full numeric totals) -->
    <xf numFmtId="0" fontId="21" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center" wrapText="1"/>
    </xf>
    <!-- 39: Compact Money 9.5pt Right Border -->
    <xf numFmtId="0" fontId="22" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center"/>
    </xf>
    <!-- 40: Compact Subtotal Money 9.5pt Moul Single Underline Right Border -->
    <xf numFmtId="0" fontId="23" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center"/>
    </xf>
    <!-- 41: Compact Subtotal Money Deficit 9.5pt Moul Red Single Underline Right Border -->
    <xf numFmtId="0" fontId="24" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center"/>
    </xf>
    <!-- 42: Compact Balance Money 9.5pt Moul Double Underline Right Border -->
    <xf numFmtId="0" fontId="25" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center"/>
    </xf>
    <!-- 43: Compact Balance Money Deficit 9.5pt Moul Red Double Underline Right Border -->
    <xf numFmtId="0" fontId="26" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center"/>
    </xf>
    <!-- 44: Italic Moul 11.5pt Right (Welcome Speech finalThanksLine) -->
    <xf numFmtId="0" fontId="27" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center" wrapText="1"/>
    </xf>
    <!-- 45: Bold Italic Siemreap 11pt Right (Admin Report ជាទីគោរពសក្ការៈដ៏ខ្ពង់ខ្ពស់!) -->
    <xf numFmtId="0" fontId="28" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center" wrapText="1"/>
    </xf>
    <!-- 46: Bold Siemreap 10.5pt Center Border (School History numeric total cells) -->
    <xf numFmtId="0" fontId="29" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center" wrapText="1"/>
    </xf>
    <!-- 47: Battambang 11pt Center (Ministry Full dates/signatures) -->
    <xf numFmtId="0" fontId="20" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center"/>
    </xf>
  </cellXfs>
</styleSheet>`;
}

function colLetter(colIdx0) {
  let n = colIdx0 + 1;
  let s = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function cellRef(row1, col0) {
  return `${colLetter(col0)}${row1}`;
}

function renderExcelRichRunsXml(richRuns = []) {
  return richRuns
    .map((run) => {
      const font = run.font || FONT_XL_SIEMREAP;
      const bXml = run.bold && font !== FONT_XL_MOUL ? '<b/>' : '';
      const iXml = run.italic ? '<i/>' : '';
      const rawColor = String(run.color || 'FF000000').replace(/^#/, '');
      const argb = rawColor.length === 6 ? `FF${rawColor.toUpperCase()}` : rawColor.toUpperCase();
      const szPt = run.sizePt || 11;
      const uXml = run.underline ? '<u/>' : '';
      return `<r><rPr><rFont val="${escapeXml(font)}"/>${bXml}${iXml}<color rgb="${argb}"/><sz val="${szPt}"/>${uXml}</rPr><t xml:space="preserve">${escapeXml(run.text || '')}</t></r>`;
    })
    .join('');
}

/**
 * Package a styled worksheet into a valid .xlsx file and trigger browser download
 */
function downloadStyledXlsx({
  sheetName = 'របាយការណ៍',
  colWidths = [],
  rows = [],
  merges = [],
  fileName = 'Report.xlsx',
  logoBytes = null,
  orientation = 'portrait',
  logoPlacement = null,
  extraImages = []
}) {
  const hasLogo = Boolean(logoBytes && logoBytes.length > 0);
  const validExtraImages = (extraImages || []).filter((img) => img && img.bytes && img.bytes.length > 0);
  const hasDrawings = hasLogo || validExtraImages.length > 0;
  const colsXml = colWidths.map((w, i) => (
    `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`
  )).join('');

  const rowsXml = rows.map((rowObj, rIdx) => {
    const rNum = rIdx + 1;
    const htAttr = rowObj.height ? ` ht="${rowObj.height}" customHeight="1"` : ' ht="24" customHeight="1"';
    const cellsXml = (rowObj.cells || []).map((cell, cIdx) => {
      if (!cell) return '';
      const ref = cellRef(rNum, cIdx);
      const styleIdx = cell.s ?? 0;
      if (Array.isArray(cell.richRuns) && cell.richRuns.length > 0) {
        return `<c r="${ref}" s="${styleIdx}" t="inlineStr"><is>${renderExcelRichRunsXml(cell.richRuns)}</is></c>`;
      }
      const valStr = String(cell.v ?? '');
      if (!valStr && styleIdx === 0) return '';
      return `<c r="${ref}" s="${styleIdx}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(valStr)}</t></is></c>`;
    }).join('');
    return `<row r="${rNum}"${htAttr}>${cellsXml}</row>`;
  }).join('');

  const mergesXml = merges.length > 0
    ? `<mergeCells count="${merges.length}">${merges.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>`
    : '';

  const colsBlockXml = colsXml ? `<cols>${colsXml}</cols>` : '';

  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
  <sheetViews>
    <sheetView workbookViewId="0" showGridLines="1"/>
  </sheetViews>
  ${colsBlockXml}
  <sheetData>${rowsXml}</sheetData>
  ${mergesXml}
  <printOptions horizontalCentered="1"/>
  <pageMargins left="0.3" right="0.3" top="0.45" bottom="0.45" header="0.2" footer="0.2"/>
  <pageSetup paperSize="9" orientation="${orientation}" fitToWidth="1" fitToHeight="0"/>
  ${hasDrawings ? '<drawing r:id="rId1"/>' : ''}
</worksheet>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  ${hasDrawings ? '<Default Extension="png" ContentType="image/png"/>' : ''}
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${hasDrawings ? '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>' : ''}
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const safeSingleSheetName =
    String(sheetName || 'Sheet1')
      .replace(/[\\/?*[\]:]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 31) || 'Sheet1';

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="${escapeXml(safeSingleSheetName)}" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const entries = [
    { path: '[Content_Types].xml', data: contentTypesXml },
    { path: '_rels/.rels', data: relsXml },
    { path: 'xl/workbook.xml', data: workbookXml },
    { path: 'xl/_rels/workbook.xml.rels', data: workbookRelsXml },
    { path: 'xl/styles.xml', data: buildExcelStylesXml() },
    { path: 'xl/worksheets/sheet1.xml', data: sheetXml }
  ];

  if (hasDrawings) {
    const drawingItems = [];
    if (hasLogo) {
      if (logoPlacement) {
        drawingItems.push({
          id: 2,
          rId: 'rIdLogo',
          mediaName: 'logo.png',
          name: 'Official School Logo',
          bytes: logoBytes,
          col: logoPlacement.col ?? 1,
          colOff: logoPlacement.colOff ?? 0,
          row: logoPlacement.row ?? 0,
          rowOff: logoPlacement.rowOff ?? 28575,
          cx: logoPlacement.cx ?? 480000,
          cy: logoPlacement.cy ?? 480000
        });
      } else {
        // Default exact PC placement: centered across A1:C1
        const totalLeftEmu = ((colWidths[0] || 8) + (colWidths[1] || 28) + (colWidths[2] || 12)) * 71437;
        const col0Emu = (colWidths[0] || 8) * 71437;
        const logoSizeEmu = 480000;
        const logoColOff = Math.max(0, Math.round((totalLeftEmu / 2) - (logoSizeEmu / 2) - col0Emu));
        drawingItems.push({
          id: 2,
          rId: 'rIdLogo',
          mediaName: 'logo.png',
          name: 'Official School Logo',
          bytes: logoBytes,
          col: 1,
          colOff: logoColOff,
          row: 0,
          rowOff: 28575,
          cx: logoSizeEmu,
          cy: logoSizeEmu
        });
      }
    }

    validExtraImages.forEach((img, idx) => {
      const picId = 3 + idx;
      drawingItems.push({
        id: picId,
        rId: `rIdImg${idx + 1}`,
        mediaName: `img${idx + 1}.png`,
        name: img.name || `Graphic ${idx + 1}`,
        bytes: img.bytes,
        col: img.col ?? 0,
        colOff: img.colOff ?? 0,
        row: img.row ?? 0,
        rowOff: img.rowOff ?? 0,
        cx: img.cx ?? 1066800,
        cy: img.cy ?? 76200
      });
    });

    const anchorsXml = drawingItems
      .map(
        (item) => `  <xdr:oneCellAnchor>
    <xdr:from>
      <xdr:col>${item.col}</xdr:col>
      <xdr:colOff>${item.colOff}</xdr:colOff>
      <xdr:row>${item.row}</xdr:row>
      <xdr:rowOff>${item.rowOff}</xdr:rowOff>
    </xdr:from>
    <xdr:ext cx="${item.cx}" cy="${item.cy}"/>
    <xdr:pic>
      <xdr:nvPicPr>
        <xdr:cNvPr id="${item.id}" name="${escapeXml(item.name)}"/>
        <xdr:cNvPicPr>
          <a:picLocks noChangeAspect="1"/>
        </xdr:cNvPicPr>
      </xdr:nvPicPr>
      <xdr:blipFill>
        <a:blip r:embed="${item.rId}"/>
        <a:stretch>
          <a:fillRect/>
        </a:stretch>
      </xdr:blipFill>
      <xdr:spPr>
        <a:xfrm>
          <a:off x="0" y="0"/>
          <a:ext cx="${item.cx}" cy="${item.cy}"/>
        </a:xfrm>
        <a:prstGeom prst="rect">
          <a:avLst/>
        </a:prstGeom>
      </xdr:spPr>
    </xdr:pic>
    <xdr:clientData/>
  </xdr:oneCellAnchor>`
      )
      .join('\n');

    const sheetRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>
</Relationships>`;

    const drawingXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
${anchorsXml}
</xdr:wsDr>`;

    const drawingRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${drawingItems
  .map(
    (item) =>
      `  <Relationship Id="${item.rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${item.mediaName}"/>`
  )
  .join('\n')}
</Relationships>`;

    entries.push(
      { path: 'xl/worksheets/_rels/sheet1.xml.rels', data: sheetRelsXml },
      { path: 'xl/drawings/drawing1.xml', data: drawingXml },
      { path: 'xl/drawings/_rels/drawing1.xml.rels', data: drawingRelsXml },
      ...drawingItems.map((item) => ({ path: `xl/media/${item.mediaName}`, data: item.bytes }))
    );
  }

  const zipBytes = buildZipArchive(entries);

  const cleanFileName = fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`;
  triggerBlobDownload(
    zipBytes,
    cleanFileName,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
}

/**
 * Helper to append the official Ministry & Kingdom 2-column header to rows + merges
 */
function appendOfficialHeader(rows, merges, numCols, metadata = {}, includeSalaprefix = false, hasLogo = false, headerOpts = {}) {
  const isMobileWysiwyg = Boolean(headerOpts.mobileWysiwyg);
  const ministry = headerOpts.ministryOverride || metadata.ministry || 'មន្ទីរធម្មការ និងសាសនា ខេត្តកំពង់ចាម';
  const rawSchool = headerOpts.schoolOverride || metadata.school || 'ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង';
  const school = headerOpts.preserveSchoolPrefix
    ? String(rawSchool)
    : String(rawSchool).replace(/^សាលា(?=ពុទ្ធិក)/, '');
  const location = headerOpts.locationOverride || metadata.location || 'ក្រុងកំពង់ចាម';
  const leftStyle = headerOpts.leftStyle ?? 1;

  const leftEndCol = numCols <= 4 ? 1 : 2; // A..B for 4-col Ministry Summary, A..C for 5-8 col sheets
  const rightStartCol = leftEndCol + 1; // Never overlaps left or produces single-cell D1:D1 corrupt merges
  const lastCol = numCols - 1;

  const makeHeaderRow = (leftText, rightText, rightStyle = 1, height = 24) => {
    const rNum = rows.length + 1;
    const cells = new Array(numCols).fill(null);
    cells[0] = { v: leftText, s: leftStyle };
    cells[rightStartCol] = { v: rightText, s: rightStyle };
    rows.push({ height, cells });
    if (leftEndCol > 0) {
      merges.push(`${cellRef(rNum, 0)}:${cellRef(rNum, leftEndCol)}`);
    }
    if (rightStartCol < lastCol) {
      merges.push(`${cellRef(rNum, rightStartCol)}:${cellRef(rNum, lastCol)}`);
    }
    return rNum - 1; // 0-based row index
  };

  const usePngDivider = Boolean(isMobileWysiwyg && headerOpts.dividerPngBytes && headerOpts.extraImages && headerOpts.colWidths);
  const dividerCellText = isMobileWysiwyg ? (usePngDivider ? '' : '────❖────') : '3';
  const dividerCellStyle = isMobileWysiwyg ? 13 : 24;

  let dividerRow0 = -1;
  if (hasLogo) {
    // Row 1: Left A1:C1 hosts the centered Logo; Right D1:lastCol has ព្រះរាជាណាចក្រកម្ពុជា bottom-aligned (s: 22 = 14pt) right above Row 2
    makeHeaderRow('', 'ព្រះរាជាណាចក្រកម្ពុជា', 22, 44);
    makeHeaderRow(ministry, 'ជាតិ សាសនា ព្រះមហាក្សត្រ', 25, 24);
    dividerRow0 = makeHeaderRow(school, dividerCellText, dividerCellStyle, 24);
    makeHeaderRow(location, '', 1, 22);
  } else {
    makeHeaderRow(ministry, 'ព្រះរាជាណាចក្រកម្ពុជា', 2, 24);
    makeHeaderRow(school, 'ជាតិ សាសនា ព្រះមហាក្សត្រ', 25, 24);
    dividerRow0 = makeHeaderRow(location, dividerCellText, dividerCellStyle, 24);
  }

  if (usePngDivider && dividerRow0 >= 0) {
    const divCx = 1066800; // 112px
    const divCy = 76200; // 8px
    const anchor = computeSpanCenterAnchor(headerOpts.colWidths, rightStartCol, lastCol, divCx);
    headerOpts.extraImages.push({
      bytes: headerOpts.dividerPngBytes,
      col: anchor.col,
      colOff: anchor.colOff,
      row: dividerRow0,
      rowOff: 114300, // vertically centered inside 24pt row
      cx: divCx,
      cy: divCy,
      name: 'Khmer Royal Divider'
    });
  }

  // Blank spacer row
  rows.push({ height: 10, cells: [] });
}

/**
 * Centered Navy Kingdom/Motto + PNG Royal Divider + Left Monastic School Header (Mobile WYSIWYG for Admin Report & Welcome Speech)
 * Returns optional logoPlacement override for downloadStyledXlsx.
 */
function appendCenteredNavyHeader({
  rows,
  merges,
  numCols,
  colWidths,
  extraImages,
  dividerPngBytes,
  hasLogo = false,
  logoSize = { cx: 480000, cy: 480000 },
  leftLines = [], // [{ text, style }]
  leftEndCol = 2
}) {
  const pushCenterRow = (text, s, height = 24) => {
    const rNum = rows.length + 1;
    rows.push({ height, cells: [{ v: text, s }] });
    merges.push(`${cellRef(rNum, 0)}:${cellRef(rNum, numCols - 1)}`);
    return rNum - 1;
  };

  pushCenterRow('ព្រះរាជាណាចក្រកម្ពុជា', 27, 26);
  pushCenterRow('ជាតិ   សាសនា   ព្រះមហាក្សត្រ', 28, 24);

  const hasPng = Boolean(dividerPngBytes && dividerPngBytes.length > 0);
  const divRow0 = pushCenterRow(hasPng ? '' : '────❖────', 31, 18);
  if (hasPng) {
    const divCx = 1143000; // 120px
    const divCy = 76200; // 8px
    const anchor = computeSpanCenterAnchor(colWidths, 0, numCols - 1, divCx);
    extraImages.push({
      bytes: dividerPngBytes,
      col: anchor.col,
      colOff: anchor.colOff,
      row: divRow0,
      rowOff: 76200,
      cx: divCx,
      cy: divCy,
      name: 'Khmer Navy Royal Divider'
    });
  }

  let logoPlacement = null;
  if (hasLogo) {
    const logoRowHeightPt = Math.max(44, Math.ceil(logoSize.cy / 12700) + 6);
    const logoRow0 = rows.length;
    rows.push({ height: logoRowHeightPt, cells: [] });
    const anchor = computeSpanCenterAnchor(colWidths, 0, leftEndCol, logoSize.cx);
    logoPlacement = {
      col: anchor.col,
      colOff: anchor.colOff,
      row: logoRow0,
      rowOff: 25400,
      cx: logoSize.cx,
      cy: logoSize.cy
    };
  }

  leftLines.forEach(({ text, style, height = 22 }) => {
    const rNum = rows.length + 1;
    rows.push({ height, cells: [{ v: text, s: style }] });
    if (leftEndCol > 0) {
      merges.push(`${cellRef(rNum, 0)}:${cellRef(rNum, leftEndCol)}`);
    }
  });

  rows.push({ height: 8, cells: [] });
  return logoPlacement;
}

/**
 * Helper to create a spacer row immediately above a bordered table header so its bottom border reinforces the table's top border in Print Preview
 */
function makeTableTopSpacerRow(numCols, height = 10) {
  return {
    height,
    cells: new Array(numCols).fill(null).map(() => ({ v: '', s: 23 }))
  };
}

/**
 * Helper to append the official 2-column Signature & Date block at the bottom
 */
function appendOfficialSignatures(rows, merges, numCols, metadata = {}, reportDates = {}, isFinance = false) {
  const leftEndCol = numCols <= 4 ? 1 : 2;
  const rightStartCol = leftEndCol + 1;
  const lastCol = numCols - 1;

  const directorTitle = (!metadata.directorTitle || metadata.directorTitle === 'ព្រះចៅអធិការ' || metadata.directorTitle === 'ព្រះនាយក')
    ? 'នាយកសាលា'
    : metadata.directorTitle;
  const reporterTitle = metadata.reporterTitle || 'អ្នកធ្វើរបាយការណ៍';

  const leftLunar = isFinance
    ? `ថ្ងៃ........ខែ........ឆ្នាំ${reportDates.zodiac || 'មមី'} ${reportDates.sak || 'អដ្ឋស័ក'} ព.ស.${reportDates.beYear || '២៥៧០'}`
    : `ថ្ងៃ........ខែ........ឆ្នាំ${reportDates.zodiac || 'មមី'}${reportDates.sak || 'អដ្ឋស័ក'} ព.ស ${reportDates.beYear || '២៥៧០'}`;
  const leftSolar = isFinance
    ? `ថ្ងៃទី...... ខែ........ ឆ្នាំ${reportDates.yearKhmer || '២០២៦'}`
    : `ត្រូវនឹងថ្ងៃទី..... ខែ........ ឆ្នាំ${reportDates.yearKhmer || '២០២៦'}`;

  const rightLunar = reportDates.lunarDateText || '';
  const rightSolar = isFinance ? (reportDates.solarDateTextFinance || '') : (reportDates.solarDateTextLeave || '');

  const addSigRow = (leftText, leftStyle, rightText, rightStyle, height = 22) => {
    const rNum = rows.length + 1;
    const cells = new Array(numCols).fill(null);
    cells[0] = { v: leftText, s: leftStyle };
    cells[rightStartCol] = { v: rightText, s: rightStyle };
    rows.push({ height, cells });
    if (leftEndCol > 0) {
      merges.push(`${cellRef(rNum, 0)}:${cellRef(rNum, leftEndCol)}`);
    }
    if (rightStartCol < lastCol) {
      merges.push(`${cellRef(rNum, rightStartCol)}:${cellRef(rNum, lastCol)}`);
    }
  };

  rows.push({ height: 12, cells: [] });
  addSigRow('បានឃើញ និង...........', 1, rightLunar, 13, 24);
  addSigRow(leftLunar, 13, rightSolar, 13, 23);
  addSigRow(leftSolar, 13, reporterTitle, 25, 25);
  addSigRow(directorTitle, 25, '', 25, 25);
}

/**
 * 1. Export Leave Records to Styled Official Excel (.xlsx) matching OfficialLeaveDocument.jsx
 */
export async function exportLeaveToExcel(records = [], monthLabel = 'កក្កដា ២០២៦', metadata = {}, options = {}) {
  const isMobileWysiwyg = Boolean(options?.mobileWysiwyg);
  const [logoBytes, dividerPngBytes] = await Promise.all([
    options.logoBytes || loadOfficialLogoBytes(),
    isMobileWysiwyg ? loadRoyalDividerPngBytes('#000000') : Promise.resolve(null)
  ]);
  const hasLogo = Boolean(logoBytes && logoBytes.length > 0);
  const numCols = 7;
  const colWidths = options.compactReasonColumn
    ? [6, 22, 9, 28, 13, 17, 10]
    : [6, 23, 9, 26, 13, 15, 10];
  const rows = [];
  const merges = [];
  const extraImages = [];
  const monthKey = options.monthKey || metadata.currentMonth || '2026-07';
  const useKhmer = options.useKhmerNumerals !== false;
  const fmt = (n) => (useKhmer ? toKhmerDigits(n) : String(n));
  const sortedRecords = sortRecordsByDateAsc(records);

  const reportDates = getMonthEndReportDates(monthKey, {
    watName: metadata.wat,
    customLunarTemplate: metadata.lunarDateHeader,
    useKhmerNumerals: useKhmer
  });

  // 1. Official Ministry & Kingdom Header
  appendOfficialHeader(
    rows,
    merges,
    numCols,
    metadata,
    false,
    hasLogo,
    isMobileWysiwyg ? { mobileWysiwyg: true, dividerPngBytes, extraImages, colWidths } : {}
  );

  // 2. Centered 3-Line Report Title (matching OfficialLeaveDocument.jsx)
  const title1Row = rows.length + 1;
  rows.push({ height: 24, cells: [{ v: 'របាយការណ៍', s: 2 }] });
  merges.push(`${cellRef(title1Row, 0)}:${cellRef(title1Row, numCols - 1)}`);

  const titleMidRow = rows.length + 1;
  rows.push({ height: 23, cells: [{ v: 'ស្ដីពី', s: 2 }] });
  merges.push(`${cellRef(titleMidRow, 0)}:${cellRef(titleMidRow, numCols - 1)}`);

  const title2Text = options.customPeriodTitle || `ចំនួនសមណសិស្សសុំច្បាប់ ក្នុងខែ${monthLabel}`;
  const title2Row = rows.length + 1;
  rows.push({ height: 25, cells: [{ v: title2Text, s: 2 }] });
  merges.push(`${cellRef(title2Row, 0)}:${cellRef(title2Row, numCols - 1)}`);

  rows.push(makeTableTopSpacerRow(numCols, 10));

  // 3. Table Header Row
  const sixthColHeader = options.dateColumnHeader || (options.compactReasonColumn ? 'ចំនួនឈប់សរុប' : 'កាលបរិច្ឆេទ');
  const headers = ['ល.រ', 'គោត្តនាម-និងនាម', 'ថ្នាក់', 'មូលហេតុ', 'ចំនួនឈប់', sixthColHeader, 'ផ្សេងៗ'];
  rows.push({
    height: 28,
    cells: headers.map(h => ({ v: h, s: 4 }))
  });

  // 4. Table Body Rows
  if (sortedRecords.length === 0) {
    const emptyRow = rows.length + 1;
    const cells = new Array(numCols).fill(null).map((_, idx) => ({
      v: idx === 0 ? 'មិនទាន់មានទិន្នន័យច្បាប់សម្រាប់ខែនេះនៅឡើយទេ។' : '',
      s: 5
    }));
    rows.push({ height: 28, cells });
    merges.push(`${cellRef(emptyRow, 0)}:${cellRef(emptyRow, numCols - 1)}`);
  } else {
    sortedRecords.forEach((r, idx) => {
      const normalizedDate = normalizeRecordDateStr(r.date || '');
      const cleanDate = useKhmer ? toKhmerDigits(normalizedDate) : normalizedDate;
      const cleanReasonText = String(r.reason || '').replace(/\s+/g, ' ').trim();
      const rowVals = [
        fmt(idx + 1),
        r.name || '',
        useKhmer ? toKhmerDigits(r.grade || '') : (r.grade || ''),
        cleanReasonText,
        r.duration || '',
        cleanDate,
        r.note || ''
      ];
      rows.push({
        height: isMobileWysiwyg ? estimateTableRowHeight(rowVals, colWidths, 25) : 25,
        cells: [
          { v: rowVals[0], s: 5 },
          { v: rowVals[1], s: 6 },
          { v: rowVals[2], s: 5 },
          { v: rowVals[3], s: 6 },
          { v: rowVals[4], s: 5 },
          { v: rowVals[5], s: 5 },
          { v: rowVals[6], s: 5 }
        ]
      });
    });
  }

  // 5. Summary Count Line (Regular Khmer OS Siemreap matching original template)
  rows.push({ height: 10, cells: [] });
  const sumRowNum = rows.length + 1;
  const monthNameOnly = String(monthLabel || '').trim().split(/\s+/)[0] || monthLabel;
  const sumText = options.customSummaryText || `ចំនួនសមណសិស្សសុំច្បាប់ក្នុងខែ${monthNameOnly} សរុប ${fmt(sortedRecords.length)}អង្គ`;
  rows.push({
    height: isMobileWysiwyg ? estimateExcelRowHeight(sumText, colWidths.reduce((a, b) => a + b, 0), { minHeight: 24 }) : 24,
    cells: [{ v: sumText, s: 0 }]
  });
  merges.push(`${cellRef(sumRowNum, 0)}:${cellRef(sumRowNum, numCols - 1)}`);

  // 6. Official Signatures & Dates Block
  appendOfficialSignatures(rows, merges, numCols, metadata, reportDates, false);

  downloadStyledXlsx({
    sheetName: 'ច្បាប់សមណសិស្ស',
    colWidths,
    rows,
    merges,
    fileName: `របាយការណ៍ច្បាប់សមណសិស្ស_${String(monthLabel).replace(/\s+/g, '_')}.xlsx`,
    logoBytes,
    ...(isMobileWysiwyg ? { extraImages } : {})
  });
}

/**
 * 2. Export ID Card Purchase Records to Styled Official Excel (.xlsx) matching OfficialIdCardDocument.jsx
 */
export async function exportIdCardToExcel(records = [], monthLabel = 'កក្កដា ២០២៦', metadata = {}, options = {}) {
  const isMobileWysiwyg = Boolean(options?.mobileWysiwyg);
  const [logoBytes, dividerPngBytes] = await Promise.all([
    options.logoBytes || loadOfficialLogoBytes(),
    isMobileWysiwyg ? loadRoyalDividerPngBytes('#000000') : Promise.resolve(null)
  ]);
  const hasLogo = Boolean(logoBytes && logoBytes.length > 0);
  const numCols = 7;
  const colWidths = [6, 22, 10, 19, 10, 16, 16];
  const rows = [];
  const merges = [];
  const extraImages = [];
  const monthKey = options.monthKey || metadata.currentMonth || '2026-07';
  const useKhmer = options.useKhmerNumerals !== false;
  const fmt = (n) => (useKhmer ? toKhmerDigits(n) : String(n));
  const sortedRecords = sortRecordsByDateAsc(records);
  const totalAmount = sortedRecords.reduce((sum, r) => sum + (Number(r.price) || 0), 0);

  const reportDates = getMonthEndReportDates(monthKey, {
    watName: metadata.wat,
    customLunarTemplate: metadata.lunarDateHeader,
    useKhmerNumerals: useKhmer
  });

  // 1. Official Ministry & Kingdom Header
  appendOfficialHeader(
    rows,
    merges,
    numCols,
    metadata,
    false,
    hasLogo,
    isMobileWysiwyg ? { mobileWysiwyg: true, dividerPngBytes, extraImages, colWidths } : {}
  );

  // 2. Centered 3-Line Report Title (matching OfficialIdCardDocument.jsx)
  const title1Row = rows.length + 1;
  rows.push({ height: 24, cells: [{ v: 'របាយការណ៍', s: 2 }] });
  merges.push(`${cellRef(title1Row, 0)}:${cellRef(title1Row, numCols - 1)}`);

  const titleMidRow = rows.length + 1;
  rows.push({ height: 23, cells: [{ v: 'ស្ដីពី', s: 2 }] });
  merges.push(`${cellRef(titleMidRow, 0)}:${cellRef(titleMidRow, numCols - 1)}`);

  const title2Text = options.customPeriodTitle || `តារាងរាយនាមសមណសិស្ស បង់ថ្លៃទិញ (ID) កាតក្នុងខែ${monthLabel}`;
  const title2Row = rows.length + 1;
  rows.push({ height: 25, cells: [{ v: title2Text, s: 2 }] });
  merges.push(`${cellRef(title2Row, 0)}:${cellRef(title2Row, numCols - 1)}`);

  rows.push(makeTableTopSpacerRow(numCols, 10));

  // 3. Table Header Row
  const headers = ['ល.រ', 'គោត្តនាម-និងនាម', 'ថ្នាក់', 'បរិយាយ', 'ចំនួន', 'តម្លៃ', 'កាលបរិច្ឆេទ'];
  rows.push({
    height: 28,
    cells: headers.map(h => ({ v: h, s: 4 }))
  });

  // 4. Table Body Rows
  if (sortedRecords.length === 0) {
    const emptyRow = rows.length + 1;
    const cells = new Array(numCols).fill(null).map((_, idx) => ({
      v: idx === 0 ? 'មិនទាន់មានទិន្នន័យសមណសិស្សទិញកាត ID សម្រាប់ខែនេះនៅឡើយទេ។' : '',
      s: 5
    }));
    rows.push({ height: 28, cells });
    merges.push(`${cellRef(emptyRow, 0)}:${cellRef(emptyRow, numCols - 1)}`);
  } else {
    sortedRecords.forEach((r, idx) => {
      const normalizedDate = normalizeRecordDateStr(r.date || '');
      const displayDate = useKhmer ? toKhmerDigits(normalizedDate) : normalizedDate;
      const priceText = formatKhmerCurrency(r.price || 0, useKhmer);
      const rowVals = [
        fmt(idx + 1),
        r.name || '',
        useKhmer ? toKhmerDigits(r.grade || '') : (r.grade || ''),
        r.item || 'មួយឈុត',
        fmt(r.qty || 1),
        priceText,
        displayDate
      ];
      rows.push({
        height: isMobileWysiwyg ? estimateTableRowHeight(rowVals, colWidths, 25) : 25,
        cells: [
          { v: rowVals[0], s: 5 },
          { v: rowVals[1], s: 6 },
          { v: rowVals[2], s: 5 },
          { v: rowVals[3], s: 5 },
          { v: rowVals[4], s: 5 },
          { v: rowVals[5], s: isMobileWysiwyg && priceText.length > 13 ? 39 : 7 },
          { v: rowVals[6], s: 5 }
        ]
      });
    });
  }

  // 5. Total Footer Row inside table (សរុប merged A..E)
  const totalAmountText = formatKhmerCurrency(totalAmount, useKhmer);
  const totalRowNum = rows.length + 1;
  rows.push({
    height: 27,
    cells: [
      { v: 'សរុប', s: 9 },
      { v: '', s: 9 },
      { v: '', s: 9 },
      { v: '', s: 9 },
      { v: '', s: 9 },
      { v: totalAmountText, s: isMobileWysiwyg && totalAmountText.length > 13 ? 40 : 18 },
      { v: '', s: 9 }
    ]
  });
  merges.push(`${cellRef(totalRowNum, 0)}:${cellRef(totalRowNum, 4)}`);

  // 6. Summary Statement Line below table
  rows.push({ height: 10, cells: [] });
  const sumRowNum = rows.length + 1;
  const sumText = options.customSummaryText || (
    `សរុបសមណសិស្សទិញ (ID) កាត ចំនួន ${fmt(sortedRecords.length)} អង្គ សរុបទឹកប្រាក់ចំនួន ${totalAmountText}។`
  );
  rows.push({
    height: isMobileWysiwyg ? estimateExcelRowHeight(sumText, colWidths.reduce((a, b) => a + b, 0), { minHeight: 24 }) : 24,
    cells: [{ v: sumText, s: 0 }]
  });
  merges.push(`${cellRef(sumRowNum, 0)}:${cellRef(sumRowNum, numCols - 1)}`);

  // 7. Official Signatures & Dates Block
  appendOfficialSignatures(rows, merges, numCols, metadata, reportDates, false);

  downloadStyledXlsx({
    sheetName: 'ទិញកាត ID',
    colWidths,
    rows,
    merges,
    fileName: `តារាងបង់ថ្លៃទិញកាត_ID_${String(monthLabel).replace(/\s+/g, '_')}.xlsx`,
    logoBytes,
    ...(isMobileWysiwyg ? { extraImages } : {})
  });
}

/**
 * 3. Export Financial Records (Income + Expense) to Styled Official Excel (.xlsx) matching OfficialFinanceDocument.jsx
 */
export async function exportFinanceToExcel(financeData = { income: [], expense: [] }, monthLabel = 'កក្កដា ២០២៦', metadata = {}, options = {}) {
  const isMobileWysiwyg = Boolean(options?.mobileWysiwyg);
  const [logoBytes, dividerPngBytes] = await Promise.all([
    options.logoBytes || loadOfficialLogoBytes(),
    isMobileWysiwyg ? loadRoyalDividerPngBytes('#000000') : Promise.resolve(null)
  ]);
  const hasLogo = Boolean(logoBytes && logoBytes.length > 0);
  const numCols = 6;
  const colWidths = [6, 44, 15, 13, 16, 15];
  const rows = [];
  const merges = [];
  const extraImages = [];
  const monthKey = options.monthKey || metadata.currentMonth || '2026-07';
  const useKhmer = options.useKhmerNumerals !== false;
  const fmt = (n) => (useKhmer ? toKhmerDigits(n) : String(n));

  const incomeList = financeData?.income || [];
  const expenseList = financeData?.expense || [];
  const categoryFilter = options.categoryFilter || 'all';
  const showIncomeTable = categoryFilter !== 'expense';
  const showExpenseTable = categoryFilter !== 'income';

  const incomeTotals = sumByCurrency(incomeList);
  const expenseTotals = sumByCurrency(expenseList);
  const totalIncome = incomeList.reduce((sum, item) => sum + (Number(item.total) || 0), 0);
  const totalExpense = expenseList.reduce((sum, item) => sum + (Number(item.total) || 0), 0);
  const balanceTotals = combineCurrencyTotals(incomeTotals, expenseTotals, -1);
  const isDeficit = typeof options.isDeficitOverride === 'boolean'
    ? options.isDeficitOverride
    : isFinanceDeficit(balanceTotals, totalIncome - totalExpense);

  const reportDates = getMonthEndReportDates(monthKey, {
    watName: metadata.wat,
    customLunarTemplate: metadata.lunarDateHeader,
    useKhmerNumerals: useKhmer
  });

  // 1. Official Ministry & Kingdom Header
  appendOfficialHeader(
    rows,
    merges,
    numCols,
    metadata,
    false,
    hasLogo,
    isMobileWysiwyg ? { mobileWysiwyg: true, preserveSchoolPrefix: true, dividerPngBytes, extraImages, colWidths } : {}
  );

  // 2. Centered 3-Line Report Title (matching OfficialFinanceDocument.jsx)
  const rTitle1 = rows.length + 1;
  rows.push({ height: 24, cells: [{ v: 'របាយការណ៍', s: 2 }] });
  merges.push(`${cellRef(rTitle1, 0)}:${cellRef(rTitle1, numCols - 1)}`);

  const rTitle2 = rows.length + 1;
  rows.push({ height: 23, cells: [{ v: 'ស្ដីពី', s: 2 }] });
  merges.push(`${cellRef(rTitle2, 0)}:${cellRef(rTitle2, numCols - 1)}`);

  const title3Text = options.customPeriodTitle || `តារាងចំណូលចំណាយប្រចាំខែ${monthLabel}`;
  const rTitle3 = rows.length + 1;
  rows.push({ height: 25, cells: [{ v: title3Text, s: 2 }] });
  merges.push(`${cellRef(rTitle3, 0)}:${cellRef(rTitle3, numCols - 1)}`);

  rows.push(makeTableTopSpacerRow(numCols, 10));

  const tableHeaders = ['ល.រ', 'បរិយាយ', 'ចំនួន', 'តម្លៃរាយ', 'តម្លៃសរុប', 'ផ្សេងៗ'];
  const pickMoneyStyle = (txt, normalStyle, compactStyle, threshold = 13) =>
    isMobileWysiwyg && String(txt || '').trim().length > threshold ? compactStyle : normalStyle;

  // 3. Section 1: ចំណូល (Income) inside Unified 6-Column Table
  if (showIncomeTable) {
    const incSecRow = rows.length + 1;
    rows.push({
      height: 25,
      cells: new Array(numCols).fill(null).map((_, idx) => ({ v: idx === 0 ? 'ចំណូល' : '', s: 4 }))
    });
    merges.push(`${cellRef(incSecRow, 0)}:${cellRef(incSecRow, numCols - 1)}`);

    rows.push({
      height: 25,
      cells: tableHeaders.map(h => ({ v: h, s: 4 }))
    });

    incomeList.forEach((item, idx) => {
      const unitText = item.unitPrice ? formatMoney(item.unitPrice, item.currency, useKhmer) : '';
      const displayTotal = item.totalLabel && (!item.total || Number(item.total) === 0)
        ? (useKhmer ? toKhmerDigits(item.totalLabel) : item.totalLabel)
        : formatMoney(item.total, item.currency, useKhmer);
      const rowVals = [fmt(idx + 1), item.desc || '', item.qty || '', unitText, displayTotal, item.note || ''];
      rows.push({
        height: isMobileWysiwyg ? estimateTableRowHeight(rowVals, colWidths, 24) : 23,
        cells: [
          { v: rowVals[0], s: 5 },
          { v: rowVals[1], s: 6 },
          { v: rowVals[2], s: 5 },
          { v: rowVals[3], s: pickMoneyStyle(unitText, 7, 39, 11) },
          { v: rowVals[4], s: pickMoneyStyle(displayTotal, 7, 39, 13) },
          { v: rowVals[5], s: 5 }
        ]
      });
    });

    // Subtotal Income Row (សរុបចំណូល merged A..D)
    const inKindNote = incomeList.some(it => it?.totalLabel)
      ? incomeList.map(it => it.totalLabel).filter(Boolean).join(', ')
      : '';
    const subIncText = formatCurrencyTotals(incomeTotals, useKhmer);
    const subIncRow = rows.length + 1;
    rows.push({
      height: isMobileWysiwyg ? Math.max(26, estimateExcelRowHeight(inKindNote, colWidths[5], { minHeight: 26 })) : 25,
      cells: [
        { v: 'សរុបចំណូល', s: 9 },
        { v: '', s: 9 },
        { v: '', s: 9 },
        { v: '', s: 9 },
        { v: subIncText, s: pickMoneyStyle(subIncText, 18, 40, 13) },
        { v: inKindNote, s: 5 }
      ]
    });
    merges.push(`${cellRef(subIncRow, 0)}:${cellRef(subIncRow, 3)}`);
  }

  // 4. Section 2: ចំណាយ (Expense) inside Unified 6-Column Table
  if (showExpenseTable) {
    const expSecRow = rows.length + 1;
    rows.push({
      height: 25,
      cells: new Array(numCols).fill(null).map((_, idx) => ({ v: idx === 0 ? 'ចំណាយ' : '', s: 4 }))
    });
    merges.push(`${cellRef(expSecRow, 0)}:${cellRef(expSecRow, numCols - 1)}`);

    rows.push({
      height: 25,
      cells: tableHeaders.map(h => ({ v: h, s: 4 }))
    });

    expenseList.forEach((item, idx) => {
      const unitText = item.unitPrice ? formatMoney(item.unitPrice, item.currency, useKhmer) : '';
      const displayTotal = item.totalLabel && (!item.total || Number(item.total) === 0)
        ? (useKhmer ? toKhmerDigits(item.totalLabel) : item.totalLabel)
        : formatMoney(item.total, item.currency, useKhmer);
      const rowVals = [fmt(idx + 1), item.desc || '', item.qty || '', unitText, displayTotal, item.note || ''];
      rows.push({
        height: isMobileWysiwyg ? estimateTableRowHeight(rowVals, colWidths, 24) : 23,
        cells: [
          { v: rowVals[0], s: 5 },
          { v: rowVals[1], s: 6 },
          { v: rowVals[2], s: 5 },
          { v: rowVals[3], s: pickMoneyStyle(unitText, 7, 39, 11) },
          { v: rowVals[4], s: pickMoneyStyle(displayTotal, 7, 39, 13) },
          { v: rowVals[5], s: 5 }
        ]
      });
    });

    // Subtotal Expense Row (សរុបចំណាយ merged A..D)
    const expLabelStyle = isDeficit ? 26 : 9;
    const subExpText = formatExpenseTotals(expenseTotals, isDeficit, useKhmer);
    const subExpRow = rows.length + 1;
    rows.push({
      height: 26,
      cells: [
        { v: 'សរុបចំណាយ', s: expLabelStyle },
        { v: '', s: expLabelStyle },
        { v: '', s: expLabelStyle },
        { v: '', s: expLabelStyle },
        { v: subExpText, s: pickMoneyStyle(subExpText, isDeficit ? 19 : 18, isDeficit ? 41 : 40, 13) },
        { v: '', s: 9 }
      ]
    });
    merges.push(`${cellRef(subExpRow, 0)}:${cellRef(subExpRow, 3)}`);
  }

  // 5. Official Signatures & Dates Block
  appendOfficialSignatures(rows, merges, numCols, metadata, reportDates, true);

  downloadStyledXlsx({
    sheetName: 'ចំណូល-ចំណាយ',
    colWidths,
    rows,
    merges,
    fileName: `របាយការណ៍ចំណូលចំណាយ_${String(monthLabel).replace(/\s+/g, '_')}.xlsx`,
    logoBytes,
    ...(isMobileWysiwyg ? { extraImages } : {})
  });
}

/**
 * 4. Export Official Summary Financial Report (របាយការណ៍ចំណូលចំណាយសង្ខេប) to Styled Excel (.xlsx)
 * matching the 1-page 5-column summary DOCX templates (July & September 2026)
 */
export async function exportFinanceSummaryReportToExcel(
  financeData = { income: [], expense: [] },
  monthLabel = 'កក្កដា ២០២៦',
  metadata = {},
  options = {}
) {
  const isMobileWysiwyg = Boolean(options?.mobileWysiwyg);
  const [logoBytes, dividerPngBytes] = await Promise.all([
    options.logoBytes || loadOfficialLogoBytes(),
    isMobileWysiwyg ? loadRoyalDividerPngBytes('#000000') : Promise.resolve(null)
  ]);
  const hasLogo = Boolean(logoBytes && logoBytes.length > 0);
  const numCols = 5;
  const colWidths = [8, 46, 17, 22, 20];
  const rows = [];
  const merges = [];
  const extraImages = [];
  const monthKey = options.monthKey || metadata.currentMonth || '2026-07';
  const useKhmer = options.useKhmerNumerals !== false;

  const summaryModel = buildFinanceSummaryModel(financeData, {
    monthKey,
    monthName: options.monthName || '',
    yearDisplay: options.yearDisplay || '',
    periodMode: options.periodMode || 'month',
    useKhmerNumerals: useKhmer,
    customSummaryTitle: options.customSummaryTitle || '',
    isDeficitOverride: options.isDeficitOverride ?? null
  });

  const reportDates = getMonthEndReportDates(monthKey, {
    watName: metadata.wat,
    customLunarTemplate: metadata.lunarDateHeader,
    useKhmerNumerals: useKhmer
  });

  const { isDeficit } = summaryModel;
  const pickSummaryMoneyStyle = (txt, normalStyle, compactStyle, threshold = 16) =>
    isMobileWysiwyg && String(txt || '').trim().length > threshold ? compactStyle : normalStyle;

  // 1. Official Ministry & Kingdom Header
  appendOfficialHeader(
    rows,
    merges,
    numCols,
    metadata,
    false,
    hasLogo,
    isMobileWysiwyg ? { mobileWysiwyg: true, preserveSchoolPrefix: true, dividerPngBytes, extraImages, colWidths } : {}
  );

  // 2. Centered 3-Line Report Title
  const rTitle1 = rows.length + 1;
  rows.push({ height: 24, cells: [{ v: 'របាយការណ៍', s: 2 }] });
  merges.push(`${cellRef(rTitle1, 0)}:${cellRef(rTitle1, numCols - 1)}`);

  const rTitle2 = rows.length + 1;
  rows.push({ height: 23, cells: [{ v: 'ស្ដីពី', s: 2 }] });
  merges.push(`${cellRef(rTitle2, 0)}:${cellRef(rTitle2, numCols - 1)}`);

  const rTitle3 = rows.length + 1;
  rows.push({ height: 24, cells: [{ v: summaryModel.reportTitle, s: 25 }] });
  merges.push(`${cellRef(rTitle3, 0)}:${cellRef(rTitle3, numCols - 1)}`);

  rows.push(makeTableTopSpacerRow(numCols, 10));

  // 3. Unified 5-Column Summary Table
  const tableHeaders = ['ល.រ', 'បរិយាយ', 'ចំនួន', 'ចំនួនថវិកា', 'ផ្សេងៗ'];
  rows.push({
    height: 30,
    cells: tableHeaders.map(h => ({ v: h, s: 16 }))
  });

  // Income Rows 1 & 2
  summaryModel.incomeRows.forEach(r => {
    const rowVals = [r.no, r.desc, r.qty, r.amountText, r.note || ''];
    rows.push({
      height: isMobileWysiwyg ? estimateTableRowHeight(rowVals, colWidths, 28) : 28,
      cells: [
        { v: r.no, s: 5 },
        { v: r.desc, s: 6 },
        { v: r.qty, s: 5 },
        { v: r.amountText, s: pickSummaryMoneyStyle(r.amountText, 7, 39, 16) },
        { v: r.note || '', s: 5 }
      ]
    });
  });

  // Subtotal Income Row (merged A..C)
  const subIncRow = rows.length + 1;
  rows.push({
    height: isMobileWysiwyg ? Math.max(30, estimateExcelRowHeight(summaryModel.inKindNotes || '', colWidths[4], { minHeight: 30 })) : 30,
    cells: [
      { v: summaryModel.totalIncomeLabel, s: 9 },
      { v: '', s: 9 },
      { v: '', s: 9 },
      { v: summaryModel.totalIncomeText, s: pickSummaryMoneyStyle(summaryModel.totalIncomeText, 18, 40, 16) },
      { v: summaryModel.inKindNotes || '', s: 5 }
    ]
  });
  merges.push(`${cellRef(subIncRow, 0)}:${cellRef(subIncRow, 2)}`);

  // Expense Rows 1 & 2
  summaryModel.expenseRows.forEach(r => {
    const rowVals = [r.no, r.desc, r.qty, r.amountText, r.note || ''];
    rows.push({
      height: isMobileWysiwyg ? estimateTableRowHeight(rowVals, colWidths, 28) : 28,
      cells: [
        { v: r.no, s: 5 },
        { v: r.desc, s: 6 },
        { v: r.qty, s: 5 },
        { v: r.amountText, s: pickSummaryMoneyStyle(r.amountText, 7, 39, 16) },
        { v: r.note || '', s: 5 }
      ]
    });
  });

  // Subtotal Expense Row (merged A..C)
  const deficitLabelStyle = isDeficit ? 26 : 9;
  const subExpRow = rows.length + 1;
  rows.push({
    height: 30,
    cells: [
      { v: summaryModel.totalExpenseLabel, s: deficitLabelStyle },
      { v: '', s: deficitLabelStyle },
      { v: '', s: deficitLabelStyle },
      { v: summaryModel.totalExpenseText, s: pickSummaryMoneyStyle(summaryModel.totalExpenseText, isDeficit ? 19 : 18, isDeficit ? 41 : 40, 16) },
      { v: '', s: 5 }
    ]
  });
  merges.push(`${cellRef(subExpRow, 0)}:${cellRef(subExpRow, 2)}`);

  // Final Net Balance Row (merged A..C, double-underlined Moul value)
  const balRow = rows.length + 1;
  rows.push({
    height: isMobileWysiwyg ? Math.max(32, estimateExcelRowHeight(summaryModel.inKindNotes || '', colWidths[4], { minHeight: 32 })) : 32,
    cells: [
      { v: summaryModel.balanceLabel, s: deficitLabelStyle },
      { v: '', s: deficitLabelStyle },
      { v: '', s: deficitLabelStyle },
      { v: summaryModel.balanceText, s: pickSummaryMoneyStyle(summaryModel.balanceText, isDeficit ? 21 : 20, isDeficit ? 43 : 42, 16) },
      { v: summaryModel.inKindNotes || '', s: 5 }
    ]
  });
  merges.push(`${cellRef(balRow, 0)}:${cellRef(balRow, 2)}`);

  // 4. Official Signatures & Dates Block
  appendOfficialSignatures(rows, merges, numCols, metadata, reportDates, true);

  downloadStyledXlsx({
    sheetName: 'សង្ខេបចំណូលចំណាយ',
    colWidths,
    rows,
    merges,
    fileName: `របាយការណ៍ចំណូលចំណាយសង្ខេប_${String(monthLabel).replace(/\s+/g, '_')}.xlsx`,
    logoBytes,
    orientation: 'landscape',
    ...(isMobileWysiwyg ? { extraImages } : {})
  });
}

/**
 * Dual-file Excel exporter for PC Finance:
 * File 1: Full Detailed Finance Report (.xlsx)
 * File 2: Summary Finance Report (.xlsx)
 */
export async function exportFinanceDualExcel(
  financeData = { income: [], expense: [] },
  monthLabel = 'កក្កដា ២០២៦',
  metadata = {},
  options = {}
) {
  const logoBytes = options.logoBytes || (await loadOfficialLogoBytes());
  const sharedOptions = { ...options, logoBytes };
  await exportFinanceToExcel(financeData, monthLabel, metadata, sharedOptions);
  await new Promise(resolve => setTimeout(resolve, 400));
  const summarySourceData = options.summaryFinanceData || financeData;
  await exportFinanceSummaryReportToExcel(summarySourceData, monthLabel, metadata, sharedOptions);
}

/**
 * Export Administrative Narrative Report (Monthly / Semester 1 / Semester 2 / Annual) to Styled Excel (.xlsx)
 */
export async function exportAdminReportToExcel(displayModel, metadata = {}, options = {}) {
  const isMobileWysiwyg = Boolean(options?.mobileWysiwyg);
  const includeHist = Boolean(displayModel.includeHistory && displayModel.schoolHistory);
  const [logoBytes, dividerPngBytes] = await Promise.all([
    includeHist ? Promise.resolve(null) : loadOfficialLogoBytes(),
    isMobileWysiwyg ? loadRoyalDividerPngBytes('#002060') : Promise.resolve(null)
  ]);
  const hasLogo = Boolean(!includeHist && logoBytes && logoBytes.length > 0);
  const resolvedOrder = displayModel.resolvedOrder || {
    top: includeHist
      ? ['background', 'management', 'stats', 'progress', 'challenges', 'directions', 'conclusion']
      : ['management', 'stats', 'progress', 'challenges', 'directions', 'conclusion'],
    progressSub: includeHist
      ? ['activities', 'admin_docs', 'history_table', 'appendix']
      : ['activities', 'admin_docs', 'appendix'],
    challengesSub: ['challenges', 'solutions', 'requests']
  };
  const secNums = displayModel.sectionNumbers || {
    background: includeHist ? 'I' : null,
    management: includeHist ? 'II' : 'I',
    stats: includeHist ? 'III' : 'II',
    progress: includeHist ? 'IV' : 'III',
    challenges: includeHist ? 'V' : 'IV',
    directions: includeHist ? 'VI' : 'V',
    conclusion: includeHist ? 'VII' : 'VI'
  };
  const chalHeadings = displayModel.challengesSubHeadings || {
    challenges: '១-បញ្ហាប្រឈម',
    solutions: '២-ដំណោះស្រាយ',
    requests: '៣-សំណូមពរ'
  };
  const rows = [];
  const merges = [];
  const extraImages = [];
  const numCols = includeHist ? 8 : 5;
  const colWidths = includeHist ? [7, 18, 15, 15, 15, 15, 16, 12] : [12, 30, 19, 19, 19];
  const fullSpanWidth = colWidths.reduce((a, b) => a + b, 0);
  const fmtNum = (n) => toKhmerDigits(n);

  const pushFullRow = (text, styleIdx = 0, height = 24, richOpts = null) => {
    const rNum = rows.length + 1;
    const rawStr = String(text ?? '');
    const cleanStr = stripInlineFormatMarkers(rawStr);
    const resolvedHeight = isMobileWysiwyg
      ? estimateExcelRowHeight(cleanStr, fullSpanWidth, { minHeight: height })
      : height;
    let cellObj = { v: cleanStr, s: styleIdx };
    if (isMobileWysiwyg && richOpts) {
      if (Array.isArray(richOpts.explicitRuns) && richOpts.explicitRuns.length > 0) {
        cellObj = { s: styleIdx, richRuns: richOpts.explicitRuns };
      } else {
        const runs = buildExcelRichRuns(rawStr, richOpts);
        if (runs) cellObj = { s: styleIdx, richRuns: runs };
      }
    }
    rows.push({
      height: resolvedHeight,
      cells: [cellObj]
    });
    merges.push(`${cellRef(rNum, 0)}:${cellRef(rNum, numCols - 1)}`);
  };

  const pushSectionRow = (headingText) => {
    if (!isMobileWysiwyg) {
      pushFullRow(headingText, 12, 26);
      return;
    }
    const rm = String(headingText || '').match(/^([IVX]+\.)\s*(.*)$/);
    if (rm) {
      pushFullRow(headingText, 33, 26, {
        explicitRuns: [
          { text: `${rm[1]} `, font: FONT_XL_ROMAN, sizePt: 11.5, bold: true },
          { text: rm[2], font: FONT_XL_MOUL, sizePt: 11.5 }
        ]
      });
    } else {
      pushFullRow(headingText, 33, 26);
    }
  };

  // 1. Official Ministry & Kingdom Header
  let logoPlacement = null;
  if (isMobileWysiwyg) {
    logoPlacement = appendCenteredNavyHeader({
      rows,
      merges,
      numCols,
      colWidths,
      extraImages,
      dividerPngBytes,
      hasLogo,
      logoSize: { cx: 476250, cy: 476250 },
      leftEndCol: includeHist ? 3 : 2,
      leftLines: [
        { text: 'សាលាអនុគណក្រុងកំពង់ចាម', style: 29, height: 22 },
        { text: 'ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង', style: 29, height: 22 },
        { text: 'ក្រុងកំពង់ចាម', style: 29, height: 22 },
        { text: `លេខ ${displayModel.docNumber || '......................'}ព.ប.ហ.ណ`, style: 31, height: 22 }
      ]
    });
  } else {
    appendOfficialHeader(rows, merges, numCols, metadata, true, hasLogo);
  }

  // 2. Salutation & Recipient
  pushFullRow('សូមក្រាបថ្វាយបង្គំ', isMobileWysiwyg ? 27 : 1, 24);
  pushFullRow(displayModel.recipientTitle, isMobileWysiwyg ? 28 : 2, 26);
  pushFullRow('ជាទីគោរពសក្ការៈដ៏ខ្ពង់ខ្ពស់!', isMobileWysiwyg ? 45 : 13, 22);
  rows.push({ height: 10, cells: [] });

  // 3. Subject & Intro
  if (isMobileWysiwyg) {
    const subjBody = String(displayModel.subjectText || '');
    const subjBodyRuns = buildExcelRichRuns(subjBody, {
      boldPhrases: [displayModel.periodTitlePhrase],
      highlightMonasticTitles: true,
      baseFont: FONT_XL_SIEMREAP,
      sizePt: 11
    }) || [{ text: stripInlineFormatMarkers(subjBody), font: FONT_XL_SIEMREAP, sizePt: 11 }];
    pushFullRow(`កម្មវត្ថុ៖ ${subjBody}`, 0, 32, {
      explicitRuns: [{ text: 'កម្មវត្ថុ៖ ', font: FONT_XL_MOUL, sizePt: 11 }, ...subjBodyRuns]
    });
    pushFullRow(displayModel.introParagraph, 0, 36, {
      boldPhrases: [displayModel.inPeriodPhrase],
      highlightMonasticTitles: true
    });
  } else {
    pushFullRow(`កម្មវត្ថុ៖ ${displayModel.subjectText}`, 12, 36);
    pushFullRow(displayModel.introParagraph, 0, 42);
  }
  rows.push({ height: 10, cells: [] });

  const richBodyOpts = isMobileWysiwyg ? { highlightMonasticTitles: false } : null;
  const richMonasticOpts = isMobileWysiwyg ? { highlightMonasticTitles: true } : null;

  // Dynamic Option-B Ordered Sections (I..VII, ក..ង, ១-..៣-)
  (resolvedOrder.top || []).forEach(topKey => {
    if (topKey === 'background' && includeHist && displayModel.schoolHistory) {
      pushSectionRow(`${secNums.background || 'I'}. សាវតារ`);
      (displayModel.schoolHistory.backgroundParagraphs || []).forEach(p => {
        const ht = Math.max(42, Math.ceil(String(p || '').length / 100) * 20);
        pushFullRow(p, 0, isMobileWysiwyg ? 28 : ht, richBodyOpts);
      });
      rows.push({ height: 8, cells: [] });
    } else if (topKey === 'management') {
      pushSectionRow(`${secNums.management}. តួនាទី និងភារកិច្ចគណៈគ្រប់គ្រងសាលា`);
      pushFullRow(displayModel.section1Intro, 0, isMobileWysiwyg ? 28 : 38, richMonasticOpts);
      (displayModel.managementRoles || []).forEach((m, idx) => {
        if (isMobileWysiwyg) {
          const { prefix, personal } = splitMonkTitleAndNameExcel(m.name);
          const roleRuns = [
            { text: '- ', font: FONT_XL_SIEMREAP, sizePt: 11 },
            ...(prefix ? [{ text: prefix, font: FONT_XL_SIEMREAP, sizePt: 11 }] : []),
            { text: personal, font: FONT_XL_MOUL, sizePt: 11 },
            { text: `     ${m.role || ''}`, font: FONT_XL_SIEMREAP, sizePt: 11 }
          ];
          pushFullRow(`- ${m.name}     ${m.role}`, 0, 24, { explicitRuns: roleRuns });
        } else {
          pushFullRow(`${fmtNum(idx + 1)}. ${m.name}     ${m.role}`, 0, 24);
        }
      });
      rows.push({ height: 8, cells: [] });
    } else if (topKey === 'stats') {
      pushSectionRow(`${secNums.stats}. ស្ថិតិ គណៈគ្រប់គ្រង គ្រូ និងសមណសិស្ស`);
      pushFullRow('ក-គណៈគ្រប់គ្រង មន្ត្រី គ្រូ', 12, 24);
      const statBullet = isMobileWysiwyg ? '-' : '❖';
      (displayModel.staffStats || []).forEach(line => {
        pushFullRow(`${statBullet} ${line}`, 0, 24, richBodyOpts);
      });
      pushFullRow('ខ-ចំនួនថ្នាក់ សមណសិស្ស', 12, 24);
      (displayModel.studentStatLines || []).forEach(line => {
        pushFullRow(`${statBullet} ${line}`, 0, 24, richBodyOpts);
      });
      rows.push({ height: 8, cells: [] });
    } else if (topKey === 'progress') {
      const cleanSec3 = isMobileWysiwyg
        ? `${secNums.progress}. ${String(displayModel.section3Heading || '').replace(/^[IVX]+\.+\s*/, '')}`
        : displayModel.section3Heading;
      pushSectionRow(cleanSec3);
      (resolvedOrder.progressSub || []).forEach(subKey => {
        if (subKey === 'activities') {
          pushFullRow(displayModel.section3SubAHeading, 12, 24);
          const actBullet = isMobileWysiwyg ? '❖' : '-';
          (displayModel.activities || []).forEach(line => {
            const ht = line.length > 95 ? 42 : 24;
            pushFullRow(`${actBullet} ${line}`, 0, isMobileWysiwyg ? 24 : ht, richBodyOpts);
          });
        } else if (subKey === 'admin_docs') {
          pushFullRow(
            displayModel.section3SubBHeading ||
              'ខ. ការងារគ្រប់គ្រង តាក់តែងលិខិតរដ្ឋបាល កំណត់ហេតុ និងរបាយការណ៍',
            12,
            24
          );
          (displayModel.adminDocLines || []).forEach(line => {
            pushFullRow(`- ${line}`, 0, 24, richBodyOpts);
          });
        } else if (subKey === 'history_table' && includeHist && displayModel.schoolHistory) {
          if (displayModel.schoolHistory.tableIntro) {
            const rawIntro = String(displayModel.schoolHistory.tableIntro || '')
              .trim()
              .replace(/^[ក-អ]\.\s*/, '');
            const prefix = displayModel.section3HistoryPrefix || 'គ.';
            if (isMobileWysiwyg) {
              const introBodyRuns = buildExcelRichRuns(rawIntro, { baseFont: FONT_XL_SIEMREAP, sizePt: 11 }) || [
                { text: stripInlineFormatMarkers(rawIntro), font: FONT_XL_SIEMREAP, sizePt: 11 }
              ];
              pushFullRow(`${prefix} ${rawIntro}`, 0, 32, {
                explicitRuns: [{ text: `${prefix} `, font: FONT_XL_SIEMREAP, sizePt: 11, bold: true }, ...introBodyRuns]
              });
            } else {
              pushFullRow(`${prefix} ${rawIntro}`, 0, 42);
            }
          }
          rows.push({
            height: 26,
            cells: ['ល.រ', 'ឆ្នាំសិក្សា', 'ថ្នាក់មត្តេយ្យ', 'ថ្នាក់ទី១', 'ថ្នាក់ទី២', 'ថ្នាក់ទី៣', 'សរុប', 'ផ្សេងៗ'].map(h => ({ v: h, s: 4 }))
          });
          (displayModel.schoolHistory.rows || []).forEach(r => {
            rows.push({
              height: 24,
              cells: [
                { v: r.no, s: 5 },
                { v: r.academicYearDisplay, s: 5 },
                { v: r.kgText, s: 5 },
                { v: r.g1Text, s: 5 },
                { v: r.g2Text, s: 5 },
                { v: r.g3Text, s: 5 },
                { v: r.totalText, s: 5 },
                { v: r.note || '', s: 5 }
              ]
            });
          });
          if (displayModel.schoolHistory.totals) {
            const t = displayModel.schoolHistory.totals;
            const totNumS = isMobileWysiwyg ? 46 : 9;
            rows.push({
              height: 26,
              cells: [
                { v: '', s: totNumS },
                { v: t.label, s: 9 },
                { v: t.kgText, s: totNumS },
                { v: t.g1Text, s: totNumS },
                { v: t.g2Text, s: totNumS },
                { v: t.g3Text, s: totNumS },
                { v: t.grandTotalText, s: totNumS },
                { v: '', s: totNumS }
              ]
            });
          }
          rows.push({ height: 8, cells: [] });
        } else if (subKey === 'appendix') {
          pushFullRow(displayModel.section3SubCHeading, 12, 24);
          pushFullRow(displayModel.section3SubDHeading, 12, 24);
          (displayModel.appendixItems || []).forEach((line, idx) => {
            pushFullRow(isMobileWysiwyg ? `- ${line}` : `${fmtNum(idx + 1)}. ${line}`, 0, 24, richBodyOpts);
          });
        }
      });
      rows.push({ height: 8, cells: [] });
    } else if (topKey === 'challenges') {
      pushSectionRow(`${secNums.challenges}. បញ្ហាប្រឈម ដំណោះស្រាយ និងសំណូមពរ`);
      const subDataMap = {
        challenges: { heading: chalHeadings.challenges, items: displayModel.challenges || [] },
        solutions: { heading: chalHeadings.solutions, items: displayModel.solutions || [] },
        requests: { heading: chalHeadings.requests, items: displayModel.requests || [] }
      };
      (resolvedOrder.challengesSub || ['challenges', 'solutions', 'requests']).forEach(subKey => {
        const cfg = subDataMap[subKey];
        if (!cfg) return;
        pushFullRow(cfg.heading, 12, 24);
        cfg.items.forEach(line => {
          const ht = line.length > 95 ? 38 : 24;
          pushFullRow(`- ${line}`, 0, isMobileWysiwyg ? 24 : ht, richBodyOpts);
        });
      });
      rows.push({ height: 8, cells: [] });
    } else if (topKey === 'directions') {
      pushSectionRow(`${secNums.directions}. ទិសដៅបន្ត`);
      (displayModel.directions || []).forEach(line => {
        pushFullRow(`- ${line}`, 0, 24, richBodyOpts);
      });
      rows.push({ height: 8, cells: [] });
    } else if (topKey === 'conclusion') {
      pushSectionRow(`${secNums.conclusion}. សន្និដ្ឋាន`);
      pushFullRow(displayModel.conclusionText, 0, isMobileWysiwyg ? 32 : 48, richMonasticOpts);
      rows.push({ height: 8, cells: [] });
    }
  });

  // Closing & Right-side Lunar/Solar Dates & Signer
  pushFullRow(displayModel.closingLine1, 0, 24, richMonasticOpts);
  pushFullRow(displayModel.closingLine2, 0, 24, richMonasticOpts);
  rows.push({ height: 12, cells: [] });
  if (isMobileWysiwyg) {
    const rightStart = Math.floor(numCols / 2);
    const pushRightHalfRow = (text, s, height = 23) => {
      const rNum = rows.length + 1;
      const cells = new Array(numCols).fill(null);
      cells[rightStart] = { v: text || '', s };
      rows.push({ height, cells });
      if (rightStart < numCols - 1) {
        merges.push(`${cellRef(rNum, rightStart)}:${cellRef(rNum, numCols - 1)}`);
      }
    };
    pushRightHalfRow(displayModel.lunarDateLine, 13, 22);
    pushRightHalfRow(displayModel.solarDateLine, 13, 22);
    pushRightHalfRow(displayModel.signerTitle || 'ព្រះនាយក', 1, 26);
  } else {
    pushFullRow(displayModel.lunarDateLine, 13, 22);
    pushFullRow(displayModel.solarDateLine, 13, 22);
    pushFullRow(displayModel.signerTitle || 'ព្រះនាយក', 1, 26);
  }

  downloadStyledXlsx({
    sheetName: 'របាយការណ៍រដ្ឋបាល',
    colWidths,
    rows,
    merges,
    fileName: `របាយការណ៍_${displayModel.shortFileNameTag}.xlsx`,
    logoBytes,
    ...(isMobileWysiwyg ? { logoPlacement, extraImages } : {})
  });
}

/**
 * Export Ministry 10-Row Summary Report (របាយការណ៍សង្ខេបប្រចាំឆ្នាំ) to Styled Excel (.xlsx)
 */
export async function exportMinistrySummaryToExcel(ministryModel, metadata = {}, options = {}) {
  if (!ministryModel) return;
  const isMobileWysiwyg = Boolean(options?.mobileWysiwyg);
  const [logoBytes, dividerPngBytes] = await Promise.all([
    loadOfficialLogoBytes(),
    isMobileWysiwyg ? loadRoyalDividerPngBytes('#000000') : Promise.resolve(null)
  ]);
  const hasLogo = Boolean(logoBytes && logoBytes.length > 0);
  const rows = [];
  const merges = [];
  const extraImages = [];
  const numCols = 4;
  const colWidths = [8, 42, 24, 28];

  appendOfficialHeader(
    rows,
    merges,
    numCols,
    metadata,
    false,
    hasLogo,
    isMobileWysiwyg ? { mobileWysiwyg: true, dividerPngBytes, extraImages, colWidths } : {}
  );

  const titleRow = rows.length + 1;
  rows.push({ height: 28, cells: [{ v: ministryModel.summaryReportTitle, s: 2 }] });
  merges.push(`${cellRef(titleRow, 0)}:${cellRef(titleRow, numCols - 1)}`);

  rows.push(makeTableTopSpacerRow(numCols, 10));

  const headers = ['ល.រ', 'បរិយាយ', 'ចំនួន', 'ផ្សេងៗ'];
  rows.push({
    height: 28,
    cells: headers.map(h => ({ v: h, s: 4 }))
  });

  (ministryModel.summaryRows || []).forEach(r => {
    const descFull = [r.desc, ...(r.subDescLines || []).map(s => `   ${s}`)].join('\n');
    const countFull = [r.count, ...(r.subCountLines || [])].join('\n');
    const isMultiLine = Array.isArray(r.subDescLines) && r.subDescLines.length > 0;
    const rowVals = [r.no, descFull, countFull, r.note || ''];
    rows.push({
      height: isMobileWysiwyg
        ? estimateTableRowHeight(rowVals, colWidths, isMultiLine ? 50 : 26)
        : (isMultiLine ? 58 : 26),
      cells: [
        { v: r.no, s: 5 },
        { v: descFull, s: 6 },
        { v: countFull, s: 5 },
        { v: r.note || '', s: 5 }
      ]
    });
  });

  rows.push({ height: 14, cells: [] });
  const pushSigRow = (leftText, leftStyle, rightText, rightStyle, height = 23) => {
    const rNum = rows.length + 1;
    rows.push({
      height,
      cells: [
        { v: leftText, s: leftStyle },
        { v: '', s: leftStyle },
        { v: rightText, s: rightStyle },
        { v: '', s: rightStyle }
      ]
    });
    merges.push(`${cellRef(rNum, 0)}:${cellRef(rNum, 1)}`);
    merges.push(`${cellRef(rNum, 2)}:${cellRef(rNum, 3)}`);
  };

  pushSigRow('', 13, ministryModel.lunarDateLine || '', 13);
  pushSigRow(`លេខ ${ministryModel.docNumber || '.....................................'}`, 13, ministryModel.solarDateLine || '', 13);
  pushSigRow('បានឃើញ និងឯកភាព', 1, ministryModel.reporterTitle || 'អ្នកធ្វើរបាយការណ៍', 1);
  pushSigRow(ministryModel.lunarDateLine || '', 13, '', 13);
  pushSigRow(ministryModel.solarDateLine || '', 13, '', 13);
  pushSigRow(ministryModel.signerTitle || 'ព្រះនាយក', 1, '', 13);

  downloadStyledXlsx({
    sheetName: 'សង្ខេបប្រចាំឆ្នាំ',
    colWidths,
    rows,
    merges,
    fileName: `របាយការណ៍_${ministryModel.shortSummaryFileNameTag}.xlsx`,
    logoBytes,
    ...(isMobileWysiwyg ? { extraImages } : {})
  });
}

/**
 * Export Ministry Full Annual Report (របាយការណ៍ប្រចាំឆ្នាំ — មន្ទីរ) to Styled Excel (.xlsx)
 */
export async function exportMinistryReportToExcel(ministryModel, metadata = {}, options = {}) {
  if (!ministryModel) return;
  const isMobileWysiwyg = Boolean(options?.mobileWysiwyg);
  const [logoBytes, dividerPngBytes] = await Promise.all([
    loadOfficialLogoBytes(),
    isMobileWysiwyg ? loadRoyalDividerPngBytes('#000000') : Promise.resolve(null)
  ]);
  const hasLogo = Boolean(logoBytes && logoBytes.length > 0);
  const rows = [];
  const merges = [];
  const extraImages = [];
  const numCols = 7;
  const colWidths = [8, 28, 18, 18, 16, 16, 14];
  const fullSpanWidth = colWidths.reduce((a, b) => a + b, 0);

  const secStyle = isMobileWysiwyg ? 33 : 12;
  const subStyle = isMobileWysiwyg ? 35 : 12;
  const bodyStyle = isMobileWysiwyg ? 34 : 0;
  const tblCenterS = isMobileWysiwyg ? 36 : 5;
  const tblLeftS = isMobileWysiwyg ? 37 : 6;
  const tblTotNumS = isMobileWysiwyg ? 38 : 9;

  const pushFullRow = (text, styleIdx = bodyStyle, height = 24, allowRich = false) => {
    const rNum = rows.length + 1;
    const rawStr = String(text ?? '');
    const cleanStr = stripInlineFormatMarkers(rawStr);
    const resolvedHeight = isMobileWysiwyg
      ? estimateExcelRowHeight(cleanStr, fullSpanWidth, { minHeight: height })
      : height;
    let cellObj = { v: cleanStr, s: styleIdx };
    if (isMobileWysiwyg && allowRich) {
      const runs = buildExcelRichRuns(rawStr, { baseFont: FONT_XL_BATTAMBANG, sizePt: 11 });
      if (runs) cellObj = { s: styleIdx, richRuns: runs };
    }
    rows.push({
      height: resolvedHeight,
      cells: [cellObj]
    });
    merges.push(`${cellRef(rNum, 0)}:${cellRef(rNum, numCols - 1)}`);
  };

  appendOfficialHeader(
    rows,
    merges,
    numCols,
    metadata,
    false,
    hasLogo,
    isMobileWysiwyg ? { mobileWysiwyg: true, dividerPngBytes, extraImages, colWidths } : {}
  );

  pushFullRow('របាយការណ៍', 2, 24);
  pushFullRow('ស្តីពី', 2, 23);
  pushFullRow(ministryModel.fullReportTitle, 2, 25);
  rows.push({ height: 8, cells: [] });

  // ក.ព័ត៌មានទូទៅ
  pushFullRow('ក.ព័ត៌មានទូទៅ', secStyle, 26);
  (ministryModel.generalInfoLines || []).forEach(r => {
    const txt = r.value ? `-${r.label}     ${r.value}` : `-${r.label}`;
    pushFullRow(txt, bodyStyle, 24, true);
  });

  // ខ, គ, ឃ, ង, ង.១, ង.២
  pushFullRow('ខ.អំពីសកម្មភាពនៅក្នុងសាលា៖ (គ្រូ និង សមណសិស្ស សិស្ស)', secStyle, 26);
  pushFullRow('ខ.១. សកម្មភាពរបស់គ្រូ', subStyle, 24);
  (ministryModel.teacherActivities || []).forEach(l => pushFullRow(`-${l}`, bodyStyle, 24, true));
  pushFullRow('ខ.២. សកម្មភាពសមណសិស្ស សិស្ស', subStyle, 24);
  (ministryModel.studentActivities || []).forEach(l => pushFullRow(`-${l}`, bodyStyle, 24, true));

  pushFullRow('គ.អំពីសកម្មភាពនៅក្រៅសាលា (គ្រូ និង សមណសិស្ស សិស្ស)', secStyle, 26);
  (ministryModel.outsideActivities || []).forEach(l => pushFullRow(`-${l}`, bodyStyle, 24, true));

  pushFullRow('ឃ.អំពីការទទួលខុសត្រូវរបស់ព្រះគ្រូចៅអធិការ ឬអាណាព្យាបាល៖', secStyle, 26);
  pushFullRow('ឃ.១. ការទទួលខុសត្រូវរបស់ព្រះគ្រូចៅអធិការ', subStyle, 24);
  (ministryModel.abbotResponsibilities || []).forEach(l => pushFullRow(`-${l}`, bodyStyle, isMobileWysiwyg ? 24 : (l.length > 90 ? 38 : 24), true));

  pushFullRow('ង.អំពីសកម្មភាពគណៈគ្រប់គ្រង (ទាំងក្នុង និងក្រៅសាលា)', secStyle, 26);
  (ministryModel.managementActivities || []).forEach(l => pushFullRow(`-${l}`, bodyStyle, isMobileWysiwyg ? 24 : (l.length > 90 ? 44 : 24), true));
  pushFullRow('ង.១. ពុទ្ធិកបណ្ណាល័យ', subStyle, 24);
  (ministryModel.libraryLines || []).forEach(l => pushFullRow(`-${l}`, bodyStyle, 24, true));
  pushFullRow('ង.២. ការទទួលជំនួយពីសប្បុរសជន', subStyle, 24);
  (ministryModel.donationLines || []).forEach(l => pushFullRow(`-${l}`, bodyStyle, 24, true));

  const appendHourlySemTable = (title, tblData) => {
    pushFullRow(title, secStyle, 26);
    rows.push({
      height: 26,
      cells: ['ល.រ', 'បរិយាយ', 'ចំណូលរួម', 'ចំណាយ', 'ចំនួនម៉ោង', 'សមតុល្យ', 'ផ្សេងៗ'].map(h => ({ v: h, s: 4 }))
    });
    (tblData?.rows || []).forEach(r => {
      const vals = [r.no, r.label, r.incomeText, r.expenseText, r.hoursText, r.balanceText, r.note || ''];
      rows.push({
        height: isMobileWysiwyg ? estimateTableRowHeight(vals, colWidths, 24) : 24,
        cells: vals.map(v => ({ v, s: tblCenterS }))
      });
    });
    const totR = rows.length + 1;
    rows.push({
      height: 26,
      cells: [
        { v: 'សមតុល្យសាច់ប្រាក់ចំណូល និងចំណាយនៅសល់', s: 9 },
        { v: '', s: 9 },
        { v: tblData?.sumIncomeText, s: tblTotNumS },
        { v: tblData?.sumExpenseText, s: tblTotNumS },
        { v: tblData?.sumHoursText, s: tblTotNumS },
        { v: tblData?.totalBalanceText, s: tblTotNumS },
        { v: '', s: tblTotNumS }
      ]
    });
    merges.push(`${cellRef(totR, 0)}:${cellRef(totR, 1)}`);
  };

  appendHourlySemTable('ច. ចំណូល-ចំណាយ ប្រាក់ម៉ោង ប្រចាំឆមាសទី១', ministryModel.hourlySem1);
  appendHourlySemTable('ច.១ ចំណូល-ចំណាយ ប្រាក់ម៉ោង ប្រចាំឆមាសទី២', ministryModel.hourlySem2);

  // ច.២
  pushFullRow(`ច.២ ចំណូលចំណាយប្រាក់ម៉ោងប្រចាំឆ្នាំ ${ministryModel.yearKhmer}`, secStyle, 26);
  const hAnnHdrR = rows.length + 1;
  rows.push({
    height: 26,
    cells: ['ល.រ', 'បរិយាយ', 'ចំណូល', 'ចំណាយ', 'ចំនួនម៉ោង', 'សមតុល្យ', ''].map(h => ({ v: h, s: 4 }))
  });
  merges.push(`${cellRef(hAnnHdrR, 5)}:${cellRef(hAnnHdrR, 6)}`);
  (ministryModel.hourlyAnnual?.rows || []).forEach(r => {
    const rNum = rows.length + 1;
    const vals = [r.no, r.label, r.incomeText, r.expenseText, r.hoursText, r.balanceText, ''];
    rows.push({
      height: isMobileWysiwyg ? estimateTableRowHeight(vals, colWidths, 24) : 24,
      cells: vals.map(v => ({ v, s: tblCenterS }))
    });
    merges.push(`${cellRef(rNum, 5)}:${cellRef(rNum, 6)}`);
  });
  const hAnnTotR = rows.length + 1;
  rows.push({
    height: 26,
    cells: [
      { v: 'សមតុល្យសាច់ប្រាក់ចំណូល និងចំណាយនៅសល់', s: 9 },
      { v: '', s: 9 },
      { v: ministryModel.hourlyAnnual?.sumIncomeText, s: tblTotNumS },
      { v: ministryModel.hourlyAnnual?.sumExpenseText, s: tblTotNumS },
      { v: ministryModel.hourlyAnnual?.sumHoursText, s: tblTotNumS },
      { v: ministryModel.hourlyAnnual?.totalBalanceText, s: tblTotNumS },
      { v: '', s: tblTotNumS }
    ]
  });
  merges.push(`${cellRef(hAnnTotR, 0)}:${cellRef(hAnnTotR, 1)}`);
  merges.push(`${cellRef(hAnnTotR, 5)}:${cellRef(hAnnTotR, 6)}`);

  // ច.៣ & ច.៤ Office Supplies Semester Tables
  const appendOfficeSemTable = (title, semData) => {
    pushFullRow(title, secStyle, 26);
    const expHdrR = rows.length + 1;
    rows.push({
      height: 24,
      cells: Array.from({ length: numCols }, (_, i) => ({ v: i === 0 ? 'តារាងចំណាយ' : '', s: 4 }))
    });
    merges.push(`${cellRef(expHdrR, 0)}:${cellRef(expHdrR, numCols - 1)}`);

    const expColHdrR = rows.length + 1;
    rows.push({
      height: 26,
      cells: ['ល.រ', 'បរិយាយ', 'ចំនួន', 'តម្លៃរាយ', 'តម្លៃសរុប', 'ផ្សេងៗ', ''].map(h => ({ v: h, s: 4 }))
    });
    merges.push(`${cellRef(expColHdrR, 5)}:${cellRef(expColHdrR, 6)}`);

    if ((semData?.expenseRows || []).length === 0) {
      const emptyR = rows.length + 1;
      rows.push({
        height: 24,
        cells: Array.from({ length: numCols }, (_, i) => ({ v: i === 0 ? 'គ្មាន' : '', s: tblCenterS }))
      });
      merges.push(`${cellRef(emptyR, 0)}:${cellRef(emptyR, numCols - 1)}`);
    } else {
      (semData.expenseRows || []).forEach(r => {
        const expRowIdx = rows.length + 1;
        const vals = [r.no, r.desc, r.qty, r.unitPriceText, r.amountText, r.note || '', ''];
        rows.push({
          height: isMobileWysiwyg ? estimateTableRowHeight(vals, colWidths, 24) : 24,
          cells: [
            { v: r.no, s: tblCenterS },
            { v: r.desc, s: tblLeftS },
            { v: r.qty, s: tblCenterS },
            { v: r.unitPriceText, s: tblCenterS },
            { v: r.amountText, s: tblCenterS },
            { v: r.note || '', s: tblCenterS },
            { v: '', s: tblCenterS }
          ]
        });
        merges.push(`${cellRef(expRowIdx, 5)}:${cellRef(expRowIdx, 6)}`);
      });
    }

    const expTotR = rows.length + 1;
    rows.push({
      height: 26,
      cells: [
        { v: 'ចំណាយសរុប', s: 9 },
        { v: '', s: 9 },
        { v: '', s: 9 },
        { v: '', s: 9 },
        { v: semData?.totalExpenseText, s: tblTotNumS },
        { v: '', s: tblTotNumS },
        { v: '', s: tblTotNumS }
      ]
    });
    merges.push(`${cellRef(expTotR, 0)}:${cellRef(expTotR, 3)}`);
    merges.push(`${cellRef(expTotR, 5)}:${cellRef(expTotR, 6)}`);

    const incHdrR = rows.length + 1;
    rows.push({
      height: 24,
      cells: Array.from({ length: numCols }, (_, i) => ({ v: i === 0 ? 'តារាងចំណូល' : '', s: 4 }))
    });
    merges.push(`${cellRef(incHdrR, 0)}:${cellRef(incHdrR, numCols - 1)}`);

    const incColHdrR = rows.length + 1;
    rows.push({
      height: 26,
      cells: ['ល.រ', 'បរិយាយ', 'ថវិកា (រៀល)', 'ថវិកា (ដុល្លារ)', 'សេចក្ដីផ្សេងៗ', '', ''].map(h => ({ v: h, s: 4 }))
    });
    merges.push(`${cellRef(incColHdrR, 4)}:${cellRef(incColHdrR, 6)}`);

    if ((semData?.incomeRows || []).length === 0) {
      const emptyIncR = rows.length + 1;
      rows.push({
        height: 24,
        cells: Array.from({ length: numCols }, (_, i) => ({ v: i === 0 ? 'គ្មាន' : '', s: tblCenterS }))
      });
      merges.push(`${cellRef(emptyIncR, 0)}:${cellRef(emptyIncR, numCols - 1)}`);
    } else {
      (semData.incomeRows || []).forEach(r => {
        const incRowNum = rows.length + 1;
        const vals = [r.no, r.desc, r.khrText, r.usdText, r.note || '', '', ''];
        rows.push({
          height: isMobileWysiwyg ? estimateTableRowHeight(vals, colWidths, 24) : 24,
          cells: [
            { v: r.no, s: tblCenterS },
            { v: r.desc, s: tblLeftS },
            { v: r.khrText, s: tblCenterS },
            { v: r.usdText, s: tblCenterS },
            { v: r.note || '', s: tblCenterS },
            { v: '', s: tblCenterS },
            { v: '', s: tblCenterS }
          ]
        });
        merges.push(`${cellRef(incRowNum, 4)}:${cellRef(incRowNum, 6)}`);
      });
    }

    const incTotR = rows.length + 1;
    rows.push({
      height: 26,
      cells: [
        { v: 'សរុបចំណូល', s: 9 },
        { v: '', s: 9 },
        { v: semData?.totalIncomeKHRText, s: tblTotNumS },
        { v: semData?.totalIncomeUSDText, s: tblTotNumS },
        { v: semData?.inKindSummary || '', s: tblCenterS },
        { v: '', s: tblCenterS },
        { v: '', s: tblCenterS }
      ]
    });
    merges.push(`${cellRef(incTotR, 0)}:${cellRef(incTotR, 1)}`);
    merges.push(`${cellRef(incTotR, 4)}:${cellRef(incTotR, 6)}`);
  };

  appendOfficeSemTable(
    `ច.៣ ចំណាយ ចំណូល លើសម្ភារៈការិយាល័យ ប្រចាំឆមាសទី១ ឆ្នាំ${ministryModel.yearKhmer}`,
    ministryModel.officeSem1
  );
  appendOfficeSemTable(
    `ច.៤ ចំណាយ ចំណូល លើសម្ភារៈការិយាល័យ ប្រចាំឆមាសទី២ ឆ្នាំ${ministryModel.yearKhmer}`,
    ministryModel.officeSem2
  );

  // ច.៥
  pushFullRow(`ច.៥ ចំណូល ចំណាយ លើសម្ភារៈការិយាល័យ ប្រចាំឆ្នាំ ${ministryModel.yearKhmer}`, secStyle, 26);
  const offHdrR = rows.length + 1;
  rows.push({
    height: 26,
    cells: ['ល.រ', 'បរិយាយ', 'ចំណូល', 'ចំណាយ', 'ផ្សេងៗ', '', ''].map(h => ({ v: h, s: 4 }))
  });
  merges.push(`${cellRef(offHdrR, 4)}:${cellRef(offHdrR, 6)}`);
  (ministryModel.officeAnnual?.rows || []).forEach(r => {
    const rNum = rows.length + 1;
    const vals = [r.no, r.label, r.incomeText, r.expenseText, r.note || '', '', ''];
    rows.push({
      height: isMobileWysiwyg ? estimateTableRowHeight(vals, colWidths, 24) : 24,
      cells: vals.map(v => ({ v, s: tblCenterS }))
    });
    merges.push(`${cellRef(rNum, 4)}:${cellRef(rNum, 6)}`);
  });
  const offTotR = rows.length + 1;
  rows.push({
    height: 26,
    cells: [
      { v: 'សរុបទាំងពីរឆមាស', s: 9 },
      { v: '', s: 9 },
      { v: ministryModel.officeAnnual?.totalIncomeText, s: tblTotNumS },
      { v: ministryModel.officeAnnual?.totalExpenseText, s: tblTotNumS },
      { v: ministryModel.officeAnnual?.inKindSummary || '', s: tblCenterS },
      { v: '', s: tblCenterS },
      { v: '', s: tblCenterS }
    ]
  });
  merges.push(`${cellRef(offTotR, 0)}:${cellRef(offTotR, 1)}`);
  merges.push(`${cellRef(offTotR, 4)}:${cellRef(offTotR, 6)}`);

  // ចំណូល ចំណាយ កម្មវិធីចែកបណ្ណសរសើរ
  pushFullRow('ចំណូល ចំណាយ កម្មវិធីចែកបណ្ណសរសើរ', secStyle, 26);
  const awRow1 = rows.length + 1;
  rows.push({
    height: 24,
    cells: [
      { v: '១', s: tblCenterS },
      { v: 'ចំណូលពីការចែកបណ្ណសរសើរ', s: tblLeftS },
      { v: ministryModel.awardCeremonyTable?.income1Text, s: tblCenterS },
      { v: '', s: tblCenterS },
      { v: '', s: tblCenterS },
      { v: '', s: tblCenterS },
      { v: '', s: tblCenterS }
    ]
  });
  merges.push(`${cellRef(awRow1, 2)}:${cellRef(awRow1, 6)}`);
  const awRow2 = rows.length + 1;
  rows.push({
    height: 24,
    cells: [
      { v: '២', s: tblCenterS },
      { v: 'ចំណូលពីវត្ត', s: tblLeftS },
      { v: ministryModel.awardCeremonyTable?.income2Text, s: tblCenterS },
      { v: '', s: tblCenterS },
      { v: '', s: tblCenterS },
      { v: '', s: tblCenterS },
      { v: '', s: tblCenterS }
    ]
  });
  merges.push(`${cellRef(awRow2, 2)}:${cellRef(awRow2, 6)}`);
  const awIncTotR = rows.length + 1;
  rows.push({
    height: 26,
    cells: [
      { v: 'ចំណូលសរុបក្នុងកម្មវិធីចែកបណ្ណសរសើរ', s: 9 },
      { v: '', s: 9 },
      { v: ministryModel.awardCeremonyTable?.totalIncomeText, s: tblTotNumS },
      { v: '', s: tblTotNumS },
      { v: '', s: tblTotNumS },
      { v: '', s: tblTotNumS },
      { v: '', s: tblTotNumS }
    ]
  });
  merges.push(`${cellRef(awIncTotR, 0)}:${cellRef(awIncTotR, 1)}`);
  merges.push(`${cellRef(awIncTotR, 2)}:${cellRef(awIncTotR, 6)}`);

  const awExpTotR = rows.length + 1;
  rows.push({
    height: 26,
    cells: [
      { v: 'ចំណាយសរុបក្នុងកម្មវិធីចែកបណ្ណសរសើរ', s: 9 },
      { v: '', s: 9 },
      { v: ministryModel.awardCeremonyTable?.totalExpenseText, s: tblTotNumS },
      { v: '', s: tblTotNumS },
      { v: '', s: tblTotNumS },
      { v: '', s: tblTotNumS },
      { v: '', s: tblTotNumS }
    ]
  });
  merges.push(`${cellRef(awExpTotR, 0)}:${cellRef(awExpTotR, 1)}`);
  merges.push(`${cellRef(awExpTotR, 2)}:${cellRef(awExpTotR, 6)}`);

  // ចំណូល ចំណាយ សរុបរួមប្រចាំឆ្នាំ
  pushFullRow(`ចំណូល ចំណាយ សរុបរួមប្រចាំឆ្នាំ${ministryModel.yearKhmer}`, secStyle, 26);
  const grHdrR = rows.length + 1;
  rows.push({
    height: 26,
    cells: ['ល.រ', 'បរិយាយ', 'រៀល', 'ដុល្លារ', 'ផ្សេងៗ', '', ''].map(h => ({ v: h, s: 4 }))
  });
  merges.push(`${cellRef(grHdrR, 4)}:${cellRef(grHdrR, 6)}`);
  const grRow1 = rows.length + 1;
  rows.push({
    height: 24,
    cells: [
      { v: '១', s: tblCenterS },
      { v: 'ចំណូលរួមប្រចាំឆ្នាំ', s: tblLeftS },
      { v: ministryModel.grandAnnualTable?.incomeKHRText, s: tblTotNumS },
      { v: ministryModel.grandAnnualTable?.incomeUSDText, s: tblTotNumS },
      { v: '', s: tblCenterS },
      { v: '', s: tblCenterS },
      { v: '', s: tblCenterS }
    ]
  });
  merges.push(`${cellRef(grRow1, 4)}:${cellRef(grRow1, 6)}`);
  const grRow2 = rows.length + 1;
  rows.push({
    height: 24,
    cells: [
      { v: '២', s: tblCenterS },
      { v: 'ចំណាយរួមប្រចាំឆ្នាំ', s: tblLeftS },
      { v: ministryModel.grandAnnualTable?.expenseKHRText, s: tblTotNumS },
      { v: ministryModel.grandAnnualTable?.expenseUSDText, s: tblTotNumS },
      { v: '', s: tblCenterS },
      { v: '', s: tblCenterS },
      { v: '', s: tblCenterS }
    ]
  });
  merges.push(`${cellRef(grRow2, 4)}:${cellRef(grRow2, 6)}`);
  const grTotR = rows.length + 1;
  rows.push({
    height: 26,
    cells: [
      { v: 'សមតុល្យ', s: 9 },
      { v: '', s: 9 },
      { v: ministryModel.grandAnnualTable?.balanceKHRText, s: 9 },
      { v: ministryModel.grandAnnualTable?.balanceUSDText, s: 9 },
      { v: ministryModel.grandAnnualTable?.balanceNote, s: tblCenterS },
      { v: '', s: tblCenterS },
      { v: '', s: tblCenterS }
    ]
  });
  merges.push(`${cellRef(grTotR, 0)}:${cellRef(grTotR, 1)}`);
  merges.push(`${cellRef(grTotR, 4)}:${cellRef(grTotR, 6)}`);

  // ឆ, ជ, ឈ, ញ, ដ
  pushFullRow('ឆ.អំពីសកម្មភាពគ្រូបង្រៀន (ជាមួយសមណសិស្ស សិស្ស ក្នុង និងក្រៅសាលា)', secStyle, 26);
  (ministryModel.teacherRelations || []).forEach(l => pushFullRow(`-${l}`, bodyStyle, 24, true));
  pushFullRow('ជ.បញ្ហាប្រឈម', secStyle, 26);
  (ministryModel.challenges || []).forEach(l => pushFullRow(`-${l}`, bodyStyle, 24, true));
  pushFullRow('ឈ. ដំណោះស្រាយ', secStyle, 26);
  (ministryModel.solutions || []).forEach(l => pushFullRow(`-${l}`, bodyStyle, 24, true));
  pushFullRow('ញ.សេចក្ដីសន្និដ្ឋាន', secStyle, 26);
  (ministryModel.conclusionParas || []).forEach(p => pushFullRow(p, bodyStyle, isMobileWysiwyg ? 28 : 44, true));
  pushFullRow('ដ.សំណូមពរ', secStyle, 26);
  (ministryModel.requests || []).forEach(l => pushFullRow(`-${l}`, bodyStyle, 24, true));

  rows.push({ height: 12, cells: [] });
  if (isMobileWysiwyg) {
    // 2-column side-by-side signature block matching OfficialMinistryFullDocument.jsx
    const pushTwoColSig = (leftText, leftS, rightText, rightS, height = 24) => {
      const rNum = rows.length + 1;
      const cells = new Array(numCols).fill(null);
      cells[0] = { v: leftText || '', s: leftS };
      cells[3] = { v: rightText || '', s: rightS };
      rows.push({ height, cells });
      merges.push(`${cellRef(rNum, 0)}:${cellRef(rNum, 2)}`);
      merges.push(`${cellRef(rNum, 3)}:${cellRef(rNum, 6)}`);
    };
    pushTwoColSig('', 47, ministryModel.lunarDateLine || '', 47, 23);
    pushTwoColSig(`លេខ ${ministryModel.docNumber || '.....................................'}`, 47, ministryModel.solarDateLine || '', 47, 23);
    pushTwoColSig('បានឃើញ និងឯកភាព', 1, ministryModel.reporterTitle || 'អ្នកធ្វើរបាយការណ៍', 1, 25);
    pushTwoColSig(ministryModel.signerTitle || 'ព្រះនាយក', 1, '', 47, 25);
    rows.push({ height: 10, cells: [] });
  } else {
    pushFullRow(ministryModel.lunarDateLine || '', 13, 22);
    pushFullRow(ministryModel.solarDateLine || '', 13, 22);
    pushFullRow(ministryModel.reporterTitle || 'អ្នកធ្វើរបាយការណ៍', 1, 24);
    pushFullRow(`លេខ ${ministryModel.docNumber || '.....................................'}`, 13, 22);
    pushFullRow('បានឃើញ និងឯកភាព', 1, 24);
    pushFullRow(ministryModel.signerTitle || 'ព្រះនាយក', 1, 26);
  }

  pushFullRow('ចម្លងប្រគេនជូន', subStyle, 24);
  (ministryModel.ccList || []).forEach(cc => pushFullRow(`-${cc}`, bodyStyle, 22, true));

  downloadStyledXlsx({
    sheetName: 'របាយការណ៍មន្ទីរ',
    colWidths,
    rows,
    merges,
    fileName: `របាយការណ៍_${ministryModel.shortFullFileNameTag}.xlsx`,
    logoBytes,
    ...(isMobileWysiwyg ? { extraImages } : {})
  });
}

/**
 * Export Standalone School History Report (របាយការណ៍ស្ដីពី ប្រវត្តិសាលា) to Styled Excel (.xlsx)
 */
export async function exportSchoolHistoryToExcel(historyModel, metadata = {}, options = {}) {
  if (!historyModel) return;
  const isMobileWysiwyg = Boolean(options?.mobileWysiwyg);
  const [logoBytes, dividerPngBytes] = await Promise.all([
    loadOfficialLogoBytes(),
    isMobileWysiwyg ? loadRoyalDividerPngBytes('#000000') : Promise.resolve(null)
  ]);
  const hasLogo = Boolean(logoBytes && logoBytes.length > 0);
  const rows = [];
  const merges = [];
  const extraImages = [];
  const numCols = 8;
  const colWidths = [7, 18, 15, 15, 15, 15, 16, 12];
  const fullSpanWidth = colWidths.reduce((a, b) => a + b, 0);

  const pushFullRow = (text, styleIdx = 0, height = 24, allowRich = false) => {
    const rNum = rows.length + 1;
    const rawStr = String(text ?? '');
    const cleanStr = stripInlineFormatMarkers(rawStr);
    const resolvedHeight = isMobileWysiwyg
      ? estimateExcelRowHeight(cleanStr, fullSpanWidth, { minHeight: height })
      : height;
    let cellObj = { v: cleanStr, s: styleIdx };
    if (isMobileWysiwyg && allowRich) {
      const runs = buildExcelRichRuns(rawStr, { baseFont: FONT_XL_SIEMREAP, sizePt: 11 });
      if (runs) cellObj = { s: styleIdx, richRuns: runs };
    }
    rows.push({
      height: resolvedHeight,
      cells: [cellObj]
    });
    merges.push(`${cellRef(rNum, 0)}:${cellRef(rNum, numCols - 1)}`);
  };

  appendOfficialHeader(
    rows,
    merges,
    numCols,
    metadata,
    false,
    hasLogo,
    isMobileWysiwyg
      ? {
          mobileWysiwyg: true,
          dividerPngBytes,
          extraImages,
          colWidths,
          leftStyle: 29,
          ministryOverride: 'មន្ទីរធម្មការ និងសាសនាខេត្តកំពង់ចាម',
          schoolOverride: 'សាលាពុទ្ធិកបឋមសិក្សា កម្រង ហ៊ុន ណេង',
          preserveSchoolPrefix: true
        }
      : {}
  );

  pushFullRow('របាយការណ៍', isMobileWysiwyg ? 27 : 1, 26);
  pushFullRow('ស្ដីពី', isMobileWysiwyg ? 28 : 1, 24);
  pushFullRow(historyModel.title || 'ប្រវត្តិសាលាពុទ្ធិកសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម', isMobileWysiwyg ? 28 : 2, 28);
  rows.push({ height: 8, cells: [] });

  pushFullRow('១.១. សាវតារ', isMobileWysiwyg ? 32 : 12, 26);
  (historyModel.backgroundParagraphs || []).forEach(p => {
    const ht = Math.max(44, Math.ceil(String(p || '').length / 100) * 20);
    pushFullRow(p, 0, isMobileWysiwyg ? 28 : ht, true);
  });
  if (historyModel.tableIntro) {
    pushFullRow(historyModel.tableIntro, 0, isMobileWysiwyg ? 28 : 42, true);
  }
  rows.push({ height: 8, cells: [] });

  rows.push({
    height: 26,
    cells: ['ល.រ', 'ឆ្នាំសិក្សា', 'ថ្នាក់មត្តេយ្យ', 'ថ្នាក់ទី១', 'ថ្នាក់ទី២', 'ថ្នាក់ទី៣', 'សរុប', 'ផ្សេងៗ'].map(h => ({ v: h, s: 4 }))
  });
  (historyModel.rows || []).forEach(r => {
    rows.push({
      height: 24,
      cells: [
        { v: r.no, s: 5 },
        { v: r.academicYearDisplay, s: 5 },
        { v: r.kgText, s: 5 },
        { v: r.g1Text, s: 5 },
        { v: r.g2Text, s: 5 },
        { v: r.g3Text, s: 5 },
        { v: r.totalText, s: 5 },
        { v: r.note || '', s: 5 }
      ]
    });
  });
  if (historyModel.totals) {
    const t = historyModel.totals;
    const totNumS = isMobileWysiwyg ? 46 : 9;
    rows.push({
      height: 26,
      cells: [
        { v: '', s: totNumS },
        { v: t.label, s: 9 },
        { v: t.kgText, s: totNumS },
        { v: t.g1Text, s: totNumS },
        { v: t.g2Text, s: totNumS },
        { v: t.g3Text, s: totNumS },
        { v: t.grandTotalText, s: totNumS },
        { v: '', s: totNumS }
      ]
    });
  }

  rows.push({ height: 14, cells: [] });
  if (isMobileWysiwyg) {
    const pushRightHalfRow = (text, s, height = 23) => {
      const rNum = rows.length + 1;
      const cells = new Array(numCols).fill(null);
      cells[4] = { v: text || '', s };
      rows.push({ height, cells });
      merges.push(`${cellRef(rNum, 4)}:${cellRef(rNum, 7)}`);
    };
    pushRightHalfRow(historyModel.lunarDateLine || '', 13, 22);
    pushRightHalfRow(historyModel.solarDateLine || '', 13, 22);
    pushRightHalfRow(historyModel.signerTitle || 'នាយកសាលា', 1, 26);
  } else {
    pushFullRow(historyModel.lunarDateLine || '', 13, 22);
    pushFullRow(historyModel.solarDateLine || '', 13, 22);
    pushFullRow(historyModel.signerTitle || 'នាយកសាលា', 1, 26);
  }

  downloadStyledXlsx({
    sheetName: 'ប្រវត្តិសាលា',
    colWidths,
    rows,
    merges,
    fileName: `របាយការណ៍_${historyModel.shortFileNameTag}.xlsx`,
    logoBytes,
    ...(isMobileWysiwyg ? { extraImages } : {})
  });
}

/**
 * Export Welcome Speech (កិច្ចស្វាគមន៍ — ក្នុងប៊ូតុង ចែកបណ្ណសរសើរ) to Styled Excel (.xlsx)
 */
export async function exportWelcomeSpeechToExcel(welcomeModel, metadata = {}, options = {}) {
  if (!welcomeModel) return;
  const isMobileWysiwyg = Boolean(options?.mobileWysiwyg);
  const [logoBytes, navyDividerPngBytes, rosFlourishPngBytes] = await Promise.all([
    loadRedOfficialLogoBytes(),
    isMobileWysiwyg ? loadRoyalDividerPngBytes('#002060') : Promise.resolve(null),
    isMobileWysiwyg ? loadRosFlourishPngBytes('#000000') : Promise.resolve(null)
  ]);
  const hasLogo = Boolean(logoBytes && logoBytes.length > 0);
  const rows = [];
  const merges = [];
  const extraImages = [];
  const numCols = 6;
  const colWidths = [10, 22, 20, 20, 20, 18];
  const fullSpanWidth = colWidths.reduce((a, b) => a + b, 0);

  const pushFullRow = (text, styleIdx = 0, height = 24, richOpts = null) => {
    const rNum = rows.length + 1;
    const rawStr = String(text ?? '');
    const cleanStr = stripInlineFormatMarkers(rawStr);
    const resolvedHeight = isMobileWysiwyg
      ? estimateExcelRowHeight(cleanStr, fullSpanWidth, { minHeight: height })
      : height;
    let cellObj = { v: cleanStr, s: styleIdx };
    if (isMobileWysiwyg && richOpts) {
      if (Array.isArray(richOpts.explicitRuns) && richOpts.explicitRuns.length > 0) {
        cellObj = { s: styleIdx, richRuns: richOpts.explicitRuns };
      } else {
        const runs = buildExcelRichRuns(rawStr, richOpts);
        if (runs) cellObj = { s: styleIdx, richRuns: runs };
      }
    }
    rows.push({
      height: resolvedHeight,
      cells: [cellObj]
    });
    merges.push(`${cellRef(rNum, 0)}:${cellRef(rNum, numCols - 1)}`);
  };

  let logoPlacement = null;
  if (isMobileWysiwyg) {
    logoPlacement = appendCenteredNavyHeader({
      rows,
      merges,
      numCols,
      colWidths,
      extraImages,
      dividerPngBytes: navyDividerPngBytes,
      hasLogo,
      logoSize: { cx: 520000, cy: 638000 }, // 70x86px exact aspect ratio of /logo-red.png
      leftEndCol: 2,
      leftLines: [
        { text: 'មន្ទីរធម្មការ និងសាសនា ខេត្តកំពង់ចាម', style: 30, height: 22 },
        { text: 'ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង', style: 30, height: 22 },
        { text: 'ក្រុងកំពង់ចាម', style: 29, height: 22 }
      ]
    });
  } else {
    appendOfficialHeader(rows, merges, numCols, metadata, false, hasLogo);
  }

  pushFullRow(welcomeModel.welcomeTitle || 'របាយការណ៍ស្វាគមន៍', isMobileWysiwyg ? 28 : 2, 26);
  (welcomeModel.eventSubtitleLines || []).forEach((ln, idx) =>
    pushFullRow(ln, isMobileWysiwyg ? (idx === 0 ? 28 : 29) : 1, 24)
  );
  if (welcomeModel.eventDateLine) pushFullRow(welcomeModel.eventDateLine, isMobileWysiwyg ? 31 : 1, 22);

  if (isMobileWysiwyg) {
    const rosRow0 = rows.length;
    const hasRos = Boolean(rosFlourishPngBytes && rosFlourishPngBytes.length > 0);
    pushFullRow(hasRos ? '' : '────❖────', 13, 22);
    if (hasRos) {
      const rosCx = 742950; // 78px
      const rosCy = 209550; // 22px
      const anchor = computeSpanCenterAnchor(colWidths, 0, numCols - 1, rosCx);
      extraImages.push({
        bytes: rosFlourishPngBytes,
        col: anchor.col,
        colOff: anchor.colOff,
        row: rosRow0,
        rowOff: 38100,
        cx: rosCx,
        cy: rosCy,
        name: 'Khmer Ros Flourish'
      });
    }
  } else {
    rows.push({ height: 8, cells: [] });
  }

  const richOpts = isMobileWysiwyg ? { baseFont: FONT_XL_SIEMREAP, sizePt: 11 } : null;

  (welcomeModel.salutationLines || []).forEach((line) => {
    const ht = Math.max(26, Math.ceil(String(line || '').length / 95) * 20);
    pushFullRow(`➢ ${line}`, 0, isMobileWysiwyg ? 24 : ht, richOpts);
  });
  if (welcomeModel.openingWelcomeParagraph) {
    const ht = Math.max(44, Math.ceil(String(welcomeModel.openingWelcomeParagraph || '').length / 95) * 20);
    pushFullRow(welcomeModel.openingWelcomeParagraph, 0, isMobileWysiwyg ? 28 : ht, richOpts);
  }
  rows.push({ height: 8, cells: [] });

  if (welcomeModel.backgroundHeading) {
    String(welcomeModel.backgroundHeading).split(/\r?\n/).forEach((ln) => pushFullRow(ln, isMobileWysiwyg ? 33 : 12, 24));
  }
  (welcomeModel.backgroundParagraphs || []).forEach((p) => {
    const ht = Math.max(44, Math.ceil(String(p || '').length / 100) * 20);
    pushFullRow(p, 0, isMobileWysiwyg ? 28 : ht, richOpts);
  });
  if (welcomeModel.trainedStudentsSummaryLine) {
    if (isMobileWysiwyg) {
      const rawTrained = String(welcomeModel.trainedStudentsSummaryLine || '');
      const trainedMatch = rawTrained.match(/^(.*?)([០-៩0-9]+[\s,]+[០-៩0-9]+)(.*)$/);
      if (trainedMatch) {
        const preRuns = buildExcelRichRuns(trainedMatch[1], richOpts) || [
          { text: stripInlineFormatMarkers(trainedMatch[1]), font: FONT_XL_SIEMREAP, sizePt: 11 }
        ];
        const postRuns = buildExcelRichRuns(trainedMatch[3], richOpts) || [
          { text: stripInlineFormatMarkers(trainedMatch[3]), font: FONT_XL_SIEMREAP, sizePt: 11 }
        ];
        pushFullRow(`✓ ${rawTrained}`, 0, 28, {
          explicitRuns: [
            { text: '✓ ', font: FONT_XL_SIEMREAP, sizePt: 11 },
            ...preRuns,
            { text: trainedMatch[2], font: FONT_XL_SIEMREAP, sizePt: 13 },
            ...postRuns
          ]
        });
      } else {
        pushFullRow(`✓ ${rawTrained}`, 0, 26, richOpts);
      }
    } else {
      pushFullRow(`✓ ${welcomeModel.trainedStudentsSummaryLine}`, 0, 26);
    }
  }
  rows.push({ height: 8, cells: [] });

  if (welcomeModel.reportTransitionSalutation) {
    pushFullRow(welcomeModel.reportTransitionSalutation, isMobileWysiwyg ? 33 : 12, 24);
  }
  if (welcomeModel.reportTransitionIntro) {
    pushFullRow(welcomeModel.reportTransitionIntro, 0, isMobileWysiwyg ? 28 : 38, richOpts);
  }

  pushFullRow(welcomeModel.section1Heading || '១.ស្ថានភាពបុគ្គលិក និងសមណៈសិស្ស/សិស្ស', 12, 26);
  (welcomeModel.staffStatLines || []).forEach((line) => {
    pushFullRow(`✓ ${String(line).replace(/\s*\|\s*/g, '   ')}`, 0, 24, richOpts);
  });
  (welcomeModel.studentStatLines || []).forEach((line) => {
    const clean = String(line).replace(/\s*\|\s*/g, '   ');
    pushFullRow(/^❖/.test(clean.trim()) ? clean.trim() : `✓ ${clean}`, 0, 24, richOpts);
  });
  rows.push({ height: 8, cells: [] });

  pushFullRow(welcomeModel.section2Heading || '២.លទ្ធផលសិក្សា និងស្នាដៃលេចធ្លោ', 12, 26);
  (welcomeModel.achievementLines || []).forEach((line) => {
    const ht = Math.max(28, Math.ceil(String(line || '').length / 95) * 20);
    pushFullRow(`✓ ${line}`, 0, isMobileWysiwyg ? 24 : ht, richOpts);
  });

  pushFullRow(welcomeModel.section3Heading || '៣.គោលបំណងនៃកម្មវិធីនាថ្ងៃនេះ', 12, 26);
  if (welcomeModel.section3Intro) pushFullRow(welcomeModel.section3Intro, 0, 24, richOpts);
  (welcomeModel.purposeLines || []).forEach((line) => {
    const ht = Math.max(26, Math.ceil(String(line || '').length / 95) * 20);
    pushFullRow(`✓ ${line}`, 0, isMobileWysiwyg ? 24 : ht, richOpts);
  });
  rows.push({ height: 8, cells: [] });

  (welcomeModel.conclusionParagraphs || []).forEach((p) => {
    const ht = Math.max(42, Math.ceil(String(p || '').length / 100) * 20);
    pushFullRow(p, 0, isMobileWysiwyg ? 28 : ht, richOpts);
  });
  if (welcomeModel.finalThanksLine) {
    pushFullRow(welcomeModel.finalThanksLine, isMobileWysiwyg ? 44 : 13, 26);
  }

  downloadStyledXlsx({
    sheetName: 'របាយការណ៍ស្វាគមន៍',
    colWidths,
    rows,
    merges,
    fileName: `${welcomeModel.shortFileNameTag || 'របាយការណ៍ស្វាគមន៍'}.xlsx`,
    logoBytes,
    ...(isMobileWysiwyg ? { logoPlacement, extraImages } : {})
  });
}

/**
 * Export Award Ceremony Distribution Report (របាយការណ៍ — តារាងបែងចែកទេយ្យទាន និងទេយ្យវត្ថុ) to Styled Excel (.xlsx)
 * Exact 6-column structure with no logo on letterhead, merged summary cells, and comma thousands separators
 */
export async function exportAwardReportToExcel(reportModel, _metadata = {}, options = {}) {
  if (!reportModel) return;
  const isMobileWysiwyg = Boolean(options?.mobileWysiwyg);
  const dividerPngBytes = isMobileWysiwyg ? await loadRoyalDividerPngBytes('#000000') : null;
  const numCols = 6;
  const colWidths = [6, 26, 15, 36, 17, 11];
  const rows = [];
  const merges = [];
  const extraImages = [];
  const { header, staffGroups, winnerRows, nonWinners, signatures } = reportModel;

  // 1. Official Header (NO logo)
  const r1 = rows.length + 1;
  rows.push({
    height: 24,
    cells: [
      { v: '', s: 0 },
      { v: '', s: 0 },
      { v: '', s: 0 },
      { v: 'ព្រះរាជាណាចក្រកម្ពុជា', s: 2 },
      { v: '', s: 2 },
      { v: '', s: 2 }
    ]
  });
  merges.push(`${cellRef(r1, 0)}:${cellRef(r1, 2)}`);
  merges.push(`${cellRef(r1, 3)}:${cellRef(r1, 5)}`);

  const r2 = rows.length + 1;
  rows.push({
    height: 22,
    cells: [
      { v: header.ministry, s: 1 },
      { v: '', s: 1 },
      { v: '', s: 1 },
      { v: 'ជាតិ  សាសនា  ព្រះមហាក្សត្រ', s: 25 },
      { v: '', s: 25 },
      { v: '', s: 25 }
    ]
  });
  merges.push(`${cellRef(r2, 0)}:${cellRef(r2, 2)}`);
  merges.push(`${cellRef(r2, 3)}:${cellRef(r2, 5)}`);

  const r3 = rows.length + 1;
  rows.push({
    height: 22,
    cells: [
      { v: header.school, s: 1 },
      { v: '', s: 1 },
      { v: '', s: 1 },
      { v: dividerPngBytes ? '' : '3', s: 24 },
      { v: '', s: 24 },
      { v: '', s: 24 }
    ]
  });
  merges.push(`${cellRef(r3, 0)}:${cellRef(r3, 2)}`);
  merges.push(`${cellRef(r3, 3)}:${cellRef(r3, 5)}`);
  if (dividerPngBytes) {
    const divPos = computeSpanCenterAnchor(colWidths, 3, 5, 1080000);
    extraImages.push({
      bytes: dividerPngBytes,
      col: divPos.col,
      colOff: divPos.colOff,
      row: r3 - 1,
      rowOff: 55000,
      cx: 1080000,
      cy: 60000,
      name: 'divider-award-report.png'
    });
  }

  if (header.location) {
    const rLoc = rows.length + 1;
    rows.push({
      height: 22,
      cells: [
        { v: header.location, s: 1 },
        { v: '', s: 1 },
        { v: '', s: 1 },
        { v: '', s: 0 },
        { v: '', s: 0 },
        { v: '', s: 0 }
      ]
    });
    merges.push(`${cellRef(rLoc, 0)}:${cellRef(rLoc, 2)}`);
    merges.push(`${cellRef(rLoc, 3)}:${cellRef(rLoc, 5)}`);
  }

  const r4 = rows.length + 1;
  rows.push({
    height: 20,
    cells: [
      { v: header.docNo, s: 13 },
      { v: '', s: 13 },
      { v: '', s: 13 },
      { v: '', s: 0 },
      { v: '', s: 0 },
      { v: '', s: 0 }
    ]
  });
  merges.push(`${cellRef(r4, 0)}:${cellRef(r4, 2)}`);
  merges.push(`${cellRef(r4, 3)}:${cellRef(r4, 5)}`);

  // 2. Centered 3-Line Document Title
  const pushTitleRow = (txt, s = 2, h = 24) => {
    const rn = rows.length + 1;
    rows.push({ height: h, cells: [{ v: txt, s }] });
    merges.push(`${cellRef(rn, 0)}:${cellRef(rn, numCols - 1)}`);
  };
  pushTitleRow(header.titleLine1, 2, 24);
  pushTitleRow(header.titleLine2, 2, 22);
  pushTitleRow(header.titleLine3, 1, estimateExcelRowHeight(header.titleLine3, 102, { minHeight: 34, lineHeightPt: 18 }));
  rows.push(makeTableTopSpacerRow(numCols, 8));

  // 3. Staff & Teachers Table
  const staffHeaders = ['ល.រ', 'គោត្តនាម.នាម', 'តួនាទី', 'ទេយ្យវត្ថុដែលត្រូវទទួលបាន', 'ចំនួនបច្ច័យ', 'ផ្សេងៗ'];
  staffGroups.forEach((grp, gIdx) => {
    const gr = rows.length + 1;
    rows.push({
      height: 24,
      cells: new Array(numCols).fill(null).map((_, i) => ({ v: i === 0 ? grp.title : '', s: 4 }))
    });
    merges.push(`${cellRef(gr, 0)}:${cellRef(gr, numCols - 1)}`);

    if (gIdx === 0) {
      rows.push({ height: 24, cells: staffHeaders.map((h) => ({ v: h, s: 4 })) });
    }
    (grp.rows || []).forEach((r) => {
      const vals = [r.noText, r.name, r.role, r.items, r.amountText, r.note];
      rows.push({
        height: estimateTableRowHeight(vals, colWidths, 23),
        cells: [
          { v: vals[0], s: 5 },
          { v: vals[1], s: 6 },
          { v: vals[2], s: 5 },
          { v: vals[3], s: 5 },
          { v: vals[4], s: 7 },
          { v: vals[5], s: 5 }
        ]
      });
    });
  });

  // Staff Summary Rows (vertical merged left label & right money total)
  const staffSumLines = reportModel.staffSummaryLines || ['—'];
  const staffSumStart = rows.length + 1;
  staffSumLines.forEach((line, sIdx) => {
    rows.push({
      height: 23,
      cells: [
        { v: sIdx === 0 ? reportModel.staffTotalLabel : '', s: 17 },
        { v: '', s: 17 },
        { v: '', s: 17 },
        { v: line, s: 11 },
        { v: sIdx === 0 ? reportModel.staffMoneyTotalText : '', s: 10 },
        { v: '', s: 5 }
      ]
    });
  });
  const staffSumEnd = rows.length;
  merges.push(`${cellRef(staffSumStart, 0)}:${cellRef(staffSumEnd, 2)}`);
  if (staffSumEnd > staffSumStart) {
    merges.push(`${cellRef(staffSumStart, 4)}:${cellRef(staffSumEnd, 4)}`);
  }

  rows.push({ height: 14, cells: [] });

  // 4. Winners Table
  const winBannerRow = rows.length + 1;
  rows.push({
    height: 25,
    cells: new Array(numCols).fill(null).map((_, i) => ({ v: i === 0 ? reportModel.winnersSectionTitle : '', s: 4 }))
  });
  merges.push(`${cellRef(winBannerRow, 0)}:${cellRef(winBannerRow, numCols - 1)}`);

  const winnerHeaders = ['ល.រ', 'គោត្តនាម.នាម', 'ចំនួន', 'ទេយ្យវត្ថុដែលត្រូវទទួលបាន', 'ចំនួនបច្ច័យ', 'ផ្សេងៗ'];
  rows.push({ height: 24, cells: winnerHeaders.map((h) => ({ v: h, s: 4 })) });

  winnerRows.forEach((w) => {
    const vals = [w.noText, w.label, w.countDisplay, w.items, w.amountPerStudentText, w.note];
    rows.push({
      height: estimateTableRowHeight(vals, colWidths, 28),
      cells: [
        { v: vals[0], s: 5 },
        { v: vals[1], s: 5 },
        { v: vals[2], s: 5 },
        { v: vals[3], s: 5 },
        { v: vals[4], s: 7 },
        { v: vals[5], s: 5 }
      ]
    });
  });

  const winSumLines = reportModel.winnerSummaryLines || ['—'];
  const winSumStart = rows.length + 1;
  winSumLines.forEach((line, sIdx) => {
    rows.push({
      height: 23,
      cells: [
        { v: sIdx === 0 ? reportModel.winnersTotalLabel : '', s: 17 },
        { v: '', s: 17 },
        { v: '', s: 17 },
        { v: line, s: 11 },
        { v: sIdx === 0 ? reportModel.winnersMoneyTotalText : '', s: 10 },
        { v: '', s: 5 }
      ]
    });
  });
  const winSumEnd = rows.length;
  merges.push(`${cellRef(winSumStart, 0)}:${cellRef(winSumEnd, 2)}`);
  if (winSumEnd > winSumStart) {
    merges.push(`${cellRef(winSumStart, 4)}:${cellRef(winSumEnd, 4)}`);
    merges.push(`${cellRef(winSumStart, 5)}:${cellRef(winSumEnd, 5)}`);
  }

  // 5. Non-Winners Table
  const nwBannerRow = rows.length + 1;
  rows.push({
    height: 24,
    cells: new Array(numCols).fill(null).map((_, i) => ({ v: i === 0 ? nonWinners.sectionTitle : '', s: 4 }))
  });
  merges.push(`${cellRef(nwBannerRow, 0)}:${cellRef(nwBannerRow, numCols - 1)}`);

  const nwRow = rows.length + 1;
  rows.push({
    height: 28,
    cells: [
      { v: reportModel.useKhmerNumerals ? '១' : '1', s: 5 },
      { v: nonWinners.rowLabel, s: 6 },
      { v: '', s: 6 },
      { v: nonWinners.itemsPerStudent, s: 5 },
      { v: '', s: 7 },
      { v: nonWinners.note, s: 5 }
    ]
  });
  merges.push(`${cellRef(nwRow, 1)}:${cellRef(nwRow, 2)}`);

  const nwSumRow = rows.length + 1;
  rows.push({
    height: 26,
    cells: [
      { v: nonWinners.summaryLabel, s: 17 },
      { v: '', s: 17 },
      { v: '', s: 17 },
      { v: nonWinners.summaryItemsText, s: 11 },
      { v: '', s: 7 },
      { v: '', s: 5 }
    ]
  });
  merges.push(`${cellRef(nwSumRow, 0)}:${cellRef(nwSumRow, 2)}`);

  // 6. Signatures
  rows.push({ height: 14, cells: [] });
  const pushSigPair = (leftTxt, leftStyle, rightTxt, rightStyle, h = 21) => {
    const rn = rows.length + 1;
    rows.push({
      height: h,
      cells: [
        { v: leftTxt, s: leftStyle },
        { v: '', s: leftStyle },
        { v: '', s: leftStyle },
        { v: rightTxt, s: rightStyle },
        { v: '', s: rightStyle },
        { v: '', s: rightStyle }
      ]
    });
    merges.push(`${cellRef(rn, 0)}:${cellRef(rn, 2)}`);
    merges.push(`${cellRef(rn, 3)}:${cellRef(rn, 5)}`);
  };
  pushSigPair('', 0, signatures.reporterLunarDate, 13, 21);
  pushSigPair(signatures.directorSeenLine, 1, signatures.reporterSolarDate, 13, 21);
  pushSigPair(signatures.directorLunarDate, 13, signatures.reporterTitle, 25, 22);
  pushSigPair(signatures.directorSolarDate, 13, '', 0, 21);
  pushSigPair(signatures.directorTitle, 25, '', 0, 22);

  downloadStyledXlsx({
    sheetName: 'របាយការណ៍ទេយ្យទាន',
    colWidths,
    rows,
    merges,
    fileName: `${reportModel.shortFileNameTag || 'របាយការណ៍បែងចែកទេយ្យទាន'}.xlsx`,
    logoBytes: null,
    ...(extraImages.length > 0 ? { extraImages } : {})
  });
}

/**
 * Export Award Ceremony Finance Table (ចំណូលចំណាយចែកបណ្ណសរសើរ) to Styled Excel (.xlsx)
 * Exact 6-column layout with red seal logo, ចំណូល (4 visual cols) + ចំណាយ (6 cols), auto totals & signatures
 */
export async function exportAwardFinanceToExcel(financeModel, _metadata = {}, options = {}) {
  if (!financeModel) return;
  const isMobileWysiwyg = Boolean(options?.mobileWysiwyg);
  const [redLogoBytes, fallbackLogoBytes, dividerPngBytes] = await Promise.all([
    loadRedOfficialLogoBytes(),
    loadOfficialLogoBytes(),
    isMobileWysiwyg ? loadRoyalDividerPngBytes('#000000') : Promise.resolve(null)
  ]);
  const logoBytes = redLogoBytes && redLogoBytes.length > 0 ? redLogoBytes : fallbackLogoBytes;
  const numCols = 6;
  const colWidths = [6, 36, 14, 15, 19, 15];
  const rows = [];
  const merges = [];
  const extraImages = [];
  const { header, incomeRows, expenseRows, signatures } = financeModel;

  // 1. Header: Kingdom/Motto on top + Red Logo & School lines on left
  const r1 = rows.length + 1;
  rows.push({ height: 24, cells: [{ v: 'ព្រះរាជាណាចក្រកម្ពុជា', s: 2 }] });
  merges.push(`${cellRef(r1, 0)}:${cellRef(r1, numCols - 1)}`);

  const r2 = rows.length + 1;
  rows.push({ height: 22, cells: [{ v: 'ជាតិ  សាសនា  ព្រះមហាក្សត្រ', s: 25 }] });
  merges.push(`${cellRef(r2, 0)}:${cellRef(r2, numCols - 1)}`);

  const r3 = rows.length + 1;
  rows.push({ height: 20, cells: [{ v: dividerPngBytes ? '' : '3', s: 24 }] });
  merges.push(`${cellRef(r3, 0)}:${cellRef(r3, numCols - 1)}`);
  if (dividerPngBytes) {
    const divPos = computeSpanCenterAnchor(colWidths, 0, numCols - 1, 1080000);
    extraImages.push({
      bytes: dividerPngBytes,
      col: divPos.col,
      colOff: divPos.colOff,
      row: r3 - 1,
      rowOff: 40000,
      cx: 1080000,
      cy: 60000,
      name: 'divider-award-finance.png'
    });
  }

  const logoPlacement = logoBytes
    ? { col: 1, colOff: 720000, row: 1, rowOff: 40000, cx: 470000, cy: 560000 }
    : null;

  const pushLeftSchool = (txt) => {
    const rn = rows.length + 1;
    rows.push({
      height: 20,
      cells: [{ v: txt, s: 1 }, { v: '', s: 1 }, { v: '', s: 1 }]
    });
    merges.push(`${cellRef(rn, 0)}:${cellRef(rn, 2)}`);
  };
  rows.push({ height: 18, cells: [] });
  pushLeftSchool(header.ministry);
  pushLeftSchool(header.school);
  pushLeftSchool(header.location);

  // 2. Centered 3-Line Title
  const pushTitle = (txt, s = 2, h = 23) => {
    const rn = rows.length + 1;
    rows.push({ height: h, cells: [{ v: txt, s }] });
    merges.push(`${cellRef(rn, 0)}:${cellRef(rn, numCols - 1)}`);
  };
  pushTitle(header.titleLine1, 2, 23);
  pushTitle(header.titleLine2, 2, 22);
  pushTitle(header.titleLine3, 1, 24);
  rows.push(makeTableTopSpacerRow(numCols, 8));

  // 3. Section 1: ចំណូល (4 visual columns aligned to 6-col grid)
  const incBanner = rows.length + 1;
  rows.push({
    height: 24,
    cells: new Array(numCols).fill(null).map((_, i) => ({ v: i === 0 ? 'ចំណូល' : '', s: 4 }))
  });
  merges.push(`${cellRef(incBanner, 0)}:${cellRef(incBanner, numCols - 1)}`);

  const incHdr = rows.length + 1;
  rows.push({
    height: 24,
    cells: [
      { v: 'ល.រ', s: 4 },
      { v: 'នាមសប្បុរសជនចូលរួម', s: 4 },
      { v: '', s: 4 },
      { v: 'ចំនួនថវិកា', s: 4 },
      { v: '', s: 4 },
      { v: 'ផ្សេងៗ', s: 4 }
    ]
  });
  merges.push(`${cellRef(incHdr, 1)}:${cellRef(incHdr, 2)}`);
  merges.push(`${cellRef(incHdr, 3)}:${cellRef(incHdr, 4)}`);

  incomeRows.forEach((item) => {
    const rn = rows.length + 1;
    rows.push({
      height: 23,
      cells: [
        { v: item.noText, s: 5 },
        { v: item.donor, s: 6 },
        { v: '', s: 6 },
        { v: item.displayAmount, s: 7 },
        { v: '', s: 7 },
        { v: item.note, s: 5 }
      ]
    });
    merges.push(`${cellRef(rn, 1)}:${cellRef(rn, 2)}`);
    merges.push(`${cellRef(rn, 3)}:${cellRef(rn, 4)}`);
  });

  const incTotalRow = rows.length + 1;
  rows.push({
    height: 25,
    cells: [
      { v: 'សរុប', s: 17 },
      { v: '', s: 17 },
      { v: '', s: 17 },
      { v: financeModel.incomeTotalText, s: 10 },
      { v: '', s: 10 },
      { v: financeModel.incomeInKindSummary, s: 8 }
    ]
  });
  merges.push(`${cellRef(incTotalRow, 0)}:${cellRef(incTotalRow, 2)}`);
  merges.push(`${cellRef(incTotalRow, 3)}:${cellRef(incTotalRow, 4)}`);

  // 4. Section 2: ចំណាយ (6 columns)
  const expBanner = rows.length + 1;
  rows.push({
    height: 24,
    cells: new Array(numCols).fill(null).map((_, i) => ({ v: i === 0 ? 'ចំណាយ' : '', s: 4 }))
  });
  merges.push(`${cellRef(expBanner, 0)}:${cellRef(expBanner, numCols - 1)}`);

  const expHeaders = ['ល.រ', 'បរិយាយឈ្មោះទំនិញ', 'ចំនួន', 'តម្លៃរាយ', 'តម្លៃសរុប', 'ផ្សេងៗ'];
  rows.push({ height: 24, cells: expHeaders.map((h) => ({ v: h, s: 4 })) });

  expenseRows.forEach((item) => {
    const vals = [item.noText, item.desc, item.qty, item.unitPriceText, item.displayTotal, item.note];
    rows.push({
      height: estimateTableRowHeight(vals, colWidths, 23),
      cells: [
        { v: vals[0], s: 5 },
        { v: vals[1], s: 6 },
        { v: vals[2], s: 5 },
        { v: vals[3], s: 7 },
        { v: vals[4], s: 7 },
        { v: vals[5], s: 5 }
      ]
    });
  });

  const expTotalRow = rows.length + 1;
  rows.push({
    height: 25,
    cells: [
      { v: 'សរុប', s: 17 },
      { v: '', s: 17 },
      { v: '', s: 17 },
      { v: '', s: 17 },
      { v: financeModel.expenseTotalText, s: 10 },
      { v: financeModel.expenseInKindSummary, s: 8 }
    ]
  });
  merges.push(`${cellRef(expTotalRow, 0)}:${cellRef(expTotalRow, 3)}`);

  // Balance Row (សមតុល្យ = ចំណូល − ចំណាយ, red double-underline when deficit)
  const balLabelStyle = financeModel.isDeficit ? 26 : 17;
  const balValStyle = financeModel.isDeficit ? 21 : 20;
  const balRow = rows.length + 1;
  rows.push({
    height: 25,
    cells: [
      { v: 'សមតុល្យ', s: balLabelStyle },
      { v: '', s: balLabelStyle },
      { v: '', s: balLabelStyle },
      { v: '', s: balLabelStyle },
      { v: financeModel.balanceText, s: balValStyle },
      { v: financeModel.isDeficit ? 'លើសខ្ទង់' : '', s: balLabelStyle }
    ]
  });
  merges.push(`${cellRef(balRow, 0)}:${cellRef(balRow, 3)}`);

  // 5. Signatures
  rows.push({ height: 12, cells: [] });
  const pushSigPair = (leftTxt, leftStyle, rightTxt, rightStyle, h = 21) => {
    const rn = rows.length + 1;
    rows.push({
      height: h,
      cells: [
        { v: leftTxt, s: leftStyle },
        { v: '', s: leftStyle },
        { v: '', s: leftStyle },
        { v: rightTxt, s: rightStyle },
        { v: '', s: rightStyle },
        { v: '', s: rightStyle }
      ]
    });
    merges.push(`${cellRef(rn, 0)}:${cellRef(rn, 2)}`);
    merges.push(`${cellRef(rn, 3)}:${cellRef(rn, 5)}`);
  };
  pushSigPair('', 0, signatures.reporterLunarDate, 13, 21);
  pushSigPair(signatures.directorSeenLine, 1, signatures.reporterSolarDate, 13, 21);
  pushSigPair(signatures.directorLunarDate, 13, signatures.reporterTitle, 25, 22);
  pushSigPair(signatures.directorSolarDate, 13, '', 0, 21);
  pushSigPair(signatures.directorTitle, 25, '', 0, 22);

  downloadStyledXlsx({
    sheetName: 'ចំណូល-ចំណាយពិធី',
    colWidths,
    rows,
    merges,
    fileName: `${financeModel.shortFileNameTag || 'ចំណូលចំណាយចែកបណ្ណសរសើរ'}.xlsx`,
    logoBytes,
    ...(logoPlacement ? { logoPlacement } : {}),
    ...(extraImages.length > 0 ? { extraImages } : {})
  });
}

/**
 * Multi-Sheet Styled OpenXML (.xlsx) Builder sharing xl/styles.xml and optional PNG ornaments per sheet.
 */
function downloadMultiSheetStyledXlsx(sheets = [], fileName = 'Workbook.xlsx') {
  if (!Array.isArray(sheets) || sheets.length === 0) return;

  const entries = [];
  const sheetOverrides = [];
  const drawingOverrides = [];
  const workbookSheetsXml = [];
  const workbookRelsXml = [];
  const definedNamesXml = [];
  let hasAnyPng = false;
  let globalMediaIdx = 0;

  const usedSheetNames = new Set();
  sheets.forEach((sheet, idx) => {
    const sNum = idx + 1;
    const baseName =
      String(sheet.sheetName || `Sheet${sNum}`)
        .replace(/[\\/?*[\]:]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 31) || `Sheet${sNum}`;
    let safeName = baseName;
    let suffixIdx = 2;
    while (usedSheetNames.has(safeName.toLowerCase())) {
      const suffix = ` (${suffixIdx})`;
      safeName = `${baseName.slice(0, Math.max(1, 31 - suffix.length))}${suffix}`;
      suffixIdx += 1;
    }
    usedSheetNames.add(safeName.toLowerCase());
    const colWidths = sheet.colWidths || [];
    const rows = sheet.rows || [];
    const merges = sheet.merges || [];
    const orientation = sheet.orientation === 'landscape' ? 'landscape' : 'portrait';
    const validImgs = (sheet.extraImages || []).filter((img) => img && img.bytes && img.bytes.length > 0);
    const hasDrawing = validImgs.length > 0;
    if (hasDrawing) hasAnyPng = true;

    const colsXml = colWidths
      .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
      .join('');
    const colsBlockXml = colsXml ? `<cols>${colsXml}</cols>` : '';

    const rowsXml = rows
      .map((rowObj, rIdx) => {
        const rNum = rIdx + 1;
        const htAttr = rowObj.height ? ` ht="${rowObj.height}" customHeight="1"` : ' ht="22" customHeight="1"';
        const cellsXml = (rowObj.cells || [])
          .map((cell, cIdx) => {
            if (!cell) return '';
            const ref = cellRef(rNum, cIdx);
            const styleIdx = cell.s ?? 0;
            if (Array.isArray(cell.richRuns) && cell.richRuns.length > 0) {
              return `<c r="${ref}" s="${styleIdx}" t="inlineStr"><is>${renderExcelRichRunsXml(cell.richRuns)}</is></c>`;
            }
            const valStr = String(cell.v ?? '');
            if (!valStr && styleIdx === 0) return '';
            return `<c r="${ref}" s="${styleIdx}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(valStr)}</t></is></c>`;
          })
          .join('');
        return `<row r="${rNum}"${htAttr}>${cellsXml}</row>`;
      })
      .join('');

    const mergesXml =
      merges.length > 0
        ? `<mergeCells count="${merges.length}">${merges.map((m) => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>`
        : '';

    const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
  <sheetViews><sheetView workbookViewId="0" showGridLines="1"/></sheetViews>
  ${colsBlockXml}
  <sheetData>${rowsXml}</sheetData>
  ${mergesXml}
  <printOptions horizontalCentered="1"/>
  <pageMargins left="0.25" right="0.25" top="0.4" bottom="0.4" header="0.2" footer="0.2"/>
  <pageSetup paperSize="9" orientation="${orientation}" fitToWidth="1" fitToHeight="0"/>
  ${hasDrawing ? '<drawing r:id="rId1"/>' : ''}
</worksheet>`;

    entries.push({ path: `xl/worksheets/sheet${sNum}.xml`, data: sheetXml });
    sheetOverrides.push(
      `  <Override PartName="/xl/worksheets/sheet${sNum}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    );
    workbookSheetsXml.push(
      `    <sheet name="${escapeXml(safeName)}" sheetId="${sNum}" r:id="rId${sNum}"/>`
    );
    if (Array.isArray(sheet.repeatRows) && sheet.repeatRows.length === 2) {
      const rStart = Math.max(1, Math.floor(Number(sheet.repeatRows[0]) || 1));
      const rEnd = Math.max(rStart, Math.floor(Number(sheet.repeatRows[1]) || rStart));
      const quotedSheet = `'${safeName.replace(/'/g, "''")}'`;
      definedNamesXml.push(
        `    <definedName name="_xlnm.Print_Titles" localSheetId="${idx}">${escapeXml(quotedSheet)}!$${rStart}:$${rEnd}</definedName>`
      );
    }
    workbookRelsXml.push(
      `  <Relationship Id="rId${sNum}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${sNum}.xml"/>`
    );

    if (hasDrawing) {
      drawingOverrides.push(
        `  <Override PartName="/xl/drawings/drawing${sNum}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`
      );
      const drawingItems = validImgs.map((img, iIdx) => {
        globalMediaIdx += 1;
        return {
          id: 2 + iIdx,
          rId: `rIdImg${iIdx + 1}`,
          mediaName: `img_${globalMediaIdx}.png`,
          name: img.name || `Graphic ${iIdx + 1}`,
          bytes: img.bytes,
          col: img.col ?? 0,
          colOff: img.colOff ?? 0,
          row: img.row ?? 0,
          rowOff: img.rowOff ?? 0,
          cx: img.cx ?? 1066800,
          cy: img.cy ?? 76200
        };
      });

      const anchorsXml = drawingItems
        .map(
          (item) => `  <xdr:oneCellAnchor>
    <xdr:from>
      <xdr:col>${item.col}</xdr:col>
      <xdr:colOff>${item.colOff}</xdr:colOff>
      <xdr:row>${item.row}</xdr:row>
      <xdr:rowOff>${item.rowOff}</xdr:rowOff>
    </xdr:from>
    <xdr:ext cx="${item.cx}" cy="${item.cy}"/>
    <xdr:pic>
      <xdr:nvPicPr>
        <xdr:cNvPr id="${item.id}" name="${escapeXml(item.name)}"/>
        <xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr>
      </xdr:nvPicPr>
      <xdr:blipFill>
        <a:blip r:embed="${item.rId}"/>
        <a:stretch><a:fillRect/></a:stretch>
      </xdr:blipFill>
      <xdr:spPr>
        <a:xfrm><a:off x="0" y="0"/><a:ext cx="${item.cx}" cy="${item.cy}"/></a:xfrm>
        <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
      </xdr:spPr>
    </xdr:pic>
    <xdr:clientData/>
  </xdr:oneCellAnchor>`
        )
        .join('\n');

      const drawingXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
${anchorsXml}
</xdr:wsDr>`;

      const drawingRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${drawingItems
  .map(
    (item) =>
      `  <Relationship Id="${item.rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${item.mediaName}"/>`
  )
  .join('\n')}
</Relationships>`;

      const sheetRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${sNum}.xml"/>
</Relationships>`;

      entries.push({ path: `xl/worksheets/_rels/sheet${sNum}.xml.rels`, data: sheetRelsXml });
      entries.push({ path: `xl/drawings/drawing${sNum}.xml`, data: drawingXml });
      entries.push({ path: `xl/drawings/_rels/drawing${sNum}.xml.rels`, data: drawingRelsXml });
      drawingItems.forEach((item) => {
        entries.push({ path: `xl/media/${item.mediaName}`, data: item.bytes });
      });
    }
  });

  const styleRelId = `rId${sheets.length + 1}`;
  workbookRelsXml.push(
    `  <Relationship Id="${styleRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`
  );

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  ${hasAnyPng ? '<Default Extension="png" ContentType="image/png"/>' : ''}
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
${sheetOverrides.join('\n')}
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
${drawingOverrides.join('\n')}
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const definedNamesBlockXml =
    definedNamesXml.length > 0
      ? `\n  <definedNames>\n${definedNamesXml.join('\n')}\n  </definedNames>`
      : '';

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
${workbookSheetsXml.join('\n')}
  </sheets>${definedNamesBlockXml}
</workbook>`;

  const finalEntries = [
    { path: '[Content_Types].xml', data: contentTypesXml },
    { path: '_rels/.rels', data: rootRelsXml },
    { path: 'xl/workbook.xml', data: workbookXml },
    {
      path: 'xl/_rels/workbook.xml.rels',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n${workbookRelsXml.join('\n')}\n</Relationships>`
    },
    { path: 'xl/styles.xml', data: buildExcelStylesXml() },
    ...entries
  ];

  const zipBytes = buildZipArchive(finalEntries);
  const blob = new Blob([zipBytes], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
  const finalName = String(fileName || 'Workbook.xlsx').toLowerCase().endsWith('.xlsx')
    ? fileName
    : `${fileName}.xlsx`;
  triggerBlobDownload(blob, finalName);
}

/**
 * Export full 5-Sheet Dhamma-Vinaya Exam Application Workbook (.xlsx):
 * 1. ថ្នាក់ត្រី (Landscape)
 * 2. ថ្នាក់ទោ (Landscape)
 * 3. ថ្នាក់ឯក (Landscape)
 * 4. តារាងសង្ខេប (Portrait)
 * 5. ចំណូលលក់ពាក្យ (Portrait)
 */
export async function exportExamApplicationToExcel(examModel) {
  if (!examModel) return;
  const dividerPng = await loadRoyalDividerPngBytes('#000000');
  const { header, classes, summary, feeIncome, signatures } = examModel;

  const buildLetterheadRows = (numCols, leftEndCol, rightStartCol, colWidths) => {
    const rows = [];
    const merges = [];
    const extraImages = [];
    const mkRow = (cellsMap) =>
      new Array(numCols).fill(null).map((_, c) => cellsMap[c] || { v: '', s: 0 });

    rows.push({ height: 24, cells: mkRow({ [rightStartCol]: { v: 'ព្រះរាជាណាចក្រកម្ពុជា', s: 2 } }) });
    merges.push(`${cellRef(1, rightStartCol)}:${cellRef(1, numCols - 1)}`);

    rows.push({
      height: 22,
      cells: mkRow({
        0: { v: header.ministry, s: 1 },
        [rightStartCol]: { v: 'ជាតិ   សាសនា   ព្រះមហាក្សត្រ', s: 25 }
      })
    });
    merges.push(`${cellRef(2, 0)}:${cellRef(2, leftEndCol)}`);
    merges.push(`${cellRef(2, rightStartCol)}:${cellRef(2, numCols - 1)}`);

    rows.push({
      height: 22,
      cells: mkRow({
        0: { v: header.department, s: 1 },
        [rightStartCol]: { v: dividerPng ? '' : '3', s: dividerPng ? 0 : 24 }
      })
    });
    merges.push(`${cellRef(3, 0)}:${cellRef(3, leftEndCol)}`);
    merges.push(`${cellRef(3, rightStartCol)}:${cellRef(3, numCols - 1)}`);
    if (dividerPng) {
      const anchor = computeSpanCenterAnchor(colWidths, rightStartCol, numCols - 1, 1080000);
      extraImages.push({
        name: 'Royal Divider',
        bytes: dividerPng,
        col: anchor.col,
        colOff: anchor.colOff,
        row: 2,
        rowOff: 45000,
        cx: 1080000,
        cy: 58500
      });
    }

    rows.push({ height: 22, cells: mkRow({ 0: { v: header.provinceLine, s: 1 } }) });
    merges.push(`${cellRef(4, 0)}:${cellRef(4, leftEndCol)}`);

    return { rows, merges, extraImages };
  };

  const appendSignatureRows = (rows, merges, numCols, leftEndCol, rightStartCol) => {
    rows.push({ height: 12, cells: [] });
    const pushPair = (lTxt, lStyle, rTxt, rStyle, h = 21) => {
      const rn = rows.length + 1;
      const cells = new Array(numCols).fill(null).map(() => ({ v: '', s: 0 }));
      cells[0] = { v: lTxt, s: lStyle };
      cells[rightStartCol] = { v: rTxt, s: rStyle };
      rows.push({ height: h, cells });
      merges.push(`${cellRef(rn, 0)}:${cellRef(rn, leftEndCol)}`);
      merges.push(`${cellRef(rn, rightStartCol)}:${cellRef(rn, numCols - 1)}`);
    };
    pushPair('', 0, signatures.preparerLunarDate, 13, 21);
    pushPair(signatures.approverSeenLine, 1, signatures.preparerSolarDate, 13, 21);
    pushPair(signatures.approverLunarDate, 13, signatures.preparerTitle, 25, 22);
    pushPair(signatures.approverSolarDate, 13, '', 0, 21);
    pushPair(signatures.approverTitle, 25, '', 0, 22);
  };

  const sheets = [];

  // Sheets 1-3: Class Candidate Lists (Landscape, 13 cols)
  const classColWidths = [5.5, 22, 9.5, 5.5, 10, 7.5, 6.5, 18, 13, 12.5, 12, 12, 10];
  ['tri', 'tho', 'ek'].forEach((key) => {
    const cls = classes[key];
    const numCols = 13;
    const { rows, merges, extraImages } = buildLetterheadRows(numCols, 4, 8, classColWidths);

    const rTitle = rows.length + 1;
    rows.push({ height: 24, cells: [{ v: header.docTitle, s: 2 }] });
    merges.push(`${cellRef(rTitle, 0)}:${cellRef(rTitle, numCols - 1)}`);

    const rYear = rows.length + 1;
    rows.push({ height: 22, cells: [{ v: header.academicYearLine, s: 1 }] });
    merges.push(`${cellRef(rYear, 0)}:${cellRef(rYear, numCols - 1)}`);

    const rSub = rows.length + 1;
    const subCells = new Array(numCols).fill(null).map(() => ({ v: '', s: 0 }));
    subCells[0] = { v: header.districtLabel, s: 1 };
    subCells[10] = { v: cls.label, s: 1 };
    rows.push({ height: 22, cells: subCells });
    merges.push(`${cellRef(rSub, 0)}:${cellRef(rSub, 3)}`);
    merges.push(`${cellRef(rSub, 10)}:${cellRef(rSub, 12)}`);

    // 2-row merged table header
    const hRow1 = rows.length + 1;
    rows.push({
      height: 24,
      cells: [
        { v: 'ល.រ', s: 4 },
        { v: 'គោត្តនាម-នាម', s: 4 },
        { v: 'ភេទ', s: 4 },
        { v: 'ថ្ងៃខែឆ្នាំកំណើត', s: 4 },
        { v: '', s: 4 },
        { v: '', s: 4 },
        { v: 'វស្សា', s: 4 },
        { v: 'នាមបញ្ញត្តិ', s: 4 },
        { v: 'ទីតាំងសាលាស្ថិតនៅ', s: 4 },
        { v: '', s: 4 },
        { v: '', s: 4 },
        { v: '', s: 4 },
        { v: 'ផ្សេងៗ', s: 4 }
      ]
    });
    const hRow2 = rows.length + 1;
    rows.push({
      height: 22,
      cells: [
        { v: '', s: 4 },
        { v: '', s: 4 },
        { v: '', s: 4 },
        { v: 'ថ្ងៃ', s: 17 },
        { v: 'ខែ', s: 17 },
        { v: 'ឆ្នាំ', s: 17 },
        { v: '', s: 4 },
        { v: '', s: 4 },
        { v: 'វត្ត', s: 17 },
        { v: 'ឃុំ/សង្កាត់', s: 17 },
        { v: 'ក្រុង/ស្រុក', s: 17 },
        { v: 'រាជធានី/ខេត្ត', s: 17 },
        { v: '', s: 4 }
      ]
    });
    [0, 1, 2, 6, 7, 12].forEach((c) => merges.push(`${cellRef(hRow1, c)}:${cellRef(hRow2, c)}`));
    merges.push(`${cellRef(hRow1, 3)}:${cellRef(hRow1, 5)}`);
    merges.push(`${cellRef(hRow1, 8)}:${cellRef(hRow1, 11)}`);

    cls.rows.forEach((r) => {
      rows.push({
        height: 22,
        cells: [
          { v: r.noText, s: 5 },
          { v: r.name, s: 6 },
          { v: r.gender, s: 5 },
          { v: r.birthDayText, s: 5 },
          { v: r.birthMonth, s: 5 },
          { v: r.birthYearText, s: 5 },
          { v: r.vassaText, s: 5 },
          { v: r.monkTitle, s: 6 },
          { v: r.pagoda, s: 5 },
          { v: r.commune, s: 5 },
          { v: r.district, s: 5 },
          { v: r.province, s: 5 },
          { v: r.note, s: 5 }
        ]
      });
    });

    const rFoot = rows.length + 1;
    rows.push({
      height: 22,
      cells: [
        {
          v: `សរុបបេក្ខជន${cls.label}៖ ${cls.counts.totalText} អង្គ/នាក់ (បព្វជិត ${cls.counts.monkText} អង្គ • ប្រុស ${cls.counts.maleText} នាក់ • ស្រី ${cls.counts.femaleText} នាក់)`,
          s: 12
        }
      ]
    });
    merges.push(`${cellRef(rFoot, 0)}:${cellRef(rFoot, numCols - 1)}`);

    appendSignatureRows(rows, merges, numCols, 5, 7);

    sheets.push({
      sheetName: cls.label,
      colWidths: classColWidths,
      rows,
      merges,
      orientation: 'landscape',
      extraImages
    });
  });

  // Sheet 4: Summary Table (Portrait, 8 cols — matches source Excel តារាងសង្ខេប២០២៦ without extra letterhead/signatures)
  {
    const colWidths = [7, 18, 12, 11, 11, 13, 13, 14];
    const numCols = 8;
    const rows = [];
    const merges = [];
    const extraImages = [];

    const rTitle = rows.length + 1;
    rows.push({ height: 25, cells: [{ v: header.summaryTitle, s: 2 }] });
    merges.push(`${cellRef(rTitle, 0)}:${cellRef(rTitle, numCols - 1)}`);

    const rYear = rows.length + 1;
    rows.push({ height: 22, cells: [{ v: header.academicYearLine, s: 1 }] });
    merges.push(`${cellRef(rYear, 0)}:${cellRef(rYear, numCols - 1)}`);

    const rDist = rows.length + 1;
    rows.push({ height: 22, cells: [{ v: header.districtLabel, s: 1 }] });
    merges.push(`${cellRef(rDist, 0)}:${cellRef(rDist, 2)}`);

    const h1 = rows.length + 1;
    rows.push({
      height: 24,
      cells: [
        { v: 'ល.រ', s: 4 },
        { v: 'ថ្នាក់', s: 4 },
        { v: 'ភេទ', s: 4 },
        { v: '', s: 4 },
        { v: '', s: 4 },
        { v: 'សរុប', s: 4 },
        { v: '', s: 4 },
        { v: 'ផ្សេងៗ', s: 4 }
      ]
    });
    const h2 = rows.length + 1;
    rows.push({
      height: 22,
      cells: [
        { v: '', s: 4 },
        { v: '', s: 4 },
        { v: 'បព្វជិត', s: 4 },
        { v: 'ប្រុស', s: 4 },
        { v: 'ស្រី', s: 4 },
        { v: 'តាមថ្នាក់', s: 4 },
        { v: 'ទាំងអស់', s: 4 },
        { v: '', s: 4 }
      ]
    });
    [0, 1, 7].forEach((c) => merges.push(`${cellRef(h1, c)}:${cellRef(h2, c)}`));
    merges.push(`${cellRef(h1, 2)}:${cellRef(h1, 4)}`);
    merges.push(`${cellRef(h1, 5)}:${cellRef(h1, 6)}`);

    const firstDataRow = rows.length + 1;
    summary.rows.forEach((r, idx) => {
      rows.push({
        height: 24,
        cells: [
          { v: r.noText, s: 5 },
          { v: r.label, s: 6 },
          { v: r.monkText, s: 5 },
          { v: r.maleText, s: 5 },
          { v: r.femaleText, s: 5 },
          { v: r.totalText, s: 17 },
          { v: idx === 0 ? summary.totals.grandTotalText : '', s: 17 },
          { v: r.note, s: 5 }
        ]
      });
    });
    if (summary.rows.length > 1) {
      merges.push(`${cellRef(firstDataRow, 6)}:${cellRef(firstDataRow + summary.rows.length - 1, 6)}`);
    }

    const rTotal = rows.length + 1;
    rows.push({
      height: 25,
      cells: [
        { v: 'សរុប', s: 17 },
        { v: '', s: 17 },
        { v: summary.totals.monkText, s: 17 },
        { v: summary.totals.maleText, s: 17 },
        { v: summary.totals.femaleText, s: 17 },
        { v: summary.totals.grandTotalText, s: 17 },
        { v: summary.totals.grandTotalText, s: 17 },
        { v: '', s: 17 }
      ]
    });
    merges.push(`${cellRef(rTotal, 0)}:${cellRef(rTotal, 1)}`);

    sheets.push({
      sheetName: `តារាងសង្ខេប${examModel.year}`,
      colWidths,
      rows,
      merges,
      orientation: 'portrait',
      extraImages
    });
  }

  // Sheet 5: Fee Income Table (Portrait, 6 cols — exact top-center Kingdom + left org + 3-line main title + អ្នកទទួល/អ្នកប្រគល់ជូន)
  {
    const colWidths = [8, 30, 12, 16, 20, 14];
    const numCols = 6;
    const rows = [];
    const merges = [];
    const extraImages = [];

    const rK = rows.length + 1;
    rows.push({ height: 24, cells: [{ v: 'ព្រះរាជាណាចក្រកម្ពុជា', s: 2 }] });
    merges.push(`${cellRef(rK, 0)}:${cellRef(rK, numCols - 1)}`);

    const rM = rows.length + 1;
    rows.push({ height: 22, cells: [{ v: 'ជាតិ   សាសនា   ព្រះមហាក្សត្រ', s: 25 }] });
    merges.push(`${cellRef(rM, 0)}:${cellRef(rM, numCols - 1)}`);

    const rOrg1 = rows.length + 1;
    rows.push({ height: 20, cells: [{ v: 'មន្ទីរធម្មការនិងសាសនា', s: 1 }] });
    merges.push(`${cellRef(rOrg1, 0)}:${cellRef(rOrg1, 2)}`);

    const rOrg2 = rows.length + 1;
    rows.push({ height: 20, cells: [{ v: 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង', s: 1 }] });
    merges.push(`${cellRef(rOrg2, 0)}:${cellRef(rOrg2, 2)}`);

    const rOrg3 = rows.length + 1;
    rows.push({ height: 20, cells: [{ v: 'ក្រុងកំពង់ចាម', s: 1 }] });
    merges.push(`${cellRef(rOrg3, 0)}:${cellRef(rOrg3, 2)}`);

    const rMain1 = rows.length + 1;
    rows.push({ height: 24, cells: [{ v: 'តារាងរបាយការណ៍សង្ខេបស្ដីពី', s: 2 }] });
    merges.push(`${cellRef(rMain1, 0)}:${cellRef(rMain1, numCols - 1)}`);

    const rMain2 = rows.length + 1;
    rows.push({ height: 24, cells: [{ v: 'ចំនួនសមណសិស្សដាក់ពាក្យប្រឡង (បាលីរង) និង (ធម្មវិន័យ ត្រី ទោ ឯក)', s: 2 }] });
    merges.push(`${cellRef(rMain2, 0)}:${cellRef(rMain2, numCols - 1)}`);

    const rMain3 = rows.length + 1;
    rows.push({ height: 22, cells: [{ v: 'ក្រុងកំពង់ចាម', s: 1 }] });
    merges.push(`${cellRef(rMain3, 0)}:${cellRef(rMain3, numCols - 1)}`);

    const rTitle = rows.length + 1;
    rows.push({ height: 24, cells: [{ v: feeIncome.title, s: 1 }] });
    merges.push(`${cellRef(rTitle, 0)}:${cellRef(rTitle, numCols - 1)}`);

    const rYear = rows.length + 1;
    rows.push({ height: 22, cells: [{ v: header.academicYearLine, s: 1 }] });
    merges.push(`${cellRef(rYear, 0)}:${cellRef(rYear, numCols - 1)}`);

    rows.push({ height: 8, cells: [] });
    rows.push({
      height: 25,
      cells: ['ល.រ', 'បរិយាយ', 'ចំនួន', 'តម្លៃរាយ', 'តម្លៃសរុប', 'ផ្សេងៗ'].map((h) => ({ v: h, s: 4 }))
    });

    feeIncome.rows.forEach((r) => {
      rows.push({
        height: 24,
        cells: [
          { v: r.noText, s: 5 },
          { v: r.label, s: 6 },
          { v: r.countText, s: 5 },
          { v: r.unitPriceText, s: 7 },
          { v: r.totalAmountText, s: 8 },
          { v: r.note, s: 5 }
        ]
      });
    });

    const rSub = rows.length + 1;
    rows.push({
      height: 25,
      cells: [
        { v: feeIncome.dhammaSubtotal.label, s: 17 },
        { v: '', s: 17 },
        { v: feeIncome.dhammaSubtotal.countText, s: 17 },
        { v: feeIncome.dhammaSubtotal.unitPriceText, s: 8 },
        { v: feeIncome.dhammaSubtotal.totalAmountText, s: 18 },
        { v: '', s: 17 }
      ]
    });
    merges.push(`${cellRef(rSub, 0)}:${cellRef(rSub, 1)}`);

    const rGrand = rows.length + 1;
    rows.push({
      height: 26,
      cells: [
        { v: feeIncome.grandTotal.label, s: 17 },
        { v: '', s: 17 },
        { v: feeIncome.grandTotal.countText, s: 17 },
        { v: feeIncome.grandTotal.unitPriceText, s: 8 },
        { v: feeIncome.grandTotal.totalAmountText, s: 20 },
        { v: '', s: 17 }
      ]
    });
    merges.push(`${cellRef(rGrand, 0)}:${cellRef(rGrand, 1)}`);

    rows.push({ height: 14, cells: [] });
    const rSig1 = rows.length + 1;
    rows.push({
      height: 21,
      cells: [
        { v: '', s: 0 },
        { v: '', s: 0 },
        { v: '', s: 0 },
        { v: signatures.preparerLunarDate || 'ថ្ងៃព្រហស្បតិ៍ ១១ កើត ខែអស្សុជ ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០', s: 12 },
        { v: '', s: 0 },
        { v: '', s: 0 }
      ]
    });
    merges.push(`${cellRef(rSig1, 3)}:${cellRef(rSig1, numCols - 1)}`);

    const rSig2 = rows.length + 1;
    rows.push({
      height: 21,
      cells: [
        { v: '', s: 0 },
        { v: '', s: 0 },
        { v: '', s: 0 },
        { v: signatures.preparerSolarDate || 'កំពង់ចាម ថ្ងៃទី ២២ ខែ តុលា ឆ្នាំ ២០២៦', s: 12 },
        { v: '', s: 0 },
        { v: '', s: 0 }
      ]
    });
    merges.push(`${cellRef(rSig2, 3)}:${cellRef(rSig2, numCols - 1)}`);

    const rSig3 = rows.length + 1;
    rows.push({
      height: 24,
      cells: [
        { v: 'អ្នកទទួល', s: 1 },
        { v: '', s: 0 },
        { v: '', s: 0 },
        { v: 'អ្នកប្រគល់ជូន', s: 1 },
        { v: '', s: 0 },
        { v: '', s: 0 }
      ]
    });
    merges.push(`${cellRef(rSig3, 0)}:${cellRef(rSig3, 2)}`);
    merges.push(`${cellRef(rSig3, 3)}:${cellRef(rSig3, numCols - 1)}`);

    sheets.push({
      sheetName: 'ចំណូលលក់ពាក្យប្រឡង',
      colWidths,
      rows,
      merges,
      orientation: 'portrait',
      extraImages
    });
  }

  downloadMultiSheetStyledXlsx(sheets, `បញ្ជីប្រឡងធម្មវិន័យ_${examModel.year}.xlsx`);
}

function stripGenericExcelMarkers(val) {
  return String(val ?? '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/==(.+?)==/g, '$1');
}

function buildGenericAdminWorksheetSpec(spec, dividerPng) {
  const colWidths = spec.colWidths || (spec.headers || []).map(() => 15);
  const numCols = Math.max(2, colWidths.length);
  const rows = [];
  const merges = [];
  const extraImages = [];
  const leftEnd = Math.max(0, Math.floor(numCols / 2) - 1);
  const rightStart = Math.min(numCols - 1, leftEnd + 1);
  const hdrLeftEnd = typeof spec.headerLeftEndCol === 'number' ? spec.headerLeftEndCol : leftEnd;
  const hdrRightStart = typeof spec.headerRightStartCol === 'number' ? spec.headerRightStartCol : rightStart;

  if (spec.headerLayout === 'kingdom_center_org_left') {
    const mkRow = (map) => new Array(numCols).fill(null).map((_, i) => map[i] || { v: '', s: 0 });
    rows.push({ height: 22, cells: [{ v: 'ព្រះរាជាណាចក្រកម្ពុជា', s: 1 }] });
    merges.push(`${cellRef(1, 0)}:${cellRef(1, numCols - 1)}`);

    rows.push({ height: 21, cells: [{ v: 'ជាតិ   សាសនា   ព្រះមហាក្សត្រ', s: 25 }] });
    merges.push(`${cellRef(2, 0)}:${cellRef(2, numCols - 1)}`);

    const divRowNum = rows.length + 1;
    rows.push({ height: 15, cells: [{ v: dividerPng ? '' : '3', s: dividerPng ? 0 : 24 }] });
    merges.push(`${cellRef(divRowNum, 0)}:${cellRef(divRowNum, numCols - 1)}`);
    if (dividerPng) {
      const anchor = computeSpanCenterAnchor(colWidths, 0, numCols - 1, 1080000);
      extraImages.push({
        name: 'Royal Divider',
        bytes: dividerPng,
        col: anchor.col,
        colOff: anchor.colOff,
        row: divRowNum - 1,
        rowOff: 18000,
        cx: 1080000,
        cy: 58000
      });
    }

    (spec.leftHeaderLines || []).forEach((line) => {
      if (!String(line || '').trim()) return;
      const rn = rows.length + 1;
      rows.push({
        height: 19,
        cells: mkRow({ 0: { v: stripGenericExcelMarkers(line), s: 1 } })
      });
      if (hdrLeftEnd > 0) merges.push(`${cellRef(rn, 0)}:${cellRef(rn, hdrLeftEnd)}`);
    });
  } else if (Array.isArray(spec.leftHeaderLines) && spec.leftHeaderLines.length > 0) {
    const mkRow = (map) => new Array(numCols).fill(null).map((_, i) => map[i] || { v: '', s: 0 });
    rows.push({ height: 24, cells: mkRow({ [hdrRightStart]: { v: 'ព្រះរាជាណាចក្រកម្ពុជា', s: 2 } }) });
    merges.push(`${cellRef(1, hdrRightStart)}:${cellRef(1, numCols - 1)}`);

    rows.push({
      height: 22,
      cells: mkRow({
        0: { v: stripGenericExcelMarkers(spec.leftHeaderLines[0] || ''), s: 1 },
        [hdrRightStart]: { v: 'ជាតិ   សាសនា   ព្រះមហាក្សត្រ', s: 25 }
      })
    });
    if (hdrLeftEnd > 0) merges.push(`${cellRef(2, 0)}:${cellRef(2, hdrLeftEnd)}`);
    merges.push(`${cellRef(2, hdrRightStart)}:${cellRef(2, numCols - 1)}`);

    rows.push({
      height: 22,
      cells: mkRow({
        0: { v: stripGenericExcelMarkers(spec.leftHeaderLines[1] || ''), s: 1 },
        [hdrRightStart]: { v: dividerPng ? '' : '3', s: dividerPng ? 0 : 24 }
      })
    });
    if (hdrLeftEnd > 0) merges.push(`${cellRef(3, 0)}:${cellRef(3, hdrLeftEnd)}`);
    merges.push(`${cellRef(3, hdrRightStart)}:${cellRef(3, numCols - 1)}`);
    if (dividerPng) {
      const anchor = computeSpanCenterAnchor(colWidths, hdrRightStart, numCols - 1, 1020000);
      extraImages.push({
        name: 'Royal Divider',
        bytes: dividerPng,
        col: anchor.col,
        colOff: anchor.colOff,
        row: 2,
        rowOff: 42000,
        cx: 1020000,
        cy: 55000
      });
    }
    spec.leftHeaderLines.slice(2).forEach((extraLine) => {
      if (!String(extraLine || '').trim()) return;
      const rn = rows.length + 1;
      const cleanLine = stripGenericExcelMarkers(extraLine);
      const isDocNo = Boolean(spec.styleDocNoAsSiemreap && cleanLine.trim().startsWith('លេខ'));
      rows.push({
        height: 20,
        cells: mkRow({ 0: { v: cleanLine, s: isDocNo ? 13 : 1 } })
      });
      if (hdrLeftEnd > 0) merges.push(`${cellRef(rn, 0)}:${cellRef(rn, hdrLeftEnd)}`);
    });
  }

  (spec.titleLines || []).forEach((line, idx) => {
    const rn = rows.length + 1;
    rows.push({ height: idx === 0 ? 25 : 22, cells: [{ v: stripGenericExcelMarkers(line), s: idx === 0 ? 2 : 1 }] });
    merges.push(`${cellRef(rn, 0)}:${cellRef(rn, numCols - 1)}`);
  });

  (spec.subtitleLeftLines || []).forEach((line) => {
    const txt = stripGenericExcelMarkers(line);
    if (!txt.trim()) return;
    const rn = rows.length + 1;
    rows.push({ height: 22, cells: [{ v: txt, s: 0 }] });
    merges.push(`${cellRef(rn, 0)}:${cellRef(rn, numCols - 1)}`);
  });

  if (spec.tableLeadLabel && String(spec.tableLeadLabel).trim()) {
    const rn = rows.length + 1;
    rows.push({ height: 23, cells: [{ v: stripGenericExcelMarkers(spec.tableLeadLabel), s: 33 }] });
    merges.push(`${cellRef(rn, 0)}:${cellRef(rn, numCols - 1)}`);
  }

  let headerStartRow = 0;
  let headerEndRow = 0;
  if (Array.isArray(spec.headerRows) && spec.headerRows.length > 0) {
    const startRowNum = rows.length + 1;
    const numHRows = spec.headerRows.length;
    headerStartRow = startRowNum;
    headerEndRow = startRowNum + numHRows - 1;
    const grid = Array.from({ length: numHRows }, () =>
      Array.from({ length: numCols }, () => null)
    );
    spec.headerRows.forEach((hRow, rIdx) => {
      let colCursor = 0;
      (hRow || []).forEach((rawCell) => {
        while (colCursor < numCols && grid[rIdx][colCursor] !== null) colCursor++;
        if (colCursor >= numCols) return;
        const cellSpec = typeof rawCell === 'object' && rawCell !== null ? rawCell : { text: String(rawCell ?? '') };
        const cSpan = Math.max(1, Number(cellSpec.colSpan) || 1);
        const rSpan = Math.max(1, Number(cellSpec.rowSpan) || 1);
        const styleIdx = cellSpec.sub
          ? (spec.wrapHeaders ? 11 : 17)
          : (spec.wrapHeaders ? 16 : 4);
        for (let dr = 0; dr < rSpan; dr++) {
          for (let dc = 0; dc < cSpan; dc++) {
            const rr = rIdx + dr;
            const cc = colCursor + dc;
            if (rr < numHRows && cc < numCols) {
              grid[rr][cc] = {
                v: dr === 0 && dc === 0 ? stripGenericExcelMarkers(cellSpec.text ?? '') : '',
                s: styleIdx
              };
            }
          }
        }
        if (cSpan > 1 || rSpan > 1) {
          const rEnd = Math.min(numHRows - 1, rIdx + rSpan - 1);
          const cEnd = Math.min(numCols - 1, colCursor + cSpan - 1);
          merges.push(`${cellRef(startRowNum + rIdx, colCursor)}:${cellRef(startRowNum + rEnd, cEnd)}`);
        }
        colCursor += cSpan;
      });
    });
    grid.forEach((gRow, rIdx) => {
      rows.push({
        height: rIdx === 0 ? (spec.wrapHeaders ? 26 : 24) : (spec.wrapHeaders ? 24 : 22),
        cells: gRow.map((c) => c || { v: '', s: spec.wrapHeaders ? 16 : 4 })
      });
    });
  } else if (Array.isArray(spec.headers) && spec.headers.length > 0) {
    headerStartRow = rows.length + 1;
    headerEndRow = headerStartRow;
    rows.push({
      height: spec.wrapHeaders ? 26 : 24,
      cells: spec.headers.map((h) => ({ v: stripGenericExcelMarkers(h), s: spec.wrapHeaders ? 16 : 4 }))
    });
  }

  const alignStyleMap = { left: 6, center: 5, right: 7 };
  const baseRowHeight = Number(spec.minRowHeight) > 0 ? Number(spec.minRowHeight) : 22;
  const rowMergesByRowIdx = new Map();
  if (Array.isArray(spec.rowMerges)) {
    spec.rowMerges.forEach((m) => {
      if (!m || typeof m.rowIdx !== 'number') return;
      if (!rowMergesByRowIdx.has(m.rowIdx)) rowMergesByRowIdx.set(m.rowIdx, []);
      rowMergesByRowIdx.get(m.rowIdx).push(m);
    });
  }
  (spec.rows || []).forEach((r, rIdx) => {
    const cleanedRow = r.map((val) => stripGenericExcelMarkers(val));
    const rn = rows.length + 1;
    const rowMergeSpecs = rowMergesByRowIdx.get(rIdx) || [];
    const customAlignByCol = new Map();
    rowMergeSpecs.forEach((m) => {
      if (typeof m.startCol === 'number' && typeof m.endCol === 'number' && m.endCol > m.startCol) {
        merges.push(`${cellRef(rn, m.startCol)}:${cellRef(rn, m.endCol)}`);
        if (m.align) customAlignByCol.set(m.startCol, m.align);
      }
    });
    rows.push({
      height: estimateTableRowHeight(cleanedRow, colWidths, baseRowHeight),
      cells: cleanedRow.map((val, cIdx) => {
        const a = customAlignByCol.get(cIdx) || (spec.colAligns && spec.colAligns[cIdx]) || 'center';
        return { v: val, s: alignStyleMap[a] ?? 5 };
      })
    });
  });

  if (Array.isArray(spec.footerRow) && spec.footerRow.length > 0) {
    const rn = rows.length + 1;
    rows.push({
      height: 25,
      cells: spec.footerRow.map((val, cIdx) => {
        const a = (spec.colAligns && spec.colAligns[cIdx]) || 'center';
        return { v: stripGenericExcelMarkers(val), s: a === 'right' ? 10 : 17 };
      })
    });
    if (Array.isArray(spec.footerMergeCols) && spec.footerMergeCols.length === 2) {
      merges.push(`${cellRef(rn, spec.footerMergeCols[0])}:${cellRef(rn, spec.footerMergeCols[1])}`);
    }
  }

  (spec.afterTableLines || []).forEach((line) => {
    const txt = stripGenericExcelMarkers(line);
    if (!txt.trim()) return;
    const rn = rows.length + 1;
    rows.push({ height: 22, cells: [{ v: txt, s: 12 }] });
    merges.push(`${cellRef(rn, 0)}:${cellRef(rn, numCols - 1)}`);
  });

  if (spec.signatures) {
    const sig = spec.signatures;
    const sigLeftEnd = typeof sig.leftEndCol === 'number' ? sig.leftEndCol : leftEnd;
    const sigRightStart = typeof sig.rightStartCol === 'number' ? sig.rightStartCol : rightStart;
    rows.push({ height: 12, cells: [] });
    const pushPair = (lTxt, lS, rTxt, rS) => {
      const rn = rows.length + 1;
      const cells = new Array(numCols).fill(null).map(() => ({ v: '', s: 0 }));
      cells[0] = { v: lTxt || '', s: lS };
      cells[sigRightStart] = { v: rTxt || '', s: rS };
      rows.push({ height: 21, cells });
      if (sigLeftEnd > 0) merges.push(`${cellRef(rn, 0)}:${cellRef(rn, sigLeftEnd)}`);
      merges.push(`${cellRef(rn, sigRightStart)}:${cellRef(rn, numCols - 1)}`);
    };
    if (sig.alignTitlesLevel && !sig.leftLunar && !sig.leftSolar) {
      if (sig.rightLunar) pushPair('', 0, sig.rightLunar, 13);
      if (sig.leftSeen || sig.rightSolar) pushPair(sig.leftSeen || '', 1, sig.rightSolar || '', 13);
      if (sig.leftTitle || sig.rightTitle) pushPair(sig.leftTitle || '', 25, sig.rightTitle || '', 25);
    } else {
      if (sig.rightLunar) pushPair('', 0, sig.rightLunar, 13);
      if (sig.leftSeen || sig.rightSolar) pushPair(sig.leftSeen || '', 1, sig.rightSolar || '', 13);
      if (sig.leftLunar || sig.rightTitle) pushPair(sig.leftLunar || '', 13, sig.rightTitle || '', 25);
      if (sig.leftSolar) pushPair(sig.leftSolar || '', 13, '', 0);
      if (sig.leftTitle) pushPair(sig.leftTitle || '', 25, '', 0);
    }
  }

  return {
    sheetName: spec.sheetName || 'របាយការណ៍',
    colWidths,
    rows,
    merges,
    orientation: spec.orientation === 'landscape' ? 'landscape' : 'portrait',
    extraImages,
    ...(spec.repeatHeaderRows && headerStartRow > 0 && headerEndRow >= headerStartRow
      ? { repeatRows: [headerStartRow, headerEndRow] }
      : {})
  };
}

export async function exportGenericAdminSheetToExcel(spec = {}) {
  const dividerPng = await loadRoyalDividerPngBytes('#000000');
  const built = buildGenericAdminWorksheetSpec(spec, dividerPng);
  downloadMultiSheetStyledXlsx([built], spec.fileName || 'Report.xlsx');
}

export async function exportMultiSheetAdminExcel(sheetSpecs = [], fileName = 'Workbook.xlsx') {
  if (!Array.isArray(sheetSpecs) || sheetSpecs.length === 0) return;
  const dividerPng = await loadRoyalDividerPngBytes('#000000');
  const builtSheets = sheetSpecs.map((sp) => buildGenericAdminWorksheetSpec(sp, dividerPng));
  downloadMultiSheetStyledXlsx(builtSheets, fileName);
}

