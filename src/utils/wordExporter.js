// Authentic OpenXML (.docx) Word Document Exporter matching the Official A4 Documents in the App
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
import {
  formatMinistryLunarDateLine,
  formatMinistrySolarDateLine
} from './ministryReportBuilder.js';
import { buildZipArchive, escapeXml, triggerBlobDownload, loadOfficialLogoBytes, loadRedOfficialLogoBytes } from './openXmlZip.js';
import { splitStaffDisplayName } from './awardCeremonyBuilder.js';

const FONT_MOUL = 'Khmer OS Muol Light';
const FONT_SIEMREAP = 'Khmer OS Siemreap';
const FONT_BATTAMBANG = 'Khmer OS Battambang';
const FONT_TACTEING = 'Tacteing';
const FONT_ROMAN = 'Times New Roman';

/**
 * Create the authentic Khmer ornamental divider paragraph using character '3' in Font "Tacteing"
 * matching the original Word (.docx) templates (w:ascii="Tacteing" w:hAnsi="Tacteing" w:cs="Tacteing", 28pt = w:sz 56).
 */
function wTacteingDividerParagraph({ color = '000000', sizePt = 28 } = {}) {
  const halfPts = Math.round(sizePt * 2);
  const colorXml = color && color !== '000000' ? `<w:color w:val="${color}"/>` : '';
  return `<w:p>
    <w:pPr>
      <w:keepLines/>
      <w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/>
      <w:jc w:val="center"/>
    </w:pPr>
    <w:r>
      <w:rPr>
        <w:rFonts w:ascii="${FONT_TACTEING}" w:hAnsi="${FONT_TACTEING}" w:cs="${FONT_TACTEING}"/>
        ${colorXml}
        <w:sz w:val="${halfPts}"/>
        <w:szCs w:val="${halfPts}"/>
      </w:rPr>
      <w:t>3</w:t>
    </w:r>
  </w:p>`;
}

/**
 * Create a Word paragraph (<w:p>) with Khmer font, size (in pt), alignment, and spacing
 * (Strict ECMA-376 element order: <w:spacing> before <w:ind> before <w:jc>, and <w:color>/<w:sz> before <w:u>)
 * Matches the original templates: single line spacing (w:line=240) and zero paragraph spacing by default,
 * and never applies faux-bold to Khmer OS Muol Light (it is already a display face).
 */
function wParagraph(text, {
  font = FONT_SIEMREAP,
  sizePt = 11,
  bold = false,
  italic = false,
  underline = false,
  align = 'left', // 'left' | 'center' | 'right' | 'both'
  color = '000000',
  spaceBefore = 0,
  spaceAfter = 0,
  lineSpacing = 240,
  indentLeft = 0,
  firstLine = 0,
  keepNext = false
} = {}) {
  const halfPts = Math.round(sizePt * 2);
  const bXml = bold && font !== FONT_MOUL ? '<w:b/><w:bCs/>' : '';
  const iXml = italic ? '<w:i/><w:iCs/>' : '';
  const uXml = underline
    ? `<w:u w:val="${underline === 'double' ? 'double' : 'single'}"/>`
    : '';
  const colorXml = color && color !== '000000' ? `<w:color w:val="${color}"/>` : '';
  const indAttrs = [
    indentLeft > 0 ? `w:left="${indentLeft}"` : '',
    firstLine > 0 ? `w:firstLine="${firstLine}"` : ''
  ].filter(Boolean).join(' ');
  const indXml = indAttrs ? `<w:ind ${indAttrs}/>` : '';
  const keepXml = keepNext ? '<w:keepNext/><w:keepLines/>' : '<w:keepLines/>';

  return `<w:p>
    <w:pPr>
      ${keepXml}
      <w:spacing w:before="${spaceBefore}" w:after="${spaceAfter}" w:line="${lineSpacing}" w:lineRule="auto"/>
      ${indXml}
      <w:jc w:val="${align}"/>
    </w:pPr>
    <w:r>
      <w:rPr>
        <w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}" w:eastAsia="${font}"/>
        ${bXml}
        ${iXml}
        ${colorXml}
        <w:sz w:val="${halfPts}"/>
        <w:szCs w:val="${halfPts}"/>
        ${uXml}
        <w:cs/>
        <w:lang w:val="km-KH" w:eastAsia="en-US" w:bidi="km-KH"/>
      </w:rPr>
      <w:t xml:space="preserve">${escapeXml(text)}</w:t>
    </w:r>
  </w:p>`;
}

/**
 * Create an inline Logo paragraph (<w:p>) embedding rIdLogo (word/media/logo.png)
 */
function wLogoParagraph(sizeEmu = 520000, { align = 'center', indentLeft = 0, indentRight = 0, heightEmu = 0 } = {}) {
  const cx = sizeEmu;
  const cy = heightEmu > 0 ? heightEmu : sizeEmu;
  const indAttrs = [
    indentLeft > 0 ? `w:left="${indentLeft}"` : '',
    indentRight > 0 ? `w:right="${indentRight}"` : ''
  ].filter(Boolean).join(' ');
  const indXml = indAttrs ? `<w:ind ${indAttrs}/>` : '';
  return `<w:p>
    <w:pPr>
      <w:spacing w:before="0" w:after="40" w:line="240" w:lineRule="auto"/>
      ${indXml}
      <w:jc w:val="${align}"/>
    </w:pPr>
    <w:r>
      <w:rPr>
        <w:noProof/>
      </w:rPr>
      <w:drawing>
        <wp:inline distT="0" distB="0" distL="0" distR="0">
          <wp:extent cx="${cx}" cy="${cy}"/>
          <wp:effectExtent l="0" t="0" r="0" b="0"/>
          <wp:docPr id="1" name="Official School Logo"/>
          <wp:cNvGraphicFramePr>
            <a:graphicFrameLocks noChangeAspect="1"/>
          </wp:cNvGraphicFramePr>
          <a:graphic>
            <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
              <pic:pic>
                <pic:nvPicPr>
                  <pic:cNvPr id="1" name="logo.png"/>
                  <pic:cNvPicPr/>
                </pic:nvPicPr>
                <pic:blipFill>
                  <a:blip r:embed="rIdLogo"/>
                  <a:stretch>
                    <a:fillRect/>
                  </a:stretch>
                </pic:blipFill>
                <pic:spPr>
                  <a:xfrm>
                    <a:off x="0" y="0"/>
                    <a:ext cx="${cx}" cy="${cy}"/>
                  </a:xfrm>
                  <a:prstGeom prst="rect">
                    <a:avLst/>
                  </a:prstGeom>
                </pic:spPr>
              </pic:pic>
            </a:graphicData>
          </a:graphic>
        </wp:inline>
      </w:drawing>
    </w:r>
  </w:p>`;
}

/**
 * Create a Word table cell (<w:tc>)
 */
function wCell(paragraphsXml, {
  widthDxa = 1500,
  gridSpan = 1,
  vMerge = '',
  shdFill = '',
  vAlign = 'center',
  marginsDxa = { top: 24, bottom: 24, left: 40, right: 40 }
} = {}) {
  const spanXml = gridSpan > 1 ? `<w:gridSpan w:val="${gridSpan}"/>` : '';
  const vmXml = vMerge === 'restart'
    ? '<w:vMerge w:val="restart"/>'
    : vMerge === 'continue'
      ? '<w:vMerge/>'
      : '';
  const shdXml = shdFill ? `<w:shd w:val="clear" w:color="auto" w:fill="${shdFill}"/>` : '';
  return `<w:tc>
    <w:tcPr>
      <w:tcW w:w="${widthDxa}" w:type="dxa"/>
      ${spanXml}
      ${vmXml}
      ${shdXml}
      <w:tcMar>
        <w:top w:w="${marginsDxa.top}" w:type="dxa"/>
        <w:left w:w="${marginsDxa.left}" w:type="dxa"/>
        <w:bottom w:w="${marginsDxa.bottom}" w:type="dxa"/>
        <w:right w:w="${marginsDxa.right}" w:type="dxa"/>
      </w:tcMar>
      <w:vAlign w:val="${vAlign}"/>
    </w:tcPr>
    ${paragraphsXml}
  </w:tc>`;
}

// Zero cell padding for borderless layout tables (header / signatures) so long lines never wrap
const ZERO_MARGINS = { top: 0, bottom: 0, left: 0, right: 0 };

/**
 * Build a 2-row borderless Word header table that places:
 * - Row 1: Official School Logo on the left (horizontally centered above `leftTextWidth`)
 *          flush at the top edge alongside the page-centered Tacteing "3" divider,
 *          so the top of the logo sits directly underneath "ជាតិ សាសនា ព្រះមហាក្សត្រ".
 * - Row 2: Centered left school text block spanning `leftTextWidth` directly under the logo.
 */
function buildWordRaisedLogoHeaderTable({
  contentWidth,
  leftTextWidth,
  hasLogo,
  logoEmu,
  dividerColor = '000000',
  dividerSizePt = 28,
  leftTextParasXml
}) {
  const centerColWidth = 2200 + ((contentWidth - 2200) % 2);
  const sideColWidth = Math.floor((contentWidth - centerColWidth) / 2);
  const clampedLeftW = Math.max(sideColWidth + 100, Math.min(leftTextWidth, sideColWidth + centerColWidth - 200));
  const g0 = sideColWidth;
  const g1 = clampedLeftW - sideColWidth;
  const g2 = (sideColWidth + centerColWidth) - clampedLeftW;
  const g3 = contentWidth - (g0 + g1 + g2);

  const logoWidthDxa = Math.round(logoEmu / 635);
  const logoIndentLeft = Math.max(0, Math.round(clampedLeftW / 2 - logoWidthDxa / 2));
  const logoCellXml = hasLogo
    ? wLogoParagraph(logoEmu, { align: 'left', indentLeft: logoIndentLeft })
    : wParagraph('', { sizePt: 4 });
  const dividerCellXml = wTacteingDividerParagraph({ color: dividerColor, sizePt: dividerSizePt });
  const emptyCellXml = wParagraph('', { sizePt: 4 });

  const row1Xml = `<w:tr>
    ${wCell(logoCellXml, { widthDxa: g0, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
    ${wCell(dividerCellXml, { widthDxa: g1 + g2, gridSpan: 2, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
    ${wCell(emptyCellXml, { widthDxa: g3, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
  </w:tr>`;
  const row2Xml = `<w:tr>
    ${wCell(leftTextParasXml, { widthDxa: g0 + g1, gridSpan: 2, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
    ${wCell(emptyCellXml, { widthDxa: g2 + g3, gridSpan: 2, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
  </w:tr>`;

  return wTable([g0, g1, g2, g3], [row1Xml, row2Xml], { bordered: false });
}

/**
 * Create a bordered or borderless Word table (<w:tbl>)
 * Bordered tables use thin 0.5pt (w:sz=4) lines exactly like the original templates.
 */
function wTable(colWidthsDxa = [], rowsXml = [], { bordered = true } = {}) {
  const totalWidth = colWidthsDxa.reduce((s, w) => s + w, 0);
  const gridColsXml = colWidthsDxa.map(w => `<w:gridCol w:w="${w}"/>`).join('');
  const borderAttr = bordered
    ? 'w:val="single" w:sz="4" w:space="0" w:color="4B5563"'
    : 'w:val="none" w:sz="0" w:space="0" w:color="auto"';
  const normalizedRows = bordered
    ? rowsXml.map(row => {
        if (row.includes('<w:cantSplit')) return row;
        if (row.includes('<w:trPr>')) {
          return row.replace('<w:trPr>', '<w:trPr><w:cantSplit/>');
        }
        return row.replace('<w:tr>', '<w:tr><w:trPr><w:cantSplit/></w:trPr>');
      })
    : rowsXml;

  return `<w:tbl>
    <w:tblPr>
      <w:tblW w:w="${totalWidth}" w:type="dxa"/>
      <w:jc w:val="center"/>
      <w:tblBorders>
        <w:top ${borderAttr}/>
        <w:left ${borderAttr}/>
        <w:bottom ${borderAttr}/>
        <w:right ${borderAttr}/>
        <w:insideH ${borderAttr}/>
        <w:insideV ${borderAttr}/>
      </w:tblBorders>
      <w:tblLayout w:type="fixed"/>
    </w:tblPr>
    <w:tblGrid>${gridColsXml}</w:tblGrid>
    ${normalizedRows.join('')}
  </w:tbl>`;
}

// Usable width of the official Leave / ID Card / Finance templates (A4 11906 - 567 - 567)
const OFFICIAL_CONTENT_DXA = 10772;
const OFFICIAL_PAGE_MARGINS = { top: 709, right: 567, bottom: 568, left: 567 };

/**
 * Build the 2-column Official Ministry & Kingdom Header Table
 * (school name printed exactly as in the original template, without an extra 'សាលា' prefix)
 */
function buildWordOfficialHeader(
  metadata = {},
  _includeSalaPrefix = false,
  hasLogo = false,
  totalWidthDxa = OFFICIAL_CONTENT_DXA,
  headerOpts = {}
) {
  const ministry = metadata.ministry || 'មន្ទីរធម្មការ និងសាសនា ខេត្តកំពង់ចាម';
  const rawSchool = String(metadata.school || 'ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង');
  const school = headerOpts.preserveSchoolPrefix ? rawSchool : rawSchool.replace(/^សាលា(?=ពុទ្ធិក)/, '');
  const location = metadata.location || 'ក្រុងកំពង់ចាម';
  const logoEmu = headerOpts.logoEmu || 420000;
  const lineSpaceAfter = headerOpts.lineSpaceAfter || 0;

  const leftParas = [
    ...(hasLogo ? [wLogoParagraph(logoEmu)] : []),
    wParagraph(ministry, { font: FONT_MOUL, sizePt: 11, align: 'center', spaceAfter: lineSpaceAfter }),
    wParagraph(school, { font: FONT_MOUL, sizePt: 11, align: 'center', spaceAfter: lineSpaceAfter }),
    wParagraph(location, { font: FONT_MOUL, sizePt: 11, align: 'center', spaceAfter: lineSpaceAfter })
  ].join('');

  const rightParas = [
    wParagraph('ព្រះរាជាណាចក្រកម្ពុជា', { font: FONT_MOUL, sizePt: 14, align: 'center', spaceAfter: lineSpaceAfter }),
    wParagraph('ជាតិ សាសនា ព្រះមហាក្សត្រ', { font: FONT_MOUL, sizePt: 12, align: 'center', spaceAfter: lineSpaceAfter }),
    wTacteingDividerParagraph({ color: '000000', sizePt: 28 })
  ].join('');

  const leftW = Math.round((5500 / OFFICIAL_CONTENT_DXA) * totalWidthDxa);
  const widths = [leftW, totalWidthDxa - leftW];
  const rowXml = `<w:tr>
    ${wCell(leftParas, { widthDxa: widths[0], vAlign: 'top', marginsDxa: ZERO_MARGINS })}
    ${wCell(rightParas, { widthDxa: widths[1], vAlign: 'top', marginsDxa: ZERO_MARGINS })}
  </w:tr>`;

  return wTable(widths, [rowXml], { bordered: false });
}

/**
 * Build the 3-line official report title (របាយការណ៍ / ស្ដីពី / title) used by every original template
 */
function buildWordReportTitle(titleText, titleOpts = {}) {
  const line1Pt = titleOpts.line1Pt || 14;
  const line2Pt = titleOpts.line2Pt || 14;
  const line3Pt = titleOpts.line3Pt || 14;
  return [
    wParagraph('របាយការណ៍', { font: FONT_MOUL, sizePt: line1Pt, align: 'center', spaceBefore: 120 }),
    wParagraph('ស្ដីពី', { font: FONT_MOUL, sizePt: line2Pt, align: 'center' }),
    wParagraph(titleText, { font: FONT_MOUL, sizePt: line3Pt, align: 'center', spaceAfter: 120 })
  ].join('');
}

/**
 * Build the 2-column Official Director & Reporter Signatures Block Table
 */
function buildWordOfficialSignatures(
  metadata = {},
  reportDates = {},
  isFinance = false,
  totalWidthDxa = OFFICIAL_CONTENT_DXA,
  sigOpts = {}
) {
  const directorTitle = (!metadata.directorTitle || metadata.directorTitle === 'ព្រះចៅអធិការ' || metadata.directorTitle === 'ព្រះនាយក')
    ? 'នាយកសាលា'
    : metadata.directorTitle;
  const reporterTitle = metadata.reporterTitle || 'អ្នកធ្វើរបាយការណ៍';
  const approvalSizePt = sigOpts.approvalSizePt || 11;
  const dateSizePt = sigOpts.dateSizePt || 11;
  const dateSpaceAfter = sigOpts.dateSpaceAfter || 0;
  const titleSpaceBefore = sigOpts.titleSpaceBefore ?? 30;

  const leftLunar = isFinance
    ? `ថ្ងៃ………..…….ខែ………..….ឆ្នាំ${reportDates.zodiac || 'មមី'} ${reportDates.sak || 'អដ្ឋស័ក'} ព.ស.${reportDates.beYear || '២៥៧០'}`
    : `ថ្ងៃ..............ខែ...........ឆ្នាំ${reportDates.zodiac || 'មមី'}${reportDates.sak || 'អដ្ឋស័ក'} ព.ស ${reportDates.beYear || '២៥៧០'}`;
  const leftSolar = isFinance
    ? `ថ្ងៃទី………. ខែ……….. ឆ្នាំ${reportDates.yearKhmer || '២០២៦'}`
    : `ត្រូវនឹងថ្ងៃទី....... ខែ............ ឆ្នាំ${reportDates.yearKhmer || '២០២៦'}`;

  const rightLunar = reportDates.lunarDateText || '';
  const rightSolar = isFinance ? (reportDates.solarDateTextFinance || '') : (reportDates.solarDateTextLeave || '');

  const leftParas = [
    wParagraph('បានឃើញ និង……………..', { font: FONT_MOUL, sizePt: approvalSizePt, align: 'center', spaceAfter: dateSpaceAfter, keepNext: true }),
    wParagraph(leftLunar, { font: FONT_SIEMREAP, sizePt: dateSizePt, align: 'center', spaceAfter: dateSpaceAfter, keepNext: true }),
    wParagraph(leftSolar, { font: FONT_SIEMREAP, sizePt: dateSizePt, align: 'center', spaceAfter: dateSpaceAfter, keepNext: true }),
    wParagraph(directorTitle, { font: FONT_MOUL, sizePt: 12, align: 'center', spaceBefore: titleSpaceBefore, spaceAfter: 0 })
  ].join('');

  const rightParas = [
    wParagraph(rightLunar, { font: FONT_SIEMREAP, sizePt: dateSizePt, align: 'center', spaceAfter: dateSpaceAfter, keepNext: true }),
    wParagraph(rightSolar, { font: FONT_SIEMREAP, sizePt: dateSizePt, align: 'center', spaceAfter: dateSpaceAfter, keepNext: true }),
    wParagraph(reporterTitle, { font: FONT_MOUL, sizePt: 12, align: 'center', spaceBefore: titleSpaceBefore, spaceAfter: 0 })
  ].join('');

  const leftW = Math.round((5000 / OFFICIAL_CONTENT_DXA) * totalWidthDxa);
  const widths = [leftW, totalWidthDxa - leftW];
  const rowXml = `<w:tr>
    <w:trPr><w:cantSplit/></w:trPr>
    ${wCell(leftParas, { widthDxa: widths[0], vAlign: 'top', marginsDxa: ZERO_MARGINS })}
    ${wCell(rightParas, { widthDxa: widths[1], vAlign: 'top', marginsDxa: ZERO_MARGINS })}
  </w:tr>`;

  return wTable(widths, [rowXml], { bordered: false });
}

/**
 * Scale template column widths proportionally so they fill the official usable width exactly
 */
function fitColumns(widths, total = OFFICIAL_CONTENT_DXA) {
  const sum = widths.reduce((s, w) => s + w, 0);
  const scaled = widths.map(w => Math.floor((w * total) / sum));
  scaled[scaled.length - 1] += total - scaled.reduce((s, w) => s + w, 0);
  return scaled;
}

const TACTEING_FONT_GUID = '{4B544143-5445-494E-4746-4F4E54303031}';
const EMBEDDED_FONT_SPECS = {
  tacteing: {
    url: '/fonts/Tacteing.ttf',
    name: FONT_TACTEING,
    rId: 'rIdTacteing',
    fileName: 'Tacteing.odttf',
    guid: TACTEING_FONT_GUID
  },
  moul: {
    url: '/fonts/KhmerOSmuollight.ttf',
    name: FONT_MOUL,
    rId: 'rIdKhmerMoul',
    fileName: 'KhmerOSmuollight.odttf',
    guid: '{4B484D4F-554C-4C49-4748-543030303032}'
  },
  siemreap: {
    url: '/fonts/KhmerOSsiemreap.ttf',
    name: FONT_SIEMREAP,
    rId: 'rIdKhmerSiemreap',
    fileName: 'KhmerOSsiemreap.odttf',
    guid: '{4B485349-454D-5245-4150-303030303033}'
  },
  battambang: {
    url: '/fonts/KhmerOSbattambang.ttf',
    name: FONT_BATTAMBANG,
    rId: 'rIdKhmerBattambang',
    fileName: 'KhmerOSbattambang.odttf',
    guid: '{4B484241-5454-414D-4241-4E4730303034}'
  }
};
let cachedTacteingOdttfBytes = null;
const cachedOdttfFontBytes = {};

/**
 * Obfuscate raw TrueType font bytes per ECMA-376 Part 1 §17.8.1 (XOR first 32 bytes with reversed 16-byte GUID)
 */
function obfuscateTtfToOdttf(raw, guid) {
  if (!raw || raw.length < 64) return null;
  const hex = String(guid || '').replace(/[{}-]/g, '');
  if (hex.length !== 32) return null;
  const key = new Uint8Array(16);
  for (let i = 0; i < 16; i++) {
    key[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  const odttf = new Uint8Array(raw);
  for (let i = 0; i < 16; i++) {
    const k = key[15 - i];
    odttf[i] ^= k;
    odttf[i + 16] ^= k;
  }
  return odttf;
}

/**
 * Load and cache an obfuscated .odttf font by spec key ('tacteing' | 'moul' | 'siemreap' | 'battambang')
 */
async function loadEmbeddedOdttfFont(fontKey) {
  const spec = EMBEDDED_FONT_SPECS[fontKey];
  if (!spec) return null;
  if (cachedOdttfFontBytes[fontKey]) return cachedOdttfFontBytes[fontKey];
  try {
    if (typeof fetch !== 'function') return null;
    const res = await fetch(spec.url, { cache: 'force-cache' });
    if (!res.ok) return null;
    const raw = new Uint8Array(await res.arrayBuffer());
    const odttf = obfuscateTtfToOdttf(raw, spec.guid);
    if (!odttf) return null;
    cachedOdttfFontBytes[fontKey] = odttf;
    if (fontKey === 'tacteing') {
      cachedTacteingOdttfBytes = odttf;
    }
    return odttf;
  } catch {
    return null;
  }
}

/**
 * Load multiple embedded Khmer/Tacteing fonts for Mobile WYSIWYG Word exports so phones without
 * Khmer OS desktop fonts installed still render exact Muol Light / Siemreap / Battambang / Tacteing glyphs.
 */
async function loadMobileEmbeddedFonts(fontKeys = ['tacteing', 'moul', 'siemreap']) {
  const results = await Promise.all(fontKeys.map(async (k) => [k, await loadEmbeddedOdttfFont(k)]));
  const map = {};
  for (const [k, bytes] of results) {
    if (bytes && bytes.length > 0) map[k] = bytes;
  }
  return map;
}

/**
 * Load /fonts/Tacteing.ttf and obfuscate the first 32 bytes per ECMA-376 Part 1 §17.8.1
 * so Microsoft Word embeds and renders the Tacteing '3' ornamental divider even if Tacteing is not installed in Windows Fonts.
 */
async function loadTacteingOdttfBytes() {
  if (cachedTacteingOdttfBytes) return cachedTacteingOdttfBytes;
  return loadEmbeddedOdttfFont('tacteing');
}

/**
 * Package Word body XML into a complete .docx ZIP archive and trigger browser download
 * options.pageMargins  — official page margins (dxa)
 * options.headerXml    — optional word/header1.xml body (e.g. full-page background watermark)
 * options.footerXml    — optional word/footer1.xml body (e.g. page number)
 * options.headerMedia  — optional { path, bytes, ext, contentType } image referenced by rIdBg in header1.xml
 * options.embeddedFonts — optional map { tacteing?, moul?, siemreap?, battambang? } of obfuscated .odttf Uint8Arrays (Mobile WYSIWYG)
 */
function downloadDocxDocument(bodyContentXml, fileName = 'Report.docx', logoBytes = null, options = {}) {
  const hasLogo = Boolean(logoBytes && logoBytes.length > 0);
  const embeddedMap = {};
  if (options.embeddedFonts && typeof options.embeddedFonts === 'object') {
    for (const key of Object.keys(EMBEDDED_FONT_SPECS)) {
      const b = options.embeddedFonts[key];
      if (b && b.length > 0) embeddedMap[key] = b;
    }
  }
  if (!embeddedMap.tacteing) {
    const tacteingOdttf = options.tacteingOdttf || cachedTacteingOdttfBytes;
    if (tacteingOdttf && tacteingOdttf.length > 0) {
      embeddedMap.tacteing = tacteingOdttf;
    }
  }
  const embeddedFontKeys = Object.keys(embeddedMap);
  const hasAnyEmbeddedFonts = embeddedFontKeys.length > 0;
  const includeRomanFont = Boolean(options.includeRomanFont);
  const m = { ...OFFICIAL_PAGE_MARGINS, ...(options.pageMargins || {}) };
  const pgSz = options.pageSize || { w: 11906, h: 16838 };
  const hasHeader = Boolean(options.headerXml);
  const hasFooter = Boolean(options.footerXml);
  const headerMedia = hasHeader && options.headerMedia && options.headerMedia.bytes?.length ? options.headerMedia : null;
  const NS = `xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
  xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
  xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"
  xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
  xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"
  xmlns:v="urn:schemas-microsoft-com:vml"
  xmlns:o="urn:schemas-microsoft-com:office:office"
  xmlns:w10="urn:schemas-microsoft-com:office:word"`;

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document
  ${NS}>
  <w:body>
    ${bodyContentXml}
    <w:sectPr>
      ${hasHeader ? '<w:headerReference w:type="default" r:id="rIdHdr1"/>' : ''}
      ${hasFooter ? '<w:footerReference w:type="default" r:id="rIdFtr1"/>' : ''}
      <w:pgSz w:w="${pgSz.w}" w:h="${pgSz.h}"${pgSz.orient ? ` w:orient="${pgSz.orient}"` : ''}/>
      <w:pgMar w:top="${m.top}" w:right="${m.right}" w:bottom="${m.bottom}" w:left="${m.left}" w:header="${m.header ?? 284}" w:footer="${m.footer ?? 284}" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="${FONT_SIEMREAP}" w:hAnsi="${FONT_SIEMREAP}" w:cs="${FONT_SIEMREAP}" w:eastAsia="${FONT_SIEMREAP}"/>
        <w:sz w:val="22"/>
        <w:szCs w:val="22"/>
        <w:lang w:val="km-KH" w:eastAsia="en-US" w:bidi="km-KH"/>
      </w:rPr>
    </w:rPrDefault>
    <w:pPrDefault>
      <w:pPr>
        <w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/>
      </w:pPr>
    </w:pPrDefault>
  </w:docDefaults>
</w:styles>`;

  const settingsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  ${hasAnyEmbeddedFonts ? '<w:embedTrueTypeFonts/>' : ''}
  <w:compat>
    <w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/>
  </w:compat>
</w:settings>`;

  const embedTag = (key) =>
    embeddedMap[key]
      ? `<w:embedRegular r:id="${EMBEDDED_FONT_SPECS[key].rId}" w:fontKey="${EMBEDDED_FONT_SPECS[key].guid}"/>`
      : '';

  const romanFontXml = includeRomanFont
    ? `
  <w:font w:name="${FONT_ROMAN}">
    <w:panose1 w:val="02020603050405020304"/>
    <w:charset w:val="00"/>
    <w:family w:val="roman"/>
    <w:pitch w:val="variable"/>
    <w:sig w:usb0="E0002EFF" w:usb1="C000785B" w:usb2="00000009" w:usb3="00000000" w:csb0="000001FF" w:csb1="00000000"/>
  </w:font>`
    : '';

  const fontTableXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:fonts xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:font w:name="Khmer OS Muol Light">
    <w:panose1 w:val="02000500000000020004"/>
    <w:charset w:val="00"/>
    <w:family w:val="auto"/>
    <w:pitch w:val="variable"/>
    <w:sig w:usb0="A00000EF" w:usb1="5000204A" w:usb2="00010000" w:usb3="00000000" w:csb0="00000111" w:csb1="00000000"/>
    ${embedTag('moul')}
  </w:font>
  <w:font w:name="Khmer OS Siemreap">
    <w:panose1 w:val="02000500000000020004"/>
    <w:charset w:val="00"/>
    <w:family w:val="auto"/>
    <w:pitch w:val="variable"/>
    <w:sig w:usb0="A00000EF" w:usb1="5000204A" w:usb2="00010000" w:usb3="00000000" w:csb0="00000111" w:csb1="00000000"/>
    ${embedTag('siemreap')}
  </w:font>
  <w:font w:name="Khmer OS Battambang">
    <w:panose1 w:val="02000500000000020004"/>
    <w:charset w:val="00"/>
    <w:family w:val="auto"/>
    <w:pitch w:val="variable"/>
    <w:sig w:usb0="A00000EF" w:usb1="5000204A" w:usb2="00010000" w:usb3="00000000" w:csb0="00000111" w:csb1="00000000"/>
    ${embedTag('battambang')}
  </w:font>
  <w:font w:name="Tacteing">
    <w:panose1 w:val="00000000000000000000"/>
    <w:charset w:val="00"/>
    <w:family w:val="auto"/>
    <w:pitch w:val="variable"/>
    <w:sig w:usb0="00000003" w:usb1="00000000" w:usb2="00000000" w:usb3="00000000" w:csb0="00000001" w:csb1="00000000"/>
    ${embedTag('tacteing')}
  </w:font>${romanFontXml}
</w:fonts>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  ${hasAnyEmbeddedFonts ? '<Default Extension="odttf" ContentType="application/vnd.openxmlformats-officedocument.obfuscatedFont"/>' : ''}
  ${hasLogo || (headerMedia && headerMedia.ext === 'png') ? '<Default Extension="png" ContentType="image/png"/>' : ''}
  ${headerMedia && headerMedia.ext !== 'png' ? `<Default Extension="${headerMedia.ext}" ContentType="${headerMedia.contentType}"/>` : ''}
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>
  <Override PartName="/word/fontTable.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml"/>
  ${hasHeader ? '<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>' : ''}
  ${hasFooter ? '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>' : ''}
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const docRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>
  <Relationship Id="rIdFontTable" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/fontTable" Target="fontTable.xml"/>
  ${hasLogo ? '<Relationship Id="rIdLogo" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/logo.png"/>' : ''}
  ${hasHeader ? '<Relationship Id="rIdHdr1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>' : ''}
  ${hasFooter ? '<Relationship Id="rIdFtr1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>' : ''}
</Relationships>`;

  const entries = [
    { path: '[Content_Types].xml', data: contentTypesXml },
    { path: '_rels/.rels', data: relsXml },
    { path: 'word/document.xml', data: documentXml },
    { path: 'word/_rels/document.xml.rels', data: docRelsXml },
    { path: 'word/styles.xml', data: stylesXml },
    { path: 'word/settings.xml', data: settingsXml },
    { path: 'word/fontTable.xml', data: fontTableXml }
  ];

  if (hasAnyEmbeddedFonts) {
    const fontRelsRows = embeddedFontKeys
      .map((key) => {
        const spec = EMBEDDED_FONT_SPECS[key];
        return `  <Relationship Id="${spec.rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/font" Target="fonts/${spec.fileName}"/>`;
      })
      .join('\n');
    entries.push({
      path: 'word/_rels/fontTable.xml.rels',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${fontRelsRows}
</Relationships>`
    });
    for (const key of embeddedFontKeys) {
      entries.push({
        path: `word/fonts/${EMBEDDED_FONT_SPECS[key].fileName}`,
        data: embeddedMap[key]
      });
    }
  }

  if (hasLogo) {
    entries.push({ path: 'word/media/logo.png', data: logoBytes });
  }

  if (hasHeader) {
    entries.push({
      path: 'word/header1.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:hdr ${NS}>
  ${options.headerXml}
</w:hdr>`
    });
    if (headerMedia) {
      entries.push({
        path: 'word/_rels/header1.xml.rels',
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdBg" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="${headerMedia.path}"/>
</Relationships>`
      });
      entries.push({ path: `word/${headerMedia.path}`, data: headerMedia.bytes });
    }
  }

  if (hasFooter) {
    entries.push({
      path: 'word/footer1.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr ${NS}>
  ${options.footerXml}
</w:ftr>`
    });
  }

  const zipBytes = buildZipArchive(entries);

  const cleanFileName = fileName.endsWith('.docx') ? fileName : `${fileName}.docx`;
  triggerBlobDownload(
    zipBytes,
    cleanFileName,
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  );
}

/**
 * 1. Export Leave Records to Official Word (.docx) matching OfficialLeaveDocument.jsx
 */
export async function exportLeaveToWord(records = [], monthLabel = 'កក្កដា ២០២៦', metadata = {}, options = {}) {
  const isMobileWysiwyg = Boolean(options?.mobileWysiwyg);
  const [logoBytes, tacteingOdttf, embeddedFonts] = await Promise.all([
    options.logoBytes || loadOfficialLogoBytes(),
    isMobileWysiwyg ? Promise.resolve(null) : loadTacteingOdttfBytes(),
    isMobileWysiwyg ? loadMobileEmbeddedFonts(['tacteing', 'moul', 'siemreap']) : Promise.resolve(null)
  ]);
  const hasLogo = Boolean(logoBytes && logoBytes.length > 0);
  const monthKey = options.monthKey || metadata.currentMonth || '2026-07';
  const useKhmer = options.useKhmerNumerals !== false;
  const fmt = (n) => (useKhmer ? toKhmerDigits(n) : String(n));
  const sortedRecords = sortRecordsByDateAsc(records);

  const reportDates = getMonthEndReportDates(monthKey, {
    watName: metadata.wat,
    customLunarTemplate: metadata.lunarDateHeader,
    useKhmerNumerals: useKhmer
  });

  const pageMargins = isMobileWysiwyg
    ? { top: 794, right: 680, bottom: 794, left: 680 }
    : OFFICIAL_PAGE_MARGINS;
  const contentW = isMobileWysiwyg ? 11906 - pageMargins.left - pageMargins.right : OFFICIAL_CONTENT_DXA;

  const colWidths = fitColumns(
    options.compactReasonColumn
      ? [520, 2080, 780, 2740, 1680, 1680, 940] // 1-line 2-reason & 1-line ចំនួនឈប់សរុប for Semester/Year
      : [580, 2150, 920, 2550, 1480, 1680, 1040],
    contentW
  );
  const sixthColHeader = options.dateColumnHeader || (options.compactReasonColumn ? 'ចំនួនឈប់សរុប' : 'កាលបរិច្ឆេទ');
  const headers = ['ល.រ', 'គោត្តនាម-និងនាម', 'ថ្នាក់', 'មូលហេតុ', 'ចំនួនឈប់', sixthColHeader, 'ផ្សេងៗ'];

  const headerRowXml = `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>
    ${headers.map((h, i) => wCell(
    wParagraph(h, { font: FONT_MOUL, sizePt: 11, align: 'center' }),
    { widthDxa: colWidths[i] }
  )).join('')}
  </w:tr>`;

  const dataRowsXml = sortedRecords.length === 0
    ? [
      `<w:tr>${wCell(
        wParagraph('មិនទាន់មានទិន្នន័យច្បាប់សម្រាប់ខែនេះនៅឡើយទេ។', { font: FONT_SIEMREAP, sizePt: 11, align: 'center' }),
        { widthDxa: contentW, gridSpan: 7 }
      )}</w:tr>`
    ]
    : sortedRecords.map((r, idx) => {
      const normalizedDate = normalizeRecordDateStr(r.date || '');
      const cleanDate = useKhmer ? toKhmerDigits(normalizedDate) : normalizedDate;
      const vals = [
        { text: fmt(idx + 1), align: 'center', sizePt: 11 },
        { text: r.name || '', align: 'left', sizePt: 11 },
        { text: useKhmer ? toKhmerDigits(r.grade || '') : (r.grade || ''), align: 'center', sizePt: 11 },
        { text: String(r.reason || '').replace(/\s+/g, ' ').trim(), align: 'left', sizePt: 11 },
        { text: r.duration || '', align: 'center', sizePt: String(r.duration || '').length > 12 ? 9.5 : 11 },
        { text: cleanDate, align: 'center', sizePt: 11 },
        { text: r.note || '', align: 'center', sizePt: 11 }
      ];
      return `<w:tr>${vals.map((v, i) => wCell(
        wParagraph(v.text, { font: FONT_SIEMREAP, sizePt: v.sizePt || 11, align: v.align }),
        { widthDxa: colWidths[i] }
      )).join('')}</w:tr>`;
    });

  const monthNameOnly = String(monthLabel || '').trim().split(/\s+/)[0] || monthLabel;
  const titleText = options.customPeriodTitle || `ចំនួនសមណសិស្សសុំច្បាប់ ក្នុងខែ${monthLabel}`;
  const sumText = options.customSummaryText || `ចំនួនសមណសិស្សសុំច្បាប់ក្នុងខែ${monthNameOnly} សរុប ${fmt(sortedRecords.length)}អង្គ`;

  const bodyXml = [
    buildWordOfficialHeader(metadata, false, hasLogo, contentW, isMobileWysiwyg ? { logoEmu: 476250 } : {}),
    buildWordReportTitle(titleText),
    wTable(colWidths, [headerRowXml, ...dataRowsXml], { bordered: true }),
    wParagraph(sumText, { font: FONT_SIEMREAP, sizePt: 11, bold: false, align: 'left', indentLeft: 0, spaceBefore: 100, spaceAfter: 80, keepNext: true }),
    buildWordOfficialSignatures(metadata, reportDates, false, contentW)
  ].join('');

  downloadDocxDocument(
    bodyXml,
    `របាយការណ៍ច្បាប់សមណសិស្ស_${String(monthLabel).replace(/\s+/g, '_')}.docx`,
    logoBytes,
    isMobileWysiwyg ? { embeddedFonts, pageMargins } : { tacteingOdttf }
  );
}

/**
 * 2. Export ID Card Purchase Records to Official Word (.docx) matching OfficialIdCardDocument.jsx
 */
export async function exportIdCardToWord(records = [], monthLabel = 'កក្កដា ២០២៦', metadata = {}, options = {}) {
  const isMobileWysiwyg = Boolean(options?.mobileWysiwyg);
  const [logoBytes, tacteingOdttf, embeddedFonts] = await Promise.all([
    options.logoBytes || loadOfficialLogoBytes(),
    isMobileWysiwyg ? Promise.resolve(null) : loadTacteingOdttfBytes(),
    isMobileWysiwyg ? loadMobileEmbeddedFonts(['tacteing', 'moul', 'siemreap']) : Promise.resolve(null)
  ]);
  const hasLogo = Boolean(logoBytes && logoBytes.length > 0);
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

  const pageMargins = isMobileWysiwyg
    ? { top: 794, right: 680, bottom: 794, left: 680 }
    : OFFICIAL_PAGE_MARGINS;
  const contentW = isMobileWysiwyg ? 11906 - pageMargins.left - pageMargins.right : OFFICIAL_CONTENT_DXA;

  const colWidths = fitColumns([600, 2500, 1000, 2000, 1000, 1620, 1680], contentW);
  const headers = ['ល.រ', 'គោត្តនាម-និងនាម', 'ថ្នាក់', 'បរិយាយ', 'ចំនួន', 'តម្លៃ', 'កាលបរិច្ឆេទ'];

  const headerRowXml = `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>
    ${headers.map((h, i) => wCell(
    wParagraph(h, { font: FONT_MOUL, sizePt: 11, align: 'center' }),
    { widthDxa: colWidths[i] }
  )).join('')}
  </w:tr>`;

  const getIdCardMoneyPt = (txt, base = 11) => {
    const len = String(txt || '').trim().length;
    if (len <= 11) return base;
    if (len <= 14) return Math.max(9, base - 1);
    return Math.max(8.5, base - 2);
  };

  const dataRowsXml = sortedRecords.length === 0
    ? [
      `<w:tr>${wCell(
        wParagraph('មិនទាន់មានទិន្នន័យសមណសិស្សទិញកាត ID សម្រាប់ខែនេះនៅឡើយទេ។', { font: FONT_SIEMREAP, sizePt: 11, align: 'center' }),
        { widthDxa: contentW, gridSpan: 7 }
      )}</w:tr>`
    ]
    : sortedRecords.map((r, idx) => {
      const priceText = formatKhmerCurrency(r.price || 0, useKhmer);
      const normalizedDate = normalizeRecordDateStr(r.date || '');
      const displayDate = useKhmer ? toKhmerDigits(normalizedDate) : normalizedDate;
      const vals = [
        { text: fmt(idx + 1), align: 'center', sizePt: 11 },
        { text: r.name || '', align: 'left', sizePt: 11 },
        { text: useKhmer ? toKhmerDigits(r.grade || '') : (r.grade || ''), align: 'center', sizePt: 11 },
        { text: r.item || 'មួយឈុត', align: 'center', sizePt: 11 },
        { text: fmt(r.qty || 1), align: 'center', sizePt: 11 },
        { text: priceText, align: 'right', sizePt: getIdCardMoneyPt(priceText, 11) },
        { text: displayDate, align: 'center', sizePt: 11 }
      ];
      return `<w:tr>${vals.map((v, i) => wCell(
        wParagraph(v.text, { font: FONT_SIEMREAP, sizePt: v.sizePt || 11, align: v.align }),
        { widthDxa: colWidths[i] }
      )).join('')}</w:tr>`;
    });

  const firstFiveWidth = colWidths.slice(0, 5).reduce((s, w) => s + w, 0);
  const totalAmountText = formatKhmerCurrency(totalAmount, useKhmer);
  const totalRowXml = `<w:tr>
    ${wCell(wParagraph('សរុប', { font: FONT_MOUL, sizePt: 11, align: 'center' }), { widthDxa: firstFiveWidth, gridSpan: 5 })}
    ${wCell(wParagraph(totalAmountText, { font: FONT_MOUL, sizePt: getIdCardMoneyPt(totalAmountText, 11), underline: 'single', align: 'right' }), { widthDxa: colWidths[5] })}
    ${wCell(wParagraph('', { font: FONT_SIEMREAP, sizePt: 11, align: 'center' }), { widthDxa: colWidths[6] })}
  </w:tr>`;

  const titleText = options.customPeriodTitle || `តារាងរាយនាមសមណសិស្ស បង់ថ្លៃទិញ (ID) កាតក្នុងខែ${monthLabel}`;
  const sumText = options.customSummaryText || `សរុបសមណសិស្សទិញ (ID) កាត ចំនួន ${fmt(sortedRecords.length)} អង្គ សរុបទឹកប្រាក់ចំនួន ${formatKhmerCurrency(totalAmount, useKhmer)}។`;

  const bodyXml = [
    buildWordOfficialHeader(metadata, false, hasLogo, contentW, isMobileWysiwyg ? { logoEmu: 476250 } : {}),
    buildWordReportTitle(titleText),
    wTable(colWidths, [headerRowXml, ...dataRowsXml, totalRowXml], { bordered: true }),
    wParagraph(sumText, { font: FONT_SIEMREAP, sizePt: 11, bold: false, align: 'left', indentLeft: 0, spaceBefore: 100, spaceAfter: 80, keepNext: true }),
    buildWordOfficialSignatures(metadata, reportDates, false, contentW)
  ].join('');

  downloadDocxDocument(
    bodyXml,
    `តារាងបង់ថ្លៃទិញកាត_ID_${String(monthLabel).replace(/\s+/g, '_')}.docx`,
    logoBytes,
    isMobileWysiwyg ? { embeddedFonts, pageMargins } : { tacteingOdttf }
  );
}

/**
 * 3. Export Financial Records (Income + Expense) to Official Word (.docx) matching OfficialFinanceDocument.jsx & the 5 DOCX files
 */
export async function exportFinanceToWord(financeData = { income: [], expense: [] }, monthLabel = 'កក្កដា ២០២៦', metadata = {}, options = {}) {
  const isMobileWysiwyg = Boolean(options?.mobileWysiwyg);
  const [logoBytes, tacteingOdttf, embeddedFonts] = await Promise.all([
    options.logoBytes || loadOfficialLogoBytes(),
    isMobileWysiwyg ? Promise.resolve(null) : loadTacteingOdttfBytes(),
    isMobileWysiwyg ? loadMobileEmbeddedFonts(['tacteing', 'moul', 'siemreap']) : Promise.resolve(null)
  ]);
  const hasLogo = Boolean(logoBytes && logoBytes.length > 0);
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

  const pageMargins = isMobileWysiwyg
    ? { top: 794, right: 680, bottom: 794, left: 680 }
    : OFFICIAL_PAGE_MARGINS;
  const contentW = isMobileWysiwyg ? 11906 - pageMargins.left - pageMargins.right : OFFICIAL_CONTENT_DXA;

  // Column proportions matching OfficialFinanceDocument.jsx (5% | 40% | 12.5% | 12.5% | 18% | 12%) so long money & កុំព្យូទ័រ១គ្រឿង stay on 1 line
  const colWidths = fitColumns([520, 4160, 1300, 1300, 1872, 1248], contentW);
  const firstFourWidth = colWidths.slice(0, 4).reduce((s, w) => s + w, 0);
  const tableHeaders = ['ល.រ', 'បរិយាយ', 'ចំនួន', 'តម្លៃរាយ', 'តម្លៃសរុប', 'ផ្សេងៗ'];
  const getWordMoneyPt = (txt, base = 11) => {
    const len = String(txt || '').trim().length;
    if (len <= 12) return base;
    if (len <= 15) return Math.max(8.5, base - 1);
    return Math.max(8, base - 2);
  };

  const buildHeaderRow = (repeatHeader = false) => `<w:tr>${repeatHeader ? '<w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>' : ''}
    ${tableHeaders.map((h, i) => wCell(
    wParagraph(h, { font: FONT_MOUL, sizePt: 11, align: 'center' }),
    { widthDxa: colWidths[i] }
  )).join('')}
  </w:tr>`;

  const buildItemRows = (list) => list.map((item, idx) => {
    const unitPriceText = item.unitPrice ? formatMoney(item.unitPrice, item.currency, useKhmer) : '';
    const displayTotal = item.totalLabel && (!item.total || Number(item.total) === 0)
      ? (useKhmer ? toKhmerDigits(item.totalLabel) : item.totalLabel)
      : formatMoney(item.total, item.currency, useKhmer);
    const descLen = String(item.desc || '').length;
    const descPt = isMobileWysiwyg
      ? (descLen > 46 ? 9.5 : descLen > 38 ? 10.2 : 11)
      : (descLen > 42 ? 10 : 11);
    const qtyPt = isMobileWysiwyg && String(item.qty || '').length > 10 ? 9.8 : 11;
    const vals = [
      { text: fmt(idx + 1), align: 'center', sizePt: 11 },
      { text: item.desc || '', align: 'left', sizePt: descPt },
      { text: item.qty || '', align: 'center', sizePt: qtyPt },
      { text: unitPriceText, align: 'right', sizePt: getWordMoneyPt(unitPriceText, 11) },
      { text: displayTotal, align: 'right', sizePt: getWordMoneyPt(displayTotal, 11) },
      { text: item.note || '', align: 'center', sizePt: 11 }
    ];
    return `<w:tr>${vals.map((v, i) => wCell(
      wParagraph(v.text, { font: FONT_SIEMREAP, sizePt: v.sizePt || 11, align: v.align }),
      { widthDxa: colWidths[i] }
    )).join('')}</w:tr>`;
  });

  const sectionBannerPt = isMobileWysiwyg ? 10 : 12;
  const subtotalLabelPt = isMobileWysiwyg ? 9.5 : 11;
  const subtotalValueBasePt = isMobileWysiwyg ? 11.5 : 11;

  let incomeRowsXml = [];
  let expenseRowsXml = [];

  if (showIncomeTable) {
    const incTitleRowXml = `<w:tr>${isMobileWysiwyg ? '<w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>' : ''}
      ${wCell(wParagraph('ចំណូល', { font: FONT_MOUL, sizePt: sectionBannerPt, align: 'center' }), { widthDxa: contentW, gridSpan: 6 })}
    </w:tr>`;
    const inKindNote = incomeList.some(it => it?.totalLabel)
      ? incomeList.map(it => it.totalLabel).filter(Boolean).join(', ')
      : '';
    const subIncText = formatCurrencyTotals(incomeTotals, useKhmer);
    const subIncRowXml = `<w:tr>
      ${wCell(wParagraph('សរុបចំណូល', { font: FONT_MOUL, sizePt: subtotalLabelPt, align: 'center' }), { widthDxa: firstFourWidth, gridSpan: 4 })}
      ${wCell(wParagraph(subIncText, { font: FONT_MOUL, sizePt: getWordMoneyPt(subIncText, subtotalValueBasePt), underline: 'single', align: 'right' }), { widthDxa: colWidths[4] })}
      ${wCell(wParagraph(inKindNote, { font: FONT_SIEMREAP, sizePt: 10, align: 'center' }), { widthDxa: colWidths[5] })}
    </w:tr>`;

    incomeRowsXml = [incTitleRowXml, buildHeaderRow(isMobileWysiwyg), ...buildItemRows(incomeList), subIncRowXml];
  }

  if (showExpenseTable) {
    const expTitleRowXml = `<w:tr>${isMobileWysiwyg ? '<w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>' : ''}
      ${wCell(wParagraph('ចំណាយ', { font: FONT_MOUL, sizePt: sectionBannerPt, align: 'center' }), { widthDxa: contentW, gridSpan: 6 })}
    </w:tr>`;
    const subExpText = formatExpenseTotals(expenseTotals, isDeficit, useKhmer);
    const subExpRowXml = `<w:tr>
      ${wCell(wParagraph('សរុបចំណាយ', { font: FONT_MOUL, sizePt: subtotalLabelPt, align: 'center', color: isDeficit ? 'B91C1C' : '000000' }), { widthDxa: firstFourWidth, gridSpan: 4 })}
      ${wCell(wParagraph(subExpText, { font: FONT_MOUL, sizePt: getWordMoneyPt(subExpText, subtotalValueBasePt), underline: 'single', align: 'right', color: isDeficit ? 'B91C1C' : '000000' }), { widthDxa: colWidths[4] })}
      ${wCell(wParagraph('', { font: FONT_SIEMREAP, sizePt: 10, align: 'center' }), { widthDxa: colWidths[5] })}
    </w:tr>`;

    expenseRowsXml = [expTitleRowXml, buildHeaderRow(isMobileWysiwyg), ...buildItemRows(expenseList), subExpRowXml];
  }

  const tablesXml = isMobileWysiwyg
    ? [
        ...(incomeRowsXml.length > 0 ? [wTable(colWidths, incomeRowsXml, { bordered: true })] : []),
        ...(incomeRowsXml.length > 0 && expenseRowsXml.length > 0 ? [wParagraph('', { sizePt: 2, spaceBefore: 0, spaceAfter: 40 })] : []),
        ...(expenseRowsXml.length > 0 ? [wTable(colWidths, expenseRowsXml, { bordered: true })] : [])
      ]
    : (() => {
        const unifiedRowsXml = [...incomeRowsXml, ...expenseRowsXml];
        return unifiedRowsXml.length > 0 ? [wTable(colWidths, unifiedRowsXml, { bordered: true })] : [];
      })();

  const title3Text = options.customPeriodTitle || `តារាងចំណូលចំណាយប្រចាំខែ${monthLabel}`;

  const bodyXml = [
    buildWordOfficialHeader(
      metadata,
      false,
      hasLogo,
      contentW,
      isMobileWysiwyg ? { logoEmu: 476250, preserveSchoolPrefix: true } : {}
    ),
    buildWordReportTitle(title3Text),
    ...tablesXml,
    wParagraph('', { sizePt: 6, spaceAfter: 60 }),
    buildWordOfficialSignatures(metadata, reportDates, true, contentW)
  ].join('');

  downloadDocxDocument(
    bodyXml,
    `របាយការណ៍ចំណូលចំណាយ_${String(monthLabel).replace(/\s+/g, '_')}.docx`,
    logoBytes,
    isMobileWysiwyg ? { embeddedFonts, pageMargins } : { tacteingOdttf }
  );
}

/**
 * 4. Export Official Summary Financial Report (របាយការណ៍ចំណូលចំណាយសង្ខេប) to Word (.docx)
 * matching the official 1-page 5-column summary DOCX templates (July & September 2026)
 */
export async function exportFinanceSummaryReportToWord(
  financeData = { income: [], expense: [] },
  monthLabel = 'កក្កដា ២០២៦',
  metadata = {},
  options = {}
) {
  const isMobileWysiwyg = Boolean(options?.mobileWysiwyg);
  const [logoBytes, tacteingOdttf, embeddedFonts] = await Promise.all([
    options.logoBytes || loadOfficialLogoBytes(),
    isMobileWysiwyg ? Promise.resolve(null) : loadTacteingOdttfBytes(),
    isMobileWysiwyg ? loadMobileEmbeddedFonts(['tacteing', 'moul', 'siemreap']) : Promise.resolve(null)
  ]);
  const hasLogo = Boolean(logoBytes && logoBytes.length > 0);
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

  // 5 columns matching official A4 Landscape template (818 + 6690 + 2268 + 2779 + 2571 = 15,126 dxa)
  const LANDSCAPE_CONTENT_DXA = 15126;
  const colWidths = [818, 6690, 2268, 2779, 2571];
  const mergedLabelWidth = colWidths[0] + colWidths[1] + colWidths[2]; // 9,776 dxa
  const headers = ['ល.រ', 'បរិយាយ', 'ចំនួន', 'ចំនួនថវិកា', 'ផ្សេងៗ'];
  const { isDeficit } = summaryModel;
  const deficitColor = isDeficit ? 'B91C1C' : '000000';

  const headerRowXml = `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>
    ${headers.map((h, i) => wCell(
    wParagraph(h, { font: FONT_MOUL, sizePt: 11, align: 'center', spaceBefore: 30, spaceAfter: 30 }),
    { widthDxa: colWidths[i] }
  )).join('')}
  </w:tr>`;

  const getSummaryMoneyPt = (txt, base = 11.5) => {
    const len = String(txt || '').trim().length;
    if (len <= 14) return base;
    if (len <= 18) return Math.max(9.5, base - 1);
    return Math.max(9, base - 2);
  };

  const buildDataRowXml = (row) => {
    const cells = [
      { text: row.no, align: 'center', sizePt: 11.5 },
      { text: row.desc, align: 'left', sizePt: 11.5 },
      { text: row.qty, align: 'center', sizePt: 11.5 },
      { text: row.amountText, align: 'right', sizePt: getSummaryMoneyPt(row.amountText, 11.5) },
      { text: row.note || '', align: 'center', sizePt: 11.5 }
    ];
    return `<w:tr>${cells.map((c, i) => wCell(
      wParagraph(c.text, { font: FONT_SIEMREAP, sizePt: c.sizePt || 11.5, align: c.align, spaceBefore: 30, spaceAfter: 30 }),
      { widthDxa: colWidths[i] }
    )).join('')}</w:tr>`;
  };

  const subtotalValBasePt = isMobileWysiwyg ? 12 : 11.5;

  const subtotalIncRowXml = `<w:tr>
    ${wCell(
    wParagraph(summaryModel.totalIncomeLabel, { font: FONT_MOUL, sizePt: 11.5, align: 'center', spaceBefore: 30, spaceAfter: 30 }),
    { widthDxa: mergedLabelWidth, gridSpan: 3 }
  )}
    ${wCell(
    wParagraph(summaryModel.totalIncomeText, { font: FONT_MOUL, sizePt: getSummaryMoneyPt(summaryModel.totalIncomeText, subtotalValBasePt), underline: 'single', align: 'right', spaceBefore: 30, spaceAfter: 30 }),
    { widthDxa: colWidths[3] }
  )}
    ${wCell(
    wParagraph(summaryModel.inKindNotes || '', { font: FONT_SIEMREAP, sizePt: 11, align: 'center', spaceAfter: 0 }),
    { widthDxa: colWidths[4] }
  )}
  </w:tr>`;

  const subtotalExpRowXml = `<w:tr>
    ${wCell(
    wParagraph(summaryModel.totalExpenseLabel, { font: FONT_MOUL, sizePt: 11.5, align: 'center', color: deficitColor, spaceBefore: 30, spaceAfter: 30 }),
    { widthDxa: mergedLabelWidth, gridSpan: 3 }
  )}
    ${wCell(
    wParagraph(summaryModel.totalExpenseText, { font: FONT_MOUL, sizePt: getSummaryMoneyPt(summaryModel.totalExpenseText, subtotalValBasePt), underline: 'single', align: 'right', color: deficitColor, spaceBefore: 30, spaceAfter: 30 }),
    { widthDxa: colWidths[3] }
  )}
    ${wCell(
    wParagraph('', { font: FONT_SIEMREAP, sizePt: 11, align: 'center', spaceAfter: 0 }),
    { widthDxa: colWidths[4] }
  )}
  </w:tr>`;

  const balanceRowXml = `<w:tr>
    ${wCell(
    wParagraph(summaryModel.balanceLabel, { font: FONT_MOUL, sizePt: 11.5, align: 'center', color: deficitColor, spaceBefore: 40, spaceAfter: 40 }),
    { widthDxa: mergedLabelWidth, gridSpan: 3 }
  )}
    ${wCell(
    wParagraph(summaryModel.balanceText, { font: FONT_MOUL, sizePt: getSummaryMoneyPt(summaryModel.balanceText, 12), underline: 'double', align: 'right', color: deficitColor, spaceBefore: 40, spaceAfter: 40 }),
    { widthDxa: colWidths[3] }
  )}
    ${wCell(
    wParagraph(summaryModel.inKindNotes || '', { font: FONT_SIEMREAP, sizePt: 11, align: 'center', spaceAfter: 0 }),
    { widthDxa: colWidths[4] }
  )}
  </w:tr>`;

  const allTableRowsXml = [
    headerRowXml,
    ...summaryModel.incomeRows.map(buildDataRowXml),
    subtotalIncRowXml,
    ...summaryModel.expenseRows.map(buildDataRowXml),
    subtotalExpRowXml,
    balanceRowXml
  ];

  const bodyXml = [
    buildWordOfficialHeader(metadata, false, hasLogo, LANDSCAPE_CONTENT_DXA, {
      logoEmu: isMobileWysiwyg ? 647700 : 560000,
      lineSpaceAfter: 60,
      preserveSchoolPrefix: isMobileWysiwyg
    }),
    buildWordReportTitle(summaryModel.reportTitle, { line1Pt: 14, line2Pt: 14, line3Pt: 12 }),
    wTable(colWidths, allTableRowsXml, { bordered: true }),
    wParagraph('', { sizePt: 10, spaceAfter: 120 }),
    buildWordOfficialSignatures(metadata, reportDates, true, LANDSCAPE_CONTENT_DXA, {
      approvalSizePt: 12,
      dateSizePt: 12,
      dateSpaceAfter: 80,
      titleSpaceBefore: 80
    })
  ].join('');

  downloadDocxDocument(
    bodyXml,
    `របាយការណ៍ចំណូលចំណាយសង្ខេប_${String(monthLabel).replace(/\s+/g, '_')}.docx`,
    logoBytes,
    {
      ...(isMobileWysiwyg ? { embeddedFonts } : { tacteingOdttf }),
      pageSize: { w: 16838, h: 11906, orient: 'landscape' },
      pageMargins: { top: 850, right: 856, bottom: 850, left: 856 }
    }
  );
}

/**
 * Dual-file Word exporter for PC Finance:
 * File 1: Full Detailed Finance Report (.docx)
 * File 2: Summary Finance Report (.docx)
 */
export async function exportFinanceDualWord(
  financeData = { income: [], expense: [] },
  monthLabel = 'កក្កដា ២០២៦',
  metadata = {},
  options = {}
) {
  const logoBytes = options.logoBytes || (await loadOfficialLogoBytes());
  const sharedOptions = { ...options, logoBytes };
  await exportFinanceToWord(financeData, monthLabel, metadata, sharedOptions);
  await new Promise(resolve => setTimeout(resolve, 400));
  const summarySourceData = options.summaryFinanceData || financeData;
  await exportFinanceSummaryReportToWord(summarySourceData, monthLabel, metadata, sharedOptions);
}

/**
 * Create a multi-run Word paragraph (<w:p>) for mixed Moul + Siemreap lines (e.g. "កម្មវត្ថុ៖ ..." or Management Roles)
 * Runs may be { text, font, sizePt, bold, underline, color } or { tab: true } for a tab character.
 */
function wMultiRunParagraph(runs = [], {
  align = 'both',
  spaceBefore = 0,
  spaceAfter = 0,
  lineSpacing = 240,
  indentLeft = 0,
  firstLine = 0,
  hanging = 0,
  tabStops = [],
  keepNext = false
} = {}) {
  const indAttrs = [
    indentLeft > 0 ? `w:left="${indentLeft}"` : '',
    hanging > 0 ? `w:hanging="${hanging}"` : (firstLine > 0 ? `w:firstLine="${firstLine}"` : '')
  ].filter(Boolean).join(' ');
  const indXml = indAttrs ? `<w:ind ${indAttrs}/>` : '';
  const keepXml = keepNext ? '<w:keepNext/><w:keepLines/>' : '';
  const tabsXml = tabStops.length > 0
    ? `<w:tabs>${tabStops
        .map(t =>
          typeof t === 'object' && t !== null
            ? `<w:tab w:val="${t.val || 'left'}" w:pos="${t.pos}"/>`
            : `<w:tab w:val="left" w:pos="${t}"/>`
        )
        .join('')}</w:tabs>`
    : '';
  const runsXml = runs.map(r => {
    if (r.tab) return '<w:r><w:tab/></w:r>';
    const font = r.font || FONT_SIEMREAP;
    const halfPts = Math.round((r.sizePt || 12) * 2);
    const bXml = r.bold && font !== FONT_MOUL ? '<w:b/><w:bCs/>' : '';
    const iXml = r.italic ? '<w:i/><w:iCs/>' : '';
    const colorXml = r.color && r.color !== '000000' ? `<w:color w:val="${r.color}"/>` : '';
    const uXml = r.underline ? '<w:u w:val="single"/>' : '';
    return `<w:r>
      <w:rPr>
        <w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}" w:eastAsia="${font}"/>
        ${bXml}
        ${iXml}
        ${colorXml}
        <w:sz w:val="${halfPts}"/>
        <w:szCs w:val="${halfPts}"/>
        ${uXml}
        <w:cs/>
        <w:lang w:val="km-KH" w:eastAsia="en-US" w:bidi="km-KH"/>
      </w:rPr>
      <w:t xml:space="preserve">${escapeXml(r.text || '')}</w:t>
    </w:r>`;
  }).join('');

  return `<w:p>
    <w:pPr>
      ${keepXml}
      ${tabsXml}
      <w:spacing w:before="${spaceBefore}" w:after="${spaceAfter}" w:line="${lineSpacing}" w:lineRule="auto"/>
      ${indXml}
      <w:jc w:val="${align}"/>
    </w:pPr>
    ${runsXml}
  </w:p>`;
}

function preserveWordLineSpaces(str = '') {
  return String(str ?? '')
    .replace(/\u200B/g, '')
    .replace(/\t/g, '    ')
    .replace(/ +$/, '');
}

function resolveWordLineIndent(line = '', fallbackFirstLine = 0, explicitSpacesMode = false) {
  const preserved = preserveWordLineSpaces(line);
  const leadMatch = preserved.match(/^ +/);
  if (leadMatch) {
    return {
      text: preserved.slice(leadMatch[0].length),
      firstLine: Math.min(4200, Math.round(leadMatch[0].length * 80))
    };
  }
  return {
    text: preserved,
    firstLine: explicitSpacesMode ? 0 : fallbackFirstLine
  };
}

/**
 * Split body text into Word runs:
 * - Explicit user inline markers (**bold** and ==moul==)
 * - Optional automatic monastic titles in Muol Light and period phrases in bold
 */
function buildHighlightedRuns(
  text = '',
  boldPhrases = [],
  sizePt = 12,
  baseFont = FONT_SIEMREAP,
  highlightMonasticTitles = true
) {
  const rawStr = String(text || '');
  const tokens = [
    ...(highlightMonasticTitles ? ['ព្រះធម្មសាលវង្ស ព្រះអនុគណ', 'ព្រះធម្មសាលវង្ស', 'ព្រះអនុគណ'] : []),
    ...(boldPhrases || []).filter(Boolean)
  ];

  const expandAutoTokens = (plainStr) => {
    let parts = [{ text: plainStr, type: 'normal' }];
    tokens.forEach(token => {
      const isMuol = token.includes('ព្រះអនុគណ') || token.includes('ព្រះធម្មសាលវង្ស');
      const next = [];
      parts.forEach(part => {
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

  return finalParts.map(p => ({
    text: p.text,
    font: p.type === 'moul' ? FONT_MOUL : baseFont,
    bold: p.type === 'bold',
    sizePt
  }));
}

/**
 * Split a monk's title + name: title prefix in Siemreap, personal name in Muol Light (as in the original .docx)
 */
function splitMonkTitleAndName(fullName = '') {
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
 * Fetch a binary asset from /public (e.g. the official background watermark)
 */
async function loadPublicAssetBytes(url) {
  try {
    if (typeof fetch !== 'function') return null;
    const res = await fetch(url, { cache: 'force-cache' });
    if (!res.ok) return null;
    return new Uint8Array(await res.arrayBuffer());
  } catch {
    return null;
  }
}

// Full-page floral watermark exactly as positioned in the original .docx header (VML, behind text)
const ADMIN_WATERMARK_HEADER_XML = `<w:p>
  <w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr>
  <w:r>
    <w:rPr><w:noProof/></w:rPr>
    <w:pict>
      <v:shapetype id="_x0000_t75" coordsize="21600,21600" o:spt="75" o:preferrelative="t" path="m@4@5l@4@11@9@11@9@5xe" filled="f" stroked="f">
        <v:stroke joinstyle="miter"/>
        <v:formulas>
          <v:f eqn="if lineDrawn pixelLineWidth 0"/>
          <v:f eqn="sum @0 1 0"/>
          <v:f eqn="sum 0 0 @1"/>
          <v:f eqn="prod @2 1 2"/>
          <v:f eqn="prod @3 21600 pixelWidth"/>
          <v:f eqn="prod @3 21600 pixelHeight"/>
          <v:f eqn="sum @0 0 1"/>
          <v:f eqn="prod @6 1 2"/>
          <v:f eqn="prod @7 21600 pixelWidth"/>
          <v:f eqn="sum @8 21600 0"/>
          <v:f eqn="prod @7 21600 pixelHeight"/>
          <v:f eqn="sum @10 21600 0"/>
        </v:formulas>
        <v:path o:extrusionok="f" gradientshapeok="t" o:connecttype="rect"/>
        <o:lock v:ext="edit" aspectratio="t"/>
      </v:shapetype>
      <v:shape id="WordPictureWatermark1" o:spid="_x0000_s2049" type="#_x0000_t75" style="position:absolute;margin-left:0;margin-top:0;width:765pt;height:990pt;z-index:-251654144;mso-position-horizontal:center;mso-position-horizontal-relative:margin;mso-position-vertical:center;mso-position-vertical-relative:margin" o:allowincell="f">
        <v:imagedata r:id="rIdBg" o:title="Background"/>
        <w10:wrap anchorx="margin" anchory="margin"/>
      </v:shape>
    </w:pict>
  </w:r>
</w:p>`;

// Centered page number (PAGE field) in the footer using Khmer OS Muol Light 10pt (matches App A4 page badge)
const ADMIN_PAGE_NUMBER_FOOTER_XML = (() => {
  const rPr = `<w:rPr><w:rFonts w:ascii="${FONT_MOUL}" w:hAnsi="${FONT_MOUL}" w:cs="${FONT_MOUL}" w:eastAsia="${FONT_MOUL}"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:cs/><w:lang w:val="km-KH" w:eastAsia="en-US" w:bidi="km-KH"/></w:rPr>`;
  return `<w:p>
  <w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="center"/></w:pPr>
  <w:r>${rPr}<w:fldChar w:fldCharType="begin"/></w:r>
  <w:r>${rPr}<w:instrText xml:space="preserve"> PAGE \\* MERGEFORMAT </w:instrText></w:r>
  <w:r>${rPr}<w:fldChar w:fldCharType="separate"/></w:r>
  <w:r>${rPr}<w:t>1</w:t></w:r>
  <w:r>${rPr}<w:fldChar w:fldCharType="end"/></w:r>
</w:p>`;
})();

/**
 * Export Administrative Narrative Report (Monthly / Semester 1 / Semester 2 / Annual) to Official .docx
 * Layout mirrors របាយការណ៍_ប្រចាំខែ..._ឆ្នាំ២០២៦.docx: single spacing, 12pt body, official margins,
 * floral watermark in the header and a centered page number in the footer.
 */
/**
 * Shared 8-column School History Training Table XML builder with auto-repeating header (<w:tblHeader/>)
 */
function buildSchoolHistoryTableXml(historyModel, contentWidth, isMobileWysiwyg = false) {
  const cols = fitColumns([620, 1850, 1520, 1460, 1460, 1460, 1720, 825], contentWidth);
  const headers = ['ល.រ', 'ឆ្នាំសិក្សា', 'ថ្នាក់មត្តេយ្យ', 'ថ្នាក់ទី១', 'ថ្នាក់ទី២', 'ថ្នាក់ទី៣', 'សរុប', 'ផ្សេងៗ'];
  const thPt = isMobileWysiwyg ? 9.6 : 10.5;
  const tdPt = isMobileWysiwyg ? 10.5 : 11;
  const totalLabelPt = isMobileWysiwyg ? 9.2 : 10;
  const totalValPt = isMobileWysiwyg ? 10 : 10.5;

  const hdrRow = `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${headers
    .map((h, i) =>
      wCell(wParagraph(h, { font: FONT_MOUL, sizePt: thPt, align: 'center', spaceBefore: 36, spaceAfter: 36 }), {
        widthDxa: cols[i]
      })
    )
    .join('')}</w:tr>`;

  const dataRows = (historyModel?.rows || []).map(r => {
    const vals = [r.no, r.academicYearDisplay, r.kgText, r.g1Text, r.g2Text, r.g3Text, r.totalText, r.note || ''];
    return `<w:tr><w:trPr><w:cantSplit/></w:trPr>${vals
      .map((val, i) =>
        wCell(wParagraph(val, { font: FONT_SIEMREAP, sizePt: tdPt, align: 'center', spaceBefore: 24, spaceAfter: 24 }), {
          widthDxa: cols[i]
        })
      )
      .join('')}</w:tr>`;
  });

  const totals = historyModel?.totals;
  const totalRow = totals
    ? `<w:tr><w:trPr><w:cantSplit/></w:trPr>
      ${wCell(wParagraph('', { font: FONT_SIEMREAP, sizePt: totalValPt, align: 'center' }), { widthDxa: cols[0] })}
      ${wCell(wParagraph(totals.label, { font: FONT_MOUL, sizePt: totalLabelPt, align: 'center', spaceBefore: 32, spaceAfter: 32 }), { widthDxa: cols[1] })}
      ${wCell(wParagraph(totals.kgText, { font: FONT_SIEMREAP, sizePt: totalValPt, bold: true, align: 'center', spaceBefore: 32, spaceAfter: 32 }), { widthDxa: cols[2] })}
      ${wCell(wParagraph(totals.g1Text, { font: FONT_SIEMREAP, sizePt: totalValPt, bold: true, align: 'center', spaceBefore: 32, spaceAfter: 32 }), { widthDxa: cols[3] })}
      ${wCell(wParagraph(totals.g2Text, { font: FONT_SIEMREAP, sizePt: totalValPt, bold: true, align: 'center', spaceBefore: 32, spaceAfter: 32 }), { widthDxa: cols[4] })}
      ${wCell(wParagraph(totals.g3Text, { font: FONT_SIEMREAP, sizePt: totalValPt, bold: true, align: 'center', spaceBefore: 32, spaceAfter: 32 }), { widthDxa: cols[5] })}
      ${wCell(wParagraph(totals.grandTotalText, { font: FONT_SIEMREAP, sizePt: totalValPt, bold: true, align: 'center', spaceBefore: 32, spaceAfter: 32 }), { widthDxa: cols[6] })}
      ${wCell(wParagraph('', { font: FONT_SIEMREAP, sizePt: totalValPt, align: 'center' }), { widthDxa: cols[7] })}
    </w:tr>`
    : '';

  return wTable(cols, [hdrRow, ...dataRows, ...(totalRow ? [totalRow] : [])], { bordered: true });
}

export async function exportAdminReportToWord(displayModel, _metadata = {}, options = {}) {
  const isMobileWysiwyg = Boolean(options?.mobileWysiwyg);
  const includeHist = Boolean(displayModel.includeHistory && displayModel.schoolHistory);
  const [logoBytes, bgBytes, tacteingOdttf, embeddedFonts] = await Promise.all([
    includeHist ? Promise.resolve(null) : loadOfficialLogoBytes(),
    loadPublicAssetBytes('/report-bg-pattern.jpg'),
    isMobileWysiwyg ? Promise.resolve(null) : loadTacteingOdttfBytes(),
    isMobileWysiwyg ? loadMobileEmbeddedFonts(['tacteing', 'moul', 'siemreap']) : Promise.resolve(null)
  ]);
  const hasLogo = Boolean(!includeHist && logoBytes && logoBytes.length > 0);
  const NAVY = '002060';
  const SZ = isMobileWysiwyg ? 11.5 : 12;
  const LINE_SP = isMobileWysiwyg ? 320 : 240;
  const BODY_INDENT = 567; // list items
  const SUB_INDENT = 284; // ក / ខ / ១ / ២ sub-headings
  const FIRST_LINE = 1134; // paragraph first-line indent

  const pageMargins = isMobileWysiwyg
    ? { top: 540, right: 690, bottom: 720, left: 810, header: 420, footer: 284 }
    : { top: 709, right: 425, bottom: 1134, left: 567, header: 720, footer: 284 };
  const contentWidth = 11907 - pageMargins.left - pageMargins.right;

  const wUniformHeaderPara = (text, { font = FONT_MOUL, sizePt = 12, align = 'center' } = {}) => {
    const halfPts = Math.round(sizePt * 2);
    return `<w:p>
      <w:pPr>
        <w:keepLines/>
        <w:spacing w:before="0" w:after="0" w:line="375" w:lineRule="atLeast"/>
        <w:jc w:val="${align}"/>
      </w:pPr>
      <w:r>
        <w:rPr>
          <w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}" w:eastAsia="${font}"/>
          <w:color w:val="${NAVY}"/>
          <w:sz w:val="${halfPts}"/>
          <w:szCs w:val="${halfPts}"/>
          <w:cs/>
          <w:lang w:val="km-KH" w:eastAsia="en-US" w:bidi="km-KH"/>
        </w:rPr>
        <w:t xml:space="preserve">${escapeXml(text)}</w:t>
      </w:r>
    </w:p>`;
  };

  const topKingdomParas = includeHist
    ? [
        wUniformHeaderPara('ព្រះរាជាណាចក្រកម្ពុជា', { font: FONT_MOUL, sizePt: isMobileWysiwyg ? 13 : 13.5, align: 'center' }),
        wUniformHeaderPara('ជាតិ   សាសនា   ព្រះមហាក្សត្រ', { font: FONT_MOUL, sizePt: 11.5, align: 'center' })
      ].join('')
    : [
        wParagraph('ព្រះរាជាណាចក្រកម្ពុជា', { font: FONT_MOUL, sizePt: isMobileWysiwyg ? 13 : 14, color: NAVY, align: 'center' }),
        wParagraph('ជាតិ   សាសនា   ព្រះមហាក្សត្រ', { font: FONT_MOUL, sizePt: isMobileWysiwyg ? 11.5 : 12, color: NAVY, align: 'center' })
      ].join('');

  // Left school block on ONE line each (never wraps): wide zero-margin cell
  let leftSchoolTableXml = '';
  if (includeHist) {
    // Sem 1 + History (ឆមាសទី១ + ប្រវត្តិ): No Logo; Uniform 375 dxa (25px) line rhythm across all 5 header lines, left school block shifted left (-220 dxa), Tacteing "3" centered on line 3
    const leftShiftDxa = -220;
    const leftColWidth = 5600;
    const leftCenterPos = leftShiftDxa + Math.round(leftColWidth / 2); // 2,580 dxa
    const pageCenterPos = Math.round(contentWidth / 2); // 5,458 dxa
    const alignedRow1Xml = `<w:p>
      <w:pPr>
        <w:keepLines/>
        <w:tabs>
          <w:tab w:val="center" w:pos="${leftCenterPos}"/>
          <w:tab w:val="center" w:pos="${pageCenterPos}"/>
        </w:tabs>
        <w:spacing w:before="0" w:after="0" w:line="375" w:lineRule="atLeast"/>
        <w:jc w:val="left"/>
      </w:pPr>
      <w:r><w:tab/></w:r>
      <w:r>
        <w:rPr>
          <w:rFonts w:ascii="${FONT_MOUL}" w:hAnsi="${FONT_MOUL}" w:cs="${FONT_MOUL}" w:eastAsia="${FONT_MOUL}"/>
          <w:color w:val="${NAVY}"/>
          <w:sz w:val="23"/>
          <w:szCs w:val="23"/>
          <w:cs/>
          <w:lang w:val="km-KH" w:eastAsia="en-US" w:bidi="km-KH"/>
        </w:rPr>
        <w:t xml:space="preserve">សាលាអនុគណក្រុងកំពង់ចាម</w:t>
      </w:r>
      <w:r><w:tab/></w:r>
      <w:r>
        <w:rPr>
          <w:rFonts w:ascii="${FONT_TACTEING}" w:hAnsi="${FONT_TACTEING}" w:cs="${FONT_TACTEING}"/>
          <w:color w:val="${NAVY}"/>
          <w:sz w:val="52"/>
          <w:szCs w:val="52"/>
        </w:rPr>
        <w:t>3</w:t>
      </w:r>
    </w:p>`;
    const restLeftParas = [
      wUniformHeaderPara('ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង', { font: FONT_MOUL, sizePt: 11, align: 'center' }),
      wUniformHeaderPara('ក្រុងកំពង់ចាម', { font: FONT_MOUL, sizePt: 11, align: 'center' }),
      wUniformHeaderPara(`លេខ ${displayModel.docNumber || '......................'}ព.ប.ហ.ណ`, { font: FONT_SIEMREAP, sizePt: 11.5, align: 'center' })
    ].join('');
    const borderNone = 'w:val="none" w:sz="0" w:space="0" w:color="auto"';
    const rightColWidth = contentWidth - leftColWidth - leftShiftDxa;
    leftSchoolTableXml =
      alignedRow1Xml +
      `<w:tbl>
        <w:tblPr>
          <w:tblW w:w="${leftColWidth + rightColWidth}" w:type="dxa"/>
          <w:jc w:val="left"/>
          <w:tblInd w:w="${leftShiftDxa}" w:type="dxa"/>
          <w:tblBorders>
            <w:top ${borderNone}/><w:left ${borderNone}/><w:bottom ${borderNone}/><w:right ${borderNone}/>
            <w:insideH ${borderNone}/><w:insideV ${borderNone}/>
          </w:tblBorders>
          <w:tblLayout w:type="fixed"/>
        </w:tblPr>
        <w:tblGrid><w:gridCol w:w="${leftColWidth}"/><w:gridCol w:w="${rightColWidth}"/></w:tblGrid>
        <w:tr>
          ${wCell(restLeftParas, { widthDxa: leftColWidth, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
          ${wCell(wParagraph('', { sizePt: 11 }), { widthDxa: rightColWidth, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
        </w:tr>
      </w:tbl>`;
  } else {
    const leftTextParasXml = [
      wParagraph('សាលាអនុគណក្រុងកំពង់ចាម', { font: FONT_MOUL, sizePt: isMobileWysiwyg ? 11.25 : SZ, color: NAVY, align: 'center' }),
      wParagraph('ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង', { font: FONT_MOUL, sizePt: isMobileWysiwyg ? 11 : SZ, color: NAVY, align: 'center' }),
      wParagraph('ក្រុងកំពង់ចាម', { font: FONT_MOUL, sizePt: isMobileWysiwyg ? 11 : SZ, color: NAVY, align: 'center' }),
      wParagraph(`លេខ ${displayModel.docNumber || '......................'}ព.ប.ហ.ណ`, { font: FONT_SIEMREAP, sizePt: isMobileWysiwyg ? 11.25 : SZ, color: NAVY, align: 'center' })
    ].join('');

    leftSchoolTableXml = buildWordRaisedLogoHeaderTable({
      contentWidth,
      leftTextWidth: isMobileWysiwyg ? 4600 : 4800,
      hasLogo,
      logoEmu: isMobileWysiwyg ? 495300 : 479050,
      dividerColor: NAVY,
      dividerSizePt: 28,
      leftTextParasXml
    });
  }

  // Signature block at bottom right
  const sigLeftWidth = 4300;
  const sigRightXml = [
    wParagraph(displayModel.lunarDateLine || '', { font: FONT_SIEMREAP, sizePt: SZ, align: 'center', lineSpacing: LINE_SP, keepNext: true }),
    wParagraph(displayModel.solarDateLine || '', { font: FONT_SIEMREAP, sizePt: SZ, align: 'center', lineSpacing: LINE_SP, keepNext: true }),
    wParagraph(displayModel.signerTitle || 'ព្រះនាយក', { font: FONT_MOUL, sizePt: SZ, align: 'center', lineSpacing: LINE_SP, spaceBefore: 40, spaceAfter: 0 })
  ].join('');

  const signatureTableXml = wTable(
    [sigLeftWidth, contentWidth - sigLeftWidth],
    [`<w:tr><w:trPr><w:cantSplit/></w:trPr>${wCell(wParagraph('', { sizePt: 11 }), { widthDxa: sigLeftWidth, vAlign: 'top', marginsDxa: ZERO_MARGINS })}${wCell(sigRightXml, { widthDxa: contentWidth - sigLeftWidth, vAlign: 'top', marginsDxa: ZERO_MARGINS })}</w:tr>`],
    { bordered: false }
  );

  const sectionHeading = (text) => {
    if (isMobileWysiwyg) {
      const rm = String(text || '').match(/^([IVX]+\.)\s*(.*)$/);
      if (rm) {
        return wMultiRunParagraph(
          [
            { text: `${rm[1]} `, font: FONT_ROMAN, sizePt: SZ, bold: true },
            { text: rm[2], font: FONT_MOUL, sizePt: SZ }
          ],
          { align: 'left', indentLeft: SUB_INDENT, spaceBefore: 60, lineSpacing: LINE_SP, keepNext: true }
        );
      }
    }
    return wParagraph(text, { font: FONT_MOUL, sizePt: SZ, align: 'left', indentLeft: SUB_INDENT, spaceBefore: 60, lineSpacing: LINE_SP });
  };
  const subHeading = (text, spaceBefore = 0) =>
    wParagraph(text, { font: FONT_SIEMREAP, sizePt: SZ, bold: true, align: 'left', indentLeft: SUB_INDENT * 2, spaceBefore, lineSpacing: LINE_SP });
  const listItem = (text, bullet = '-') => {
    if (isMobileWysiwyg) {
      const hangIndent = 960;
      return wMultiRunParagraph(
        [
          { text: bullet, font: FONT_SIEMREAP, sizePt: SZ },
          { tab: true },
          ...buildHighlightedRuns(preserveWordLineSpaces(text), [], SZ, FONT_SIEMREAP, false)
        ],
        { align: 'both', indentLeft: hangIndent, hanging: 220, tabStops: [hangIndent], lineSpacing: LINE_SP }
      );
    }
    return wMultiRunParagraph(
      [
        { text: `${bullet} `, font: FONT_SIEMREAP, sizePt: SZ },
        ...buildHighlightedRuns(preserveWordLineSpaces(text), [], SZ, FONT_SIEMREAP, false)
      ],
      { align: 'both', indentLeft: BODY_INDENT + SUB_INDENT }
    );
  };
  const bodyPara = (text, boldPhrases = [], explicitSpacesMode = false) =>
    String(text || '')
      .split(/\r?\n/)
      .map(ln => {
        const { text: cleanLn, firstLine } = resolveWordLineIndent(ln, FIRST_LINE, explicitSpacesMode);
        if (!cleanLn.trim()) return wParagraph('', { font: FONT_SIEMREAP, sizePt: SZ, lineSpacing: LINE_SP });
        return wMultiRunParagraph(buildHighlightedRuns(cleanLn, boldPhrases, SZ), {
          align: 'both',
          firstLine,
          lineSpacing: LINE_SP
        });
      })
      .join('');

  const buildIntroParas = (introStr, boldPhrases = []) =>
    String(introStr || '')
      .split(/\r?\n/)
      .map(ln => {
        const { text: cleanLn, firstLine } = resolveWordLineIndent(ln, 0, true);
        if (!cleanLn.trim()) return wParagraph('', { font: FONT_SIEMREAP, sizePt: SZ, indentLeft: 1080, lineSpacing: LINE_SP });
        return wMultiRunParagraph(buildHighlightedRuns(cleanLn, boldPhrases, SZ), {
          align: 'both',
          indentLeft: 1080,
          firstLine,
          lineSpacing: LINE_SP
        });
      })
      .join('');

  const buildSubjectParas = (subjectStr, boldPhrases = []) => {
    const subjLines = String(subjectStr || '').replace(/^\r?\n+|\r?\n+$/g, '').split(/\r?\n/);
    return subjLines
      .map((ln, idx) => {
        const { text: cleanLn, firstLine } = resolveWordLineIndent(ln, 0, true);
        const isLast = idx === subjLines.length - 1;
        if (idx === 0) {
          return wMultiRunParagraph(
            [
              { text: 'កម្មវត្ថុ៖', font: FONT_MOUL, sizePt: SZ },
              { tab: true },
              ...buildHighlightedRuns(preserveWordLineSpaces(ln), boldPhrases, SZ)
            ],
            { align: 'both', indentLeft: 1080, hanging: 1080, tabStops: [1080], spaceAfter: isLast ? 60 : 0, lineSpacing: LINE_SP }
          );
        }
        if (!cleanLn.trim()) {
          return wParagraph('', { font: FONT_SIEMREAP, sizePt: SZ, spaceAfter: isLast ? 60 : 0, lineSpacing: LINE_SP });
        }
        return wMultiRunParagraph(buildHighlightedRuns(cleanLn, boldPhrases, SZ), {
          align: 'both',
          indentLeft: 1080,
          firstLine,
          spaceAfter: isLast ? 60 : 0,
          lineSpacing: LINE_SP
        });
      })
      .join('');
  };

  const roleTabPos = 4680;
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

  const renderAlignedLetterSubHead = (txt) => {
    const m = String(txt || '').match(/^([ក-អ]\.)\s*(.*)$/);
    if (!m) return subHeading(txt);
    const dotPos = SUB_INDENT * 2 + 225;
    const textPos = SUB_INDENT * 2 + 305;
    return wMultiRunParagraph(
      [
        { tab: true },
        { text: m[1], font: FONT_SIEMREAP, sizePt: SZ, bold: true },
        { tab: true },
        { text: m[2], font: FONT_SIEMREAP, sizePt: SZ, bold: true }
      ],
      {
        align: 'left',
        indentLeft: 0,
        lineSpacing: LINE_SP,
        tabStops: [
          { val: 'right', pos: dotPos },
          { val: 'left', pos: textPos }
        ]
      }
    );
  };

  const buildTopSectionXml = (topKey) => {
    if (topKey === 'background') {
      if (!includeHist || !displayModel.schoolHistory) return [];
      return [
        sectionHeading(`${secNums.background || 'I'}. សាវតារ`),
        ...(displayModel.schoolHistory.backgroundParagraphs || []).flatMap(p =>
          String(p || '').split(/\r?\n/).map(ln => {
            const { text: cleanP, firstLine } = resolveWordLineIndent(ln, FIRST_LINE, true);
            if (!cleanP.trim()) return wParagraph('', { font: FONT_SIEMREAP, sizePt: SZ, lineSpacing: LINE_SP });
            return wMultiRunParagraph(buildHighlightedRuns(cleanP, [], SZ, FONT_SIEMREAP, false), {
              align: 'both',
              firstLine,
              spaceAfter: 40,
              lineSpacing: LINE_SP
            });
          })
        )
      ];
    }
    if (topKey === 'management') {
      return [
        sectionHeading(`${secNums.management}. តួនាទី និងភារកិច្ចគណៈគ្រប់គ្រងសាលា`),
        String(displayModel.section1Intro || '')
          .split(/\r?\n/)
          .map(ln => {
            const { text: cleanLn, firstLine } = resolveWordLineIndent(ln, 680, true);
            if (!cleanLn.trim()) return wParagraph('', { font: FONT_SIEMREAP, sizePt: SZ, lineSpacing: LINE_SP });
            return wMultiRunParagraph(buildHighlightedRuns(cleanLn, [], SZ), {
              align: 'both',
              indentLeft: BODY_INDENT + SUB_INDENT,
              firstLine,
              lineSpacing: LINE_SP
            });
          })
          .join(''),
        ...(displayModel.managementRoles || []).map((m) => {
          const { prefix, personal } = splitMonkTitleAndName(m.name);
          return wMultiRunParagraph([
            { text: '- ', font: FONT_SIEMREAP, sizePt: SZ },
            ...(prefix ? [{ text: prefix, font: FONT_SIEMREAP, sizePt: SZ }] : []),
            { text: personal, font: FONT_MOUL, sizePt: SZ },
            { tab: true },
            { text: m.role || '', font: FONT_SIEMREAP, sizePt: SZ }
          ], { align: 'left', indentLeft: BODY_INDENT + SUB_INDENT, tabStops: [roleTabPos], lineSpacing: LINE_SP });
        })
      ];
    }
    if (topKey === 'stats') {
      return [
        sectionHeading(`${secNums.stats}. ស្ថិតិ គណៈគ្រប់គ្រង គ្រូ និងសមណសិស្ស`),
        subHeading('ក-គណៈគ្រប់គ្រង មន្ត្រី គ្រូ'),
        ...(displayModel.staffStats || []).map(line => listItem(line)),
        subHeading('ខ-ចំនួនថ្នាក់ សមណសិស្ស'),
        ...(displayModel.studentStatLines || []).map(line => listItem(line))
      ];
    }
    if (topKey === 'progress') {
      const progressParts = [
        sectionHeading(
          `${secNums.progress}. ${String(displayModel.section3Heading || '').replace(/^[IVX]+\.+\s*/, '')}`
        )
      ];
      (resolvedOrder.progressSub || []).forEach(subKey => {
        if (subKey === 'activities') {
          progressParts.push(renderAlignedLetterSubHead(displayModel.section3SubAHeading));
          (displayModel.activities || []).forEach(line => progressParts.push(listItem(line, '❖')));
        } else if (subKey === 'admin_docs') {
          progressParts.push(
            renderAlignedLetterSubHead(
              displayModel.section3SubBHeading ||
                'ខ. ការងារគ្រប់គ្រង តាក់តែងលិខិតរដ្ឋបាល កំណត់ហេតុ និងរបាយការណ៍'
            )
          );
          (displayModel.adminDocLines || []).forEach(line => progressParts.push(listItem(line)));
        } else if (subKey === 'history_table' && includeHist && displayModel.schoolHistory) {
          const dynamicPrefix = displayModel.section3HistoryPrefix || 'គ.';
          if (displayModel.schoolHistory.tableIntro) {
            const gSubLeft = SUB_INDENT * 2;
            const introLines = String(displayModel.schoolHistory.tableIntro || '').replace(/^\r?\n+|\r?\n+$/g, '').split(/\r?\n/);
            let appliedPrefix = false;
            introLines.forEach((ln, idx) => {
              const preservedLn = preserveWordLineSpaces(ln);
              const isFirst = idx === 0;
              const isLast = idx === introLines.length - 1;
              if (!preservedLn.trim()) {
                progressParts.push(
                  wParagraph('', {
                    font: FONT_SIEMREAP,
                    sizePt: SZ,
                    indentLeft: 0,
                    spaceBefore: isFirst ? 60 : 0,
                    spaceAfter: isLast ? 60 : 0,
                    lineSpacing: LINE_SP
                  })
                );
                return;
              }
              if (!appliedPrefix) {
                appliedPrefix = true;
                const cleanLn = preservedLn.replace(/^ +/, '').replace(/^[ក-អ]\. ?/, '');
                progressParts.push(
                  wMultiRunParagraph(
                    [
                      { text: `${dynamicPrefix} `, font: FONT_SIEMREAP, sizePt: SZ, bold: true },
                      ...(cleanLn ? buildHighlightedRuns(cleanLn, [], SZ, FONT_SIEMREAP, false) : [])
                    ],
                    {
                      align: 'both',
                      indentLeft: 0,
                      firstLine: gSubLeft,
                      spaceBefore: 60,
                      spaceAfter: isLast ? 60 : 0,
                      lineSpacing: LINE_SP
                    }
                  )
                );
                return;
              }
              const { text: bodyText, firstLine } = resolveWordLineIndent(preservedLn, 0, true);
              progressParts.push(
                wMultiRunParagraph(buildHighlightedRuns(bodyText, [], SZ, FONT_SIEMREAP, false), {
                  align: 'both',
                  indentLeft: 0,
                  firstLine,
                  spaceAfter: isLast ? 60 : 0,
                  lineSpacing: LINE_SP
                })
              );
            });
          }
          progressParts.push(buildSchoolHistoryTableXml(displayModel.schoolHistory, contentWidth, isMobileWysiwyg));
          progressParts.push(wParagraph('', { sizePt: 6, spaceAfter: 40 }));
        } else if (subKey === 'appendix') {
          progressParts.push(renderAlignedLetterSubHead(displayModel.section3SubCHeading));
          progressParts.push(renderAlignedLetterSubHead(displayModel.section3SubDHeading));
          (displayModel.appendixItems || []).forEach(line => progressParts.push(listItem(line)));
        }
      });
      return progressParts;
    }
    if (topKey === 'challenges') {
      const chalParts = [sectionHeading(`${secNums.challenges}. បញ្ហាប្រឈម ដំណោះស្រាយ និងសំណូមពរ`)];
      const subDataMap = {
        challenges: { heading: chalHeadings.challenges, items: displayModel.challenges || [] },
        solutions: { heading: chalHeadings.solutions, items: displayModel.solutions || [] },
        requests: { heading: chalHeadings.requests, items: displayModel.requests || [] }
      };
      (resolvedOrder.challengesSub || ['challenges', 'solutions', 'requests']).forEach(subKey => {
        const cfg = subDataMap[subKey];
        if (!cfg) return;
        chalParts.push(subHeading(cfg.heading));
        cfg.items.forEach(line => chalParts.push(listItem(line)));
      });
      return chalParts;
    }
    if (topKey === 'directions') {
      return [
        sectionHeading(`${secNums.directions}. ទិសដៅបន្ត`),
        ...(displayModel.directions || []).map(line => listItem(line))
      ];
    }
    if (topKey === 'conclusion') {
      return [
        sectionHeading(`${secNums.conclusion}. សន្និដ្ឋាន`),
        bodyPara(displayModel.conclusionText, [], true)
      ];
    }
    return [];
  };

  const bodyParts = [
    topKingdomParas,
    leftSchoolTableXml,
    wParagraph('សូមក្រាបថ្វាយបង្គំ', { font: FONT_MOUL, sizePt: isMobileWysiwyg ? 13 : 14, color: NAVY, align: 'center', spaceBefore: 60 }),
    wParagraph(displayModel.recipientTitle, { font: FONT_MOUL, sizePt: SZ, color: NAVY, align: 'center' }),
    wParagraph('ជាទីគោរពសក្ការៈដ៏ខ្ពង់ខ្ពស់!', { font: FONT_SIEMREAP, sizePt: SZ, bold: true, italic: true, align: 'right', spaceAfter: 120 }),

    // Subject (កម្មវត្ថុ) — period phrase bold, monastic titles in Muol Light, respects Enter line breaks
    buildSubjectParas(displayModel.subjectText, [displayModel.periodTitlePhrase]),

    // Intro Paragraph (aligned straight under កម្មវត្ថុ៖ text at 1080 dxa — exact match with A4 Preview/PDF)
    buildIntroParas(displayModel.introParagraph, [displayModel.inPeriodPhrase]),

    // Dynamic Option-B Ordered Sections (I..VII, ក..ង, ១-..៣-)
    ...(resolvedOrder.top || []).flatMap(buildTopSectionXml),

    // Closing statement & Official Signature block anchored cleanly at the end
    bodyPara(displayModel.closingLine1),
    bodyPara(displayModel.closingLine2),
    wParagraph('', { sizePt: 8, spaceAfter: 60 }),
    signatureTableXml
  ];

  downloadDocxDocument(
    bodyParts.join(''),
    `របាយការណ៍_${displayModel.shortFileNameTag}.docx`,
    logoBytes,
    {
      ...(isMobileWysiwyg ? { embeddedFonts, includeRomanFont: true } : { tacteingOdttf }),
      pageSize: { w: 11907, h: 16840 },
      pageMargins,
      headerXml: bgBytes ? ADMIN_WATERMARK_HEADER_XML : '',
      headerMedia: bgBytes ? { path: 'media/bg.jpeg', bytes: bgBytes, ext: 'jpeg', contentType: 'image/jpeg' } : null,
      footerXml: ADMIN_PAGE_NUMBER_FOOTER_XML
    }
  );
}

/**
 * Export Ministry 1-Page Summary Report (របាយការណ៍សង្ខេបប្រចាំឆ្នាំ — Letter Portrait) to Word (.docx)
 */
export async function exportMinistrySummaryToWord(ministryModel, options = {}) {
  if (!ministryModel) return;
  const isMobileWysiwyg = Boolean(options?.mobileWysiwyg);
  const [logoBytes, tacteingOdttf, embeddedFonts] = await Promise.all([
    loadOfficialLogoBytes(),
    isMobileWysiwyg ? Promise.resolve(null) : loadTacteingOdttfBytes(),
    isMobileWysiwyg ? loadMobileEmbeddedFonts(['tacteing', 'moul', 'siemreap']) : Promise.resolve(null)
  ]);
  const hasLogo = Boolean(logoBytes && logoBytes.length > 0);

  // A4 Portrait (11906 x 16838 dxa) matching OfficialMinistrySummaryDocument.jsx (794x1123px)
  const pageMargins = isMobileWysiwyg
    ? { top: 570, right: 780, bottom: 720, left: 780 }
    : { top: 568, right: 750, bottom: 820, left: 750 };
  const contentWidth = 11906 - pageMargins.left - pageMargins.right;

  const leftHeaderParas = [
    ...(hasLogo ? [wLogoParagraph(isMobileWysiwyg ? 476250 : 440000)] : []),
    wParagraph('មន្ទីរធម្មការ និងសាសនា ខេត្តកំពង់ចាម', { font: FONT_MOUL, sizePt: 11, align: 'center' }),
    wParagraph('ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង', { font: FONT_MOUL, sizePt: 11, align: 'center' }),
    wParagraph('ក្រុងកំពង់ចាម', { font: FONT_MOUL, sizePt: 11, align: 'center' })
  ].join('');

  const rightHeaderParas = [
    wParagraph('ព្រះរាជាណាចក្រកម្ពុជា', { font: FONT_MOUL, sizePt: isMobileWysiwyg ? 13 : 12.5, align: 'center' }),
    wParagraph('ជាតិ សាសនា ព្រះមហាក្សត្រ', { font: FONT_MOUL, sizePt: 11.5, align: 'center' }),
    wTacteingDividerParagraph({ color: '000000', sizePt: 26 })
  ].join('');

  const headerWidths = [5200, contentWidth - 5200];
  const headerTableXml = wTable(
    headerWidths,
    [
      `<w:tr>${wCell(leftHeaderParas, { widthDxa: headerWidths[0], vAlign: 'top', marginsDxa: ZERO_MARGINS })}${wCell(
        rightHeaderParas,
        { widthDxa: headerWidths[1], vAlign: 'top', marginsDxa: ZERO_MARGINS }
      )}</w:tr>`
    ],
    { bordered: false }
  );

  const colWidths = fitColumns([900, 4300, 2270, 2502], contentWidth);
  const headers = ['ល.រ', 'បរិយាយ', 'ចំនួន', 'ផ្សេងៗ'];
  const headerRowXml = `<w:tr>${isMobileWysiwyg ? '<w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>' : ''}${headers
    .map((h, i) =>
      wCell(wParagraph(h, { font: FONT_MOUL, sizePt: 11.5, align: 'center', spaceBefore: 40, spaceAfter: 40 }), {
        widthDxa: colWidths[i]
      })
    )
    .join('')}</w:tr>`;

  const bodyRowsXml = (ministryModel.summaryRows || []).map(row => {
    const descParas = [
      wParagraph(row.desc || '', { font: FONT_SIEMREAP, sizePt: 12, align: 'left', spaceBefore: 24, spaceAfter: 24 }),
      ...(row.subDescLines || []).map(sub =>
        wParagraph(sub, { font: FONT_SIEMREAP, sizePt: 12, align: 'left', indentLeft: 240, spaceBefore: 10, spaceAfter: 20 })
      )
    ].join('');

    const countParas = [
      wParagraph(row.count || '', { font: FONT_SIEMREAP, sizePt: 12, align: 'center', spaceBefore: 24, spaceAfter: 24 }),
      ...(row.subCountLines || []).map(subC =>
        wParagraph(subC, { font: FONT_SIEMREAP, sizePt: 12, align: 'center', spaceBefore: 10, spaceAfter: 20 })
      )
    ].join('');

    return `<w:tr>
      ${wCell(wParagraph(row.no || '', { font: FONT_SIEMREAP, sizePt: 12, align: 'center' }), { widthDxa: colWidths[0] })}
      ${wCell(descParas, { widthDxa: colWidths[1] })}
      ${wCell(countParas, { widthDxa: colWidths[2] })}
      ${wCell(wParagraph(row.note || '', { font: FONT_SIEMREAP, sizePt: 12, align: 'center' }), { widthDxa: colWidths[3] })}
    </w:tr>`;
  });

  const compactLunar = formatMinistryLunarDateLine(ministryModel.lunarDateLine);
  const compactSolar = formatMinistrySolarDateLine(ministryModel.solarDateLine);
  const compactDocNo = String(ministryModel.docNumber || '................').replace(/[.…]{4,}/g, '................').trim();
  const sigTitlePt = isMobileWysiwyg ? 12 : 12.5;

  const leftSigParas = [
    wParagraph('', { sizePt: 11.5 }),
    wParagraph(`លេខ ${compactDocNo}`, {
      font: FONT_SIEMREAP,
      sizePt: 11.5,
      align: 'center',
      keepNext: true
    }),
    wParagraph('បានឃើញ និងឯកភាព', { font: FONT_MOUL, sizePt: 12, align: 'center', keepNext: true }),
    wParagraph(compactLunar, { font: FONT_SIEMREAP, sizePt: 11.5, align: 'center', keepNext: true }),
    wParagraph(compactSolar, { font: FONT_SIEMREAP, sizePt: 11.5, align: 'center', keepNext: true }),
    wParagraph(ministryModel.signerTitle || 'ព្រះនាយក', { font: FONT_MOUL, sizePt: sigTitlePt, align: 'center', spaceBefore: 60 })
  ].join('');

  const rightSigParas = [
    wParagraph(compactLunar, { font: FONT_SIEMREAP, sizePt: 11.5, align: 'center', keepNext: true }),
    wParagraph(compactSolar, { font: FONT_SIEMREAP, sizePt: 11.5, align: 'center', keepNext: true }),
    wParagraph(ministryModel.reporterTitle || 'អ្នកធ្វើរបាយការណ៍', {
      font: FONT_MOUL,
      sizePt: sigTitlePt,
      align: 'center',
      spaceBefore: 60
    })
  ].join('');

  const sigWidths = [5160, contentWidth - 5160];
  const sigTableXml = wTable(
    sigWidths,
    [
      `<w:tr><w:trPr><w:cantSplit/></w:trPr>${wCell(leftSigParas, {
        widthDxa: sigWidths[0],
        vAlign: 'top',
        marginsDxa: ZERO_MARGINS
      })}${wCell(rightSigParas, { widthDxa: sigWidths[1], vAlign: 'top', marginsDxa: ZERO_MARGINS })}</w:tr>`
    ],
    { bordered: false }
  );

  const bodyXml = [
    headerTableXml,
    wParagraph(ministryModel.summaryReportTitle, {
      font: FONT_MOUL,
      sizePt: 14,
      align: 'center',
      spaceBefore: 160,
      spaceAfter: 180
    }),
    wTable(colWidths, [headerRowXml, ...bodyRowsXml], { bordered: true }),
    wParagraph('', { sizePt: 10, spaceAfter: 140 }),
    sigTableXml
  ].join('');

  downloadDocxDocument(bodyXml, `របាយការណ៍_${ministryModel.shortSummaryFileNameTag}.docx`, logoBytes, {
    ...(isMobileWysiwyg ? { embeddedFonts } : { tacteingOdttf }),
    pageSize: { w: 11906, h: 16838 },
    pageMargins
  });
}

const MINISTRY_FULL_RUNNING_HF_TEXT =
  'របាយការណ៍ ប្រចាំឆ្នាំ សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម';

// Authentic running header for Ministry Full Annual Report
// (Khmer OS Battambang 10pt Italic + thickThinSmallGap 3pt #823B0B bottom border)
const MINISTRY_FULL_HEADER_XML = `<w:p>
  <w:pPr>
    <w:pBdr>
      <w:bottom w:val="thickThinSmallGap" w:sz="24" w:space="1" w:color="823B0B"/>
    </w:pBdr>
    <w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/>
    <w:jc w:val="left"/>
  </w:pPr>
  <w:r>
    <w:rPr>
      <w:rFonts w:ascii="${FONT_BATTAMBANG}" w:hAnsi="${FONT_BATTAMBANG}" w:cs="${FONT_BATTAMBANG}" w:eastAsia="${FONT_BATTAMBANG}"/>
      <w:i/><w:iCs/>
      <w:sz w:val="20"/><w:szCs w:val="20"/>
    </w:rPr>
    <w:t>${escapeXml(MINISTRY_FULL_RUNNING_HF_TEXT)}</w:t>
  </w:r>
</w:p>`;

// Authentic running footer for Ministry Full Annual Report
// (thinThickSmallGap 3pt #823B0B top border + left italic title + right "ទំព័រ ១")
function buildMinistryFullFooterXml(contentWidthDxa = 10206) {
  const leftRPr = `<w:rPr><w:rFonts w:ascii="${FONT_BATTAMBANG}" w:hAnsi="${FONT_BATTAMBANG}" w:cs="${FONT_BATTAMBANG}" w:eastAsia="${FONT_BATTAMBANG}"/><w:i/><w:iCs/><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr>`;
  const rightRPr = `<w:rPr><w:rFonts w:ascii="${FONT_BATTAMBANG}" w:hAnsi="${FONT_BATTAMBANG}" w:cs="${FONT_BATTAMBANG}" w:eastAsia="${FONT_BATTAMBANG}"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="km-KH" w:bidi="km-KH"/></w:rPr>`;
  return `<w:p>
  <w:pPr>
    <w:pBdr>
      <w:top w:val="thinThickSmallGap" w:sz="24" w:space="1" w:color="823B0B"/>
    </w:pBdr>
    <w:tabs>
      <w:tab w:val="right" w:pos="${contentWidthDxa}"/>
    </w:tabs>
    <w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/>
  </w:pPr>
  <w:r>${leftRPr}<w:t>${escapeXml(MINISTRY_FULL_RUNNING_HF_TEXT)}</w:t></w:r>
  <w:r>${rightRPr}<w:tab/></w:r>
  <w:r>${rightRPr}<w:t xml:space="preserve">ទំព័រ </w:t></w:r>
  <w:r>${rightRPr}<w:fldChar w:fldCharType="begin"/></w:r>
  <w:r>${rightRPr}<w:instrText xml:space="preserve"> PAGE \\* MERGEFORMAT </w:instrText></w:r>
  <w:r>${rightRPr}<w:fldChar w:fldCharType="separate"/></w:r>
  <w:r>${rightRPr}<w:t>១</w:t></w:r>
  <w:r>${rightRPr}<w:fldChar w:fldCharType="end"/></w:r>
</w:p>`;
}

/**
 * Export Ministry Full Multi-Page Report (របាយការណ៍ប្រចាំឆ្នាំ — A4 Portrait) to Word (.docx)
 */
export async function exportMinistryReportToWord(ministryModel, options = {}) {
  if (!ministryModel) return;
  const isMobileWysiwyg = Boolean(options?.mobileWysiwyg);
  const [logoBytes, tacteingOdttf, embeddedFonts] = await Promise.all([
    loadOfficialLogoBytes(),
    isMobileWysiwyg ? Promise.resolve(null) : loadTacteingOdttfBytes(),
    isMobileWysiwyg ? loadMobileEmbeddedFonts(['tacteing', 'moul', 'battambang']) : Promise.resolve(null)
  ]);
  const hasLogo = Boolean(logoBytes && logoBytes.length > 0);

  const pageMargins = { top: 1020, right: 850, bottom: 980, left: 850, header: 420, footer: 420 };
  const contentWidth = 11906 - pageMargins.left - pageMargins.right; // 10206 dxa
  const SZ = 12;

  const hCell = (text, widthDxa, extra = {}) =>
    wCell(wParagraph(text, { font: FONT_MOUL, sizePt: 10.5, align: 'center', spaceBefore: 24, spaceAfter: 24 }), {
      widthDxa,
      ...extra
    });

  const dCell = (text, widthDxa, align = 'center', extra = {}) => {
    let resolvedSizePt = extra.sizePt || (extra.moul ? 11 : 12);
    if (isMobileWysiwyg && !extra.sizePt && !extra.moul && align !== 'left') {
      const len = String(text || '').trim().length;
      if (len > 22) resolvedSizePt = 9;
      else if (len > 17 && widthDxa < 2500) resolvedSizePt = 9.5;
      else if (len > 13 && widthDxa < 2300) resolvedSizePt = 10.5;
    }
    return wCell(
      wParagraph(text || '', {
        font: extra.moul ? FONT_MOUL : FONT_BATTAMBANG,
        sizePt: resolvedSizePt,
        bold: Boolean(extra.bold),
        align,
        spaceBefore: 20,
        spaceAfter: 20
      }),
      { widthDxa, gridSpan: extra.gridSpan || 1, vMerge: extra.vMerge || '' }
    );
  };

  // Build Hourly Semester Table XML (ច & ច.១)
  const buildHourlySemTableXml = (tblData) => {
    const cols = fitColumns([612, 1633, 1837, 1837, 1531, 1633, 1123], contentWidth);
    const hdrRow = `<w:tr>${['ល.រ', 'បរិយាយ', 'ចំណូលរួម', 'ចំណាយ', 'ចំនួនម៉ោង', 'សមតុល្យ', 'ផ្សេងៗ']
      .map((h, i) => hCell(h, cols[i]))
      .join('')}</w:tr>`;
    const dataRows = (tblData?.rows || []).map(
      r =>
        `<w:tr>${dCell(r.no, cols[0])}${dCell(r.label, cols[1])}${dCell(r.incomeText, cols[2])}${dCell(
          r.expenseText,
          cols[3]
        )}${dCell(r.hoursText, cols[4])}${dCell(r.balanceText, cols[5])}${dCell(r.note || '', cols[6])}</w:tr>`
    );
    const totalRow = `<w:tr>
      ${dCell('សមតុល្យសាច់ប្រាក់ចំណូល និងចំណាយនៅសល់', cols[0] + cols[1], 'center', { gridSpan: 2, moul: true, sizePt: 10 })}
      ${dCell(tblData?.sumIncomeText, cols[2], 'center', { bold: true })}
      ${dCell(tblData?.sumExpenseText, cols[3], 'center', { bold: true })}
      ${dCell(tblData?.sumHoursText, cols[4], 'center', { bold: true })}
      ${dCell(tblData?.totalBalanceText, cols[5], 'center', { bold: true })}
      ${dCell('', cols[6])}
    </w:tr>`;
    return wTable(cols, [hdrRow, ...dataRows, totalRow], { bordered: true });
  };

  // Build Hourly Annual Table XML (ច.២)
  const buildHourlyAnnualTableXml = (tblData) => {
    const cols = fitColumns([800, 2200, 2000, 2000, 1500, 1706], contentWidth);
    const hdrRow = `<w:tr>${['ល.រ', 'បរិយាយ', 'ចំណូល', 'ចំណាយ', 'ចំនួនម៉ោង', 'សមតុល្យ']
      .map((h, i) => hCell(h, cols[i]))
      .join('')}</w:tr>`;
    const dataRows = (tblData?.rows || []).map(
      r =>
        `<w:tr>${dCell(r.no, cols[0])}${dCell(r.label, cols[1])}${dCell(r.incomeText, cols[2])}${dCell(
          r.expenseText,
          cols[3]
        )}${dCell(r.hoursText, cols[4])}${dCell(r.balanceText, cols[5])}</w:tr>`
    );
    const totalRow = `<w:tr>
      ${dCell('សមតុល្យសាច់ប្រាក់ចំណូល និងចំណាយនៅសល់', cols[0] + cols[1], 'center', { gridSpan: 2, moul: true, sizePt: 10 })}
      ${dCell(tblData?.sumIncomeText, cols[2], 'center', { bold: true })}
      ${dCell(tblData?.sumExpenseText, cols[3], 'center', { bold: true })}
      ${dCell(tblData?.sumHoursText, cols[4], 'center', { bold: true })}
      ${dCell(tblData?.totalBalanceText, cols[5], 'center', { bold: true })}
    </w:tr>`;
    return wTable(cols, [hdrRow, ...dataRows, totalRow], { bordered: true });
  };

  // Build Office Supplies Semester Tables XML (ច.៣ & ច.៤)
  const buildOfficeSemTablesXml = (semData) => {
    const expCols = fitColumns([612, 3980, 1327, 1531, 1633, 1123], contentWidth);
    const expBanner = `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${hCell('តារាងចំណាយ', contentWidth, { gridSpan: 6 })}</w:tr>`;
    const expHdr = `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${['ល.រ', 'បរិយាយ', 'ចំនួន', 'តម្លៃរាយ', 'តម្លៃសរុប', 'ផ្សេងៗ']
      .map((h, i) => hCell(h, expCols[i]))
      .join('')}</w:tr>`;
    const expRows =
      (semData?.expenseRows || []).length === 0
        ? [`<w:tr>${dCell('គ្មាន', contentWidth, 'center', { gridSpan: 6 })}</w:tr>`]
        : semData.expenseRows.map(
          r =>
            `<w:tr>${dCell(r.no, expCols[0])}${dCell(r.desc, expCols[1], 'left')}${dCell(
              r.qty,
              expCols[2]
            )}${dCell(r.unitPriceText, expCols[3])}${dCell(r.amountText, expCols[4])}${dCell(
              r.note,
              expCols[5]
            )}</w:tr>`
        );
    const expTotal = `<w:tr>
      ${dCell('ចំណាយសរុប', expCols[0] + expCols[1] + expCols[2] + expCols[3], 'center', { gridSpan: 4, moul: true })}
      ${dCell(semData?.totalExpenseText, expCols[4], 'center', { bold: true })}
      ${dCell('', expCols[5], 'center')}
    </w:tr>`;

    const incCols = fitColumns([800, 4100, 1850, 1450, 2006], contentWidth);
    const incBanner = `<w:tr>${hCell('តារាងចំណូល', contentWidth, { gridSpan: 5 })}</w:tr>`;
    const incHdr1 = `<w:tr>
      ${hCell('ល.រ', incCols[0], { vMerge: 'restart' })}
      ${hCell('បរិយាយ', incCols[1], { vMerge: 'restart' })}
      ${hCell('ថវិកា', incCols[2] + incCols[3], { gridSpan: 2 })}
      ${hCell('សេចក្ដីផ្សេងៗ', incCols[4], { vMerge: 'restart' })}
    </w:tr>`;
    const incHdr2 = `<w:tr>
      ${hCell('', incCols[0], { vMerge: 'continue' })}
      ${hCell('', incCols[1], { vMerge: 'continue' })}
      ${hCell('រៀល', incCols[2])}
      ${hCell('ដុល្លារ', incCols[3])}
      ${hCell('', incCols[4], { vMerge: 'continue' })}
    </w:tr>`;
    const incRows =
      (semData?.incomeRows || []).length === 0
        ? [`<w:tr>${dCell('គ្មាន', contentWidth, 'center', { gridSpan: 5 })}</w:tr>`]
        : semData.incomeRows.map(
          r =>
            `<w:tr>${dCell(r.no, incCols[0])}${dCell(r.desc, incCols[1], 'left')}${dCell(
              r.khrText,
              incCols[2]
            )}${dCell(r.usdText, incCols[3])}${dCell(r.note, incCols[4])}</w:tr>`
        );
    const incTotal = `<w:tr>
      ${dCell('សរុបចំណូល', incCols[0] + incCols[1], 'center', { gridSpan: 2, moul: true })}
      ${dCell(semData?.totalIncomeKHRText, incCols[2], 'center', { bold: true })}
      ${dCell(semData?.totalIncomeUSDText, incCols[3], 'center', { bold: true })}
      ${dCell(semData?.inKindSummary || '', incCols[4], 'center')}
    </w:tr>`;

    return [
      wTable(expCols, [expBanner, expHdr, ...expRows, expTotal], { bordered: true }),
      wTable(incCols, [incBanner, incHdr1, incHdr2, ...incRows, incTotal], { bordered: true })
    ].join('');
  };

  // ច.៥ Office Annual Table
  const officeAnnCols = fitColumns([800, 2400, 2300, 2300, 2406], contentWidth);
  const officeAnnXml = wTable(
    officeAnnCols,
    [
      `<w:tr>${['ល.រ', 'បរិយាយ', 'ចំណូល', 'ចំណាយ', 'ផ្សេងៗ'].map((h, i) => hCell(h, officeAnnCols[i])).join('')}</w:tr>`,
      ...(ministryModel.officeAnnual?.rows || []).map(
        r =>
          `<w:tr>${dCell(r.no, officeAnnCols[0])}${dCell(r.label, officeAnnCols[1])}${dCell(
            r.incomeText,
            officeAnnCols[2]
          )}${dCell(r.expenseText, officeAnnCols[3])}${dCell(r.note || '', officeAnnCols[4])}</w:tr>`
      ),
      `<w:tr>
        ${dCell('សរុបទាំងពីរឆមាស', officeAnnCols[0] + officeAnnCols[1], 'center', { gridSpan: 2, moul: true })}
        ${dCell(ministryModel.officeAnnual?.totalIncomeText, officeAnnCols[2], 'center', { bold: true })}
        ${dCell(ministryModel.officeAnnual?.totalExpenseText, officeAnnCols[3], 'center', { bold: true })}
        ${dCell(ministryModel.officeAnnual?.inKindSummary || '', officeAnnCols[4], 'center')}
      </w:tr>`
    ],
    { bordered: true }
  );

  // Award Ceremony Table
  const awardCols = fitColumns([800, 4800, 2500, 2106], contentWidth);
  const awardXml = wTable(
    awardCols,
    [
      `<w:tr>${dCell('១', awardCols[0])}${dCell('ចំណូលពីការចែកបណ្ណសរសើរ', awardCols[1], 'left')}${dCell(
        ministryModel.awardCeremonyTable?.income1Text,
        awardCols[2]
      )}${dCell('', awardCols[3])}</w:tr>`,
      `<w:tr>${dCell('២', awardCols[0])}${dCell('ចំណូលពីវត្ត', awardCols[1], 'left')}${dCell(
        ministryModel.awardCeremonyTable?.income2Text,
        awardCols[2]
      )}${dCell('', awardCols[3])}</w:tr>`,
      `<w:tr>${dCell('ចំណូលសរុបក្នុងកម្មវិធីចែកបណ្ណសរសើរ', awardCols[0] + awardCols[1], 'center', {
        gridSpan: 2,
        moul: true
      })}${dCell(ministryModel.awardCeremonyTable?.totalIncomeText, awardCols[2], 'center', { bold: true })}${dCell(
        '',
        awardCols[3]
      )}</w:tr>`,
      `<w:tr>${dCell('ចំណាយសរុបក្នុងកម្មវិធីចែកបណ្ណសរសើរ', awardCols[0] + awardCols[1], 'center', {
        gridSpan: 2,
        moul: true
      })}${dCell(ministryModel.awardCeremonyTable?.totalExpenseText, awardCols[2], 'center', { bold: true })}${dCell(
        '',
        awardCols[3]
      )}</w:tr>`
    ],
    { bordered: true }
  );

  // Grand Annual Table
  const grandCols = fitColumns([714, 3470, 2450, 1531, 2041], contentWidth);
  const grandXml = wTable(
    grandCols,
    [
      `<w:tr>
        ${hCell('ល.រ', grandCols[0], { vMerge: 'restart' })}
        ${hCell('បរិយាយ', grandCols[1], { vMerge: 'restart' })}
        ${hCell('ថវិកា', grandCols[2] + grandCols[3], { gridSpan: 2 })}
        ${hCell('ផ្សេងៗ', grandCols[4], { vMerge: 'restart' })}
      </w:tr>`,
      `<w:tr>
        ${hCell('', grandCols[0], { vMerge: 'continue' })}
        ${hCell('', grandCols[1], { vMerge: 'continue' })}
        ${hCell('រៀល', grandCols[2])}
        ${hCell('ដុល្លារ', grandCols[3])}
        ${hCell('', grandCols[4], { vMerge: 'continue' })}
      </w:tr>`,
      `<w:tr>${dCell('១', grandCols[0])}${dCell('ចំណូលរួមប្រចាំឆ្នាំ', grandCols[1], 'left')}${dCell(
        ministryModel.grandAnnualTable?.incomeKHRText,
        grandCols[2],
        'center',
        { bold: true }
      )}${dCell(ministryModel.grandAnnualTable?.incomeUSDText, grandCols[3], 'center', { bold: true })}${dCell(
        '',
        grandCols[4]
      )}</w:tr>`,
      `<w:tr>${dCell('២', grandCols[0])}${dCell('ចំណាយរួមប្រចាំឆ្នាំ', grandCols[1], 'left')}${dCell(
        ministryModel.grandAnnualTable?.expenseKHRText,
        grandCols[2],
        'center',
        { bold: true }
      )}${dCell(ministryModel.grandAnnualTable?.expenseUSDText, grandCols[3], 'center', { bold: true })}${dCell(
        '',
        grandCols[4]
      )}</w:tr>`,
      `<w:tr>${dCell('សមតុល្យ', grandCols[0] + grandCols[1], 'center', { gridSpan: 2, moul: true })}${dCell(
        ministryModel.grandAnnualTable?.balanceKHRText,
        grandCols[2],
        'center',
        { moul: true }
      )}${dCell(ministryModel.grandAnnualTable?.balanceUSDText, grandCols[3], 'center', { moul: true })}${dCell(
        ministryModel.grandAnnualTable?.balanceNote,
        grandCols[4],
        'center'
      )}</w:tr>`
    ],
    { bordered: true }
  );

  const secHead = (txt) => wParagraph(txt, { font: FONT_MOUL, sizePt: SZ, align: 'left', spaceBefore: 80, spaceAfter: 30, keepNext: isMobileWysiwyg });
  const subHead = (txt) =>
    wParagraph(txt, { font: FONT_BATTAMBANG, sizePt: SZ, bold: true, align: 'left', indentLeft: 280, spaceBefore: 40, spaceAfter: 20, keepNext: isMobileWysiwyg });
  const bulletPara = (txt) => {
    if (isMobileWysiwyg) {
      return wMultiRunParagraph(
        [
          { text: '-', font: FONT_BATTAMBANG, sizePt: SZ },
          { tab: true },
          ...buildHighlightedRuns(preserveWordLineSpaces(txt), [], SZ, FONT_BATTAMBANG, false)
        ],
        { align: 'both', indentLeft: 560, hanging: 200, tabStops: [560], spaceAfter: 16 }
      );
    }
    return wMultiRunParagraph(
      [
        { text: '-', font: FONT_BATTAMBANG, sizePt: SZ },
        ...buildHighlightedRuns(preserveWordLineSpaces(txt), [], SZ, FONT_BATTAMBANG, false)
      ],
      { align: 'both', indentLeft: 360, spaceAfter: 16 }
    );
  };

  const leftSchoolTableXml = buildWordRaisedLogoHeaderTable({
    contentWidth,
    leftTextWidth: 5200,
    hasLogo,
    logoEmu: isMobileWysiwyg ? 495300 : 469050,
    dividerColor: '000000',
    dividerSizePt: 26,
    leftTextParasXml: [
      wParagraph('មន្ទីរធម្មការ និងសាសនាខេត្តកំពង់ចាម', { font: FONT_MOUL, sizePt: 11, align: 'center' }),
      wParagraph('ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង', { font: FONT_MOUL, sizePt: 11, align: 'center' }),
      wParagraph('ក្រុងកំពង់ចាម', { font: FONT_MOUL, sizePt: 11, align: 'center' })
    ].join('')
  });

  const compactFullLunar = formatMinistryLunarDateLine(ministryModel.lunarDateLine);
  const compactFullSolar = formatMinistrySolarDateLine(ministryModel.solarDateLine);
  const compactFullDocNo = String(ministryModel.docNumber || '................').replace(/[.…]{4,}/g, '................').trim();

  const sigRightParas = [
    wParagraph(compactFullLunar, { font: FONT_BATTAMBANG, sizePt: 12, align: 'center', keepNext: true }),
    wParagraph(compactFullSolar, { font: FONT_BATTAMBANG, sizePt: 12, align: 'center', keepNext: true }),
    wParagraph(ministryModel.reporterTitle || 'អ្នកធ្វើរបាយការណ៍', { font: FONT_MOUL, sizePt: 12.5, align: 'center', spaceBefore: 60 })
  ].join('');

  const sigLeftParas = [
    wParagraph('', { sizePt: 11.5 }),
    wParagraph(`លេខ ${compactFullDocNo}`, {
      font: FONT_BATTAMBANG,
      sizePt: 12,
      align: 'center',
      keepNext: true
    }),
    wParagraph('បានឃើញ និងឯកភាព', { font: FONT_MOUL, sizePt: 12.5, align: 'center', keepNext: true }),
    wParagraph(ministryModel.signerTitle || 'ព្រះនាយក', { font: FONT_MOUL, sizePt: 12.5, align: 'center', spaceBefore: 60 })
  ].join('');

  const sigTableXml = wTable(
    [4600, contentWidth - 4600],
    [
      `<w:tr><w:trPr><w:cantSplit/></w:trPr>${wCell(sigLeftParas, {
        widthDxa: 4600,
        vAlign: 'top',
        marginsDxa: ZERO_MARGINS
      })}${wCell(sigRightParas, { widthDxa: contentWidth - 4600, vAlign: 'top', marginsDxa: ZERO_MARGINS })}</w:tr>`
    ],
    { bordered: false }
  );

  const bodyParts = [
    wParagraph('ព្រះរាជាណាចក្រកម្ពុជា', { font: FONT_MOUL, sizePt: 13, align: 'center' }),
    wParagraph('ជាតិ សាសនា ព្រះមហាក្សត្រ', { font: FONT_MOUL, sizePt: 12, align: 'center' }),
    leftSchoolTableXml,
    wParagraph('របាយការណ៍', { font: FONT_MOUL, sizePt: 12.5, align: 'center', spaceBefore: 60 }),
    wParagraph('ស្តីពី', { font: FONT_MOUL, sizePt: 12, align: 'center' }),
    wParagraph(ministryModel.fullReportTitle, { font: FONT_MOUL, sizePt: 12.5, align: 'center', spaceAfter: 80 }),

    // ក.ព័ត៌មានទូទៅ
    secHead('ក.ព័ត៌មានទូទៅ'),
    ...(ministryModel.generalInfoLines || []).map(row =>
      row.value
        ? wMultiRunParagraph(
          [
            { text: `-${row.label}`, font: FONT_BATTAMBANG, sizePt: SZ },
            { tab: true },
            { text: row.value, font: FONT_BATTAMBANG, sizePt: SZ }
          ],
          { align: 'left', indentLeft: 280, tabStops: [6600] }
        )
        : bulletPara(row.label)
    ),

    // ខ
    secHead('ខ.អំពីសកម្មភាពនៅក្នុងសាលា៖ (គ្រូ និង សមណសិស្ស សិស្ស)'),
    subHead('ខ.១. សកម្មភាពរបស់គ្រូ'),
    ...(ministryModel.teacherActivities || []).map(bulletPara),
    subHead('ខ.២. សកម្មភាពសមណសិស្ស សិស្ស'),
    ...(ministryModel.studentActivities || []).map(bulletPara),

    // គ
    secHead('គ.អំពីសកម្មភាពនៅក្រៅសាលា (គ្រូ និង សមណសិស្ស សិស្ស)'),
    ...(ministryModel.outsideActivities || []).map(bulletPara),

    // ឃ
    secHead('ឃ.អំពីការទទួលខុសត្រូវរបស់ព្រះគ្រូចៅអធិការ ឬអាណាព្យាបាល៖'),
    subHead('ឃ.១. ការទទួលខុសត្រូវរបស់ព្រះគ្រូចៅអធិការ'),
    ...(ministryModel.abbotResponsibilities || []).map(bulletPara),

    // ង
    secHead('ង.អំពីសកម្មភាពគណៈគ្រប់គ្រង (ទាំងក្នុង និងក្រៅសាលា)'),
    ...(ministryModel.managementActivities || []).map(bulletPara),
    subHead('ង.១. ពុទ្ធិកបណ្ណាល័យ'),
    ...(ministryModel.libraryLines || []).map(bulletPara),
    subHead('ង.២. ការទទួលជំនួយពីសប្បុរសជន'),
    ...(ministryModel.donationLines || []).map(bulletPara),

    // ច, ច.១, ច.២, ច.៣, ច.៤, ច.៥, បណ្ណសរសើរ, សរុបរួម
    secHead('ច. ចំណូល-ចំណាយ ប្រាក់ម៉ោង ប្រចាំឆមាសទី១'),
    buildHourlySemTableXml(ministryModel.hourlySem1),
    secHead('ច.១ ចំណូល-ចំណាយ ប្រាក់ម៉ោង ប្រចាំឆមាសទី២'),
    buildHourlySemTableXml(ministryModel.hourlySem2),
    secHead(`ច.២ ចំណូលចំណាយប្រាក់ម៉ោងប្រចាំឆ្នាំ ${ministryModel.yearKhmer}`),
    buildHourlyAnnualTableXml(ministryModel.hourlyAnnual),
    secHead(`ច.៣ ចំណាយ ចំណូល លើសម្ភារៈការិយាល័យ ប្រចាំឆមាសទី១ ឆ្នាំ${ministryModel.yearKhmer}`),
    buildOfficeSemTablesXml(ministryModel.officeSem1),
    secHead(`ច.៤ ចំណាយ ចំណូល លើសម្ភារៈការិយាល័យ ប្រចាំឆមាសទី២ ឆ្នាំ${ministryModel.yearKhmer}`),
    buildOfficeSemTablesXml(ministryModel.officeSem2),
    secHead(`ច.៥ ចំណូល ចំណាយ លើសម្ភារៈការិយាល័យ ប្រចាំឆ្នាំ ${ministryModel.yearKhmer}`),
    officeAnnXml,
    secHead('ចំណូល ចំណាយ កម្មវិធីចែកបណ្ណសរសើរ'),
    awardXml,
    secHead(`ចំណូល ចំណាយ សរុបរួមប្រចាំឆ្នាំ${ministryModel.yearKhmer}`),
    grandXml,

    // ឆ, ជ, ឈ, ញ, ដ
    secHead('ឆ.អំពីសកម្មភាពគ្រូបង្រៀន (ជាមួយសមណសិស្ស សិស្ស ក្នុង និងក្រៅសាលា)'),
    ...(ministryModel.teacherRelations || []).map(bulletPara),
    secHead('ជ.បញ្ហាប្រឈម'),
    ...(ministryModel.challenges || []).map(bulletPara),
    secHead('ឈ. ដំណោះស្រាយ'),
    ...(ministryModel.solutions || []).map(bulletPara),
    secHead('ញ.សេចក្ដីសន្និដ្ឋាន'),
    ...(ministryModel.conclusionParas || []).flatMap(p =>
      String(p || '').split(/\r?\n/).map(ln => {
        const { text: cleanP, firstLine } = resolveWordLineIndent(ln, 720, true);
        if (!cleanP.trim()) return wParagraph('', { font: FONT_BATTAMBANG, sizePt: SZ });
        return wMultiRunParagraph(buildHighlightedRuns(cleanP, [], SZ, FONT_BATTAMBANG, false), {
          align: 'both',
          firstLine,
          spaceAfter: 40
        });
      })
    ),
    secHead('ដ.សំណូមពរ'),
    ...(ministryModel.requests || []).map(bulletPara),
    wParagraph('', { sizePt: 8, spaceAfter: 60 }),
    sigTableXml,
    wParagraph('', { sizePt: 8, spaceAfter: 80 }),
    wParagraph('ចម្លងប្រគេនជូន', { font: FONT_BATTAMBANG, sizePt: 10, bold: true, align: 'left' }),
    ...(ministryModel.ccList || []).map(cc =>
      wParagraph(`-${cc}`, { font: FONT_BATTAMBANG, sizePt: 9.5, align: 'left' })
    )
  ];

  downloadDocxDocument(bodyParts.join(''), `របាយការណ៍_${ministryModel.shortFullFileNameTag}.docx`, logoBytes, {
    ...(isMobileWysiwyg ? { embeddedFonts } : { tacteingOdttf }),
    pageSize: { w: 11906, h: 16838 },
    pageMargins,
    headerXml: MINISTRY_FULL_HEADER_XML,
    footerXml: buildMinistryFullFooterXml(contentWidth)
  });
}

/**
 * Export Standalone School History Report (របាយការណ៍ស្ដីពី ប្រវត្តិសាលា — A4 Portrait) to Word (.docx)
 */
export async function exportSchoolHistoryToWord(historyModel, options = {}) {
  if (!historyModel) return;
  const isMobileWysiwyg = Boolean(options?.mobileWysiwyg);
  const [logoBytes, tacteingOdttf, embeddedFonts] = await Promise.all([
    loadOfficialLogoBytes(),
    isMobileWysiwyg ? Promise.resolve(null) : loadTacteingOdttfBytes(),
    isMobileWysiwyg ? loadMobileEmbeddedFonts(['tacteing', 'moul', 'siemreap']) : Promise.resolve(null)
  ]);
  const hasLogo = Boolean(logoBytes && logoBytes.length > 0);
  const NAVY = '002060';
  const LINE_SP = isMobileWysiwyg ? 310 : 240;
  const pageMargins = isMobileWysiwyg
    ? { top: 510, right: 660, bottom: 720, left: 660, header: 360, footer: 284 }
    : { top: 680, right: 620, bottom: 900, left: 620, header: 450, footer: 320 };
  const contentWidth = 11906 - pageMargins.left - pageMargins.right;

  const leftHeaderParas = [
    ...(hasLogo ? [wLogoParagraph(isMobileWysiwyg ? 495300 : 480000)] : []),
    wParagraph('មន្ទីរធម្មការ និងសាសនាខេត្តកំពង់ចាម', { font: FONT_MOUL, sizePt: 11, color: NAVY, align: 'center' }),
    wParagraph('សាលាពុទ្ធិកបឋមសិក្សា កម្រង ហ៊ុន ណេង', { font: FONT_MOUL, sizePt: 11, color: NAVY, align: 'center' }),
    wParagraph('ក្រុងកំពង់ចាម', { font: FONT_MOUL, sizePt: 11, color: NAVY, align: 'center' })
  ].join('');

  const rightHeaderParas = [
    wParagraph('ព្រះរាជាណាចក្រកម្ពុជា', { font: FONT_MOUL, sizePt: isMobileWysiwyg ? 13 : 13.5, align: 'center' }),
    wParagraph('ជាតិ   សាសនា   ព្រះមហាក្សត្រ', { font: FONT_MOUL, sizePt: isMobileWysiwyg ? 11.5 : 12, align: 'center' }),
    wTacteingDividerParagraph({ color: '000000', sizePt: 26 })
  ].join('');

  const hdrWidths = [5800, contentWidth - 5800];
  const headerTableXml = wTable(
    hdrWidths,
    [
      `<w:tr>${wCell(leftHeaderParas, { widthDxa: hdrWidths[0], vAlign: 'top', marginsDxa: ZERO_MARGINS })}${wCell(
        rightHeaderParas,
        { widthDxa: hdrWidths[1], vAlign: 'top', marginsDxa: ZERO_MARGINS }
      )}</w:tr>`
    ],
    { bordered: false }
  );

  const sigLeftW = 4400;
  const sigRightParas = [
    wParagraph(historyModel.lunarDateLine || '', { font: FONT_SIEMREAP, sizePt: 11.5, align: 'center', lineSpacing: LINE_SP, keepNext: true }),
    wParagraph(historyModel.solarDateLine || '', { font: FONT_SIEMREAP, sizePt: 11.5, align: 'center', lineSpacing: LINE_SP, keepNext: true }),
    wParagraph(historyModel.signerTitle || 'នាយកសាលា', { font: FONT_MOUL, sizePt: 12, align: 'center', lineSpacing: LINE_SP, spaceBefore: 40 })
  ].join('');
  const sigTableXml = wTable(
    [sigLeftW, contentWidth - sigLeftW],
    [
      `<w:tr><w:trPr><w:cantSplit/></w:trPr>${wCell(wParagraph('', { sizePt: 11 }), {
        widthDxa: sigLeftW,
        vAlign: 'top',
        marginsDxa: ZERO_MARGINS
      })}${wCell(sigRightParas, { widthDxa: contentWidth - sigLeftW, vAlign: 'top', marginsDxa: ZERO_MARGINS })}</w:tr>`
    ],
    { bordered: false }
  );

  const bodyParts = [
    headerTableXml,
    wParagraph('របាយការណ៍', { font: FONT_MOUL, sizePt: 13.5, color: NAVY, align: 'center', spaceBefore: 80 }),
    wParagraph('ស្ដីពី', { font: FONT_MOUL, sizePt: 12.5, color: NAVY, align: 'center' }),
    wParagraph(historyModel.title || 'ប្រវត្តិសាលាពុទ្ធិកសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម', {
      font: FONT_MOUL,
      sizePt: 12.5,
      color: NAVY,
      align: 'center',
      spaceAfter: 120
    }),
    wParagraph('១.១. សាវតារ', { font: FONT_MOUL, sizePt: 11.5, color: NAVY, align: 'left', indentLeft: 280, spaceAfter: 40, keepNext: isMobileWysiwyg }),
    ...(historyModel.backgroundParagraphs || []).flatMap(p =>
      String(p || '').split(/\r?\n/).map(ln => {
        const { text: cleanP, firstLine } = resolveWordLineIndent(ln, 720, true);
        if (!cleanP.trim()) return wParagraph('', { font: FONT_SIEMREAP, sizePt: 11.5, lineSpacing: LINE_SP });
        return wMultiRunParagraph(buildHighlightedRuns(cleanP, [], 11.5, FONT_SIEMREAP, false), {
          align: 'both',
          firstLine,
          spaceAfter: 60,
          lineSpacing: LINE_SP
        });
      })
    ),
    ...(historyModel.tableIntro
      ? String(historyModel.tableIntro)
        .replace(/^\r?\n+|\r?\n+$/g, '')
        .split(/\r?\n/)
        .map((ln, idx, arr) => {
          const { text: cleanLn, firstLine } = resolveWordLineIndent(ln, idx === 0 ? 720 : 0, idx > 0);
          const isLast = idx === arr.length - 1;
          if (!cleanLn.trim()) {
            return wParagraph('', { font: FONT_SIEMREAP, sizePt: 11.5, spaceAfter: isLast ? 80 : 0, lineSpacing: LINE_SP });
          }
          return wMultiRunParagraph(buildHighlightedRuns(cleanLn, [], 11.5, FONT_SIEMREAP, false), {
            align: 'both',
            firstLine,
            spaceAfter: isLast ? 80 : 0,
            lineSpacing: LINE_SP
          });
        })
      : []),
    buildSchoolHistoryTableXml(historyModel, contentWidth, isMobileWysiwyg),
    wParagraph('', { sizePt: 8, spaceAfter: 120 }),
    sigTableXml
  ];

  downloadDocxDocument(bodyParts.join(''), `របាយការណ៍_${historyModel.shortFileNameTag}.docx`, logoBytes, {
    ...(isMobileWysiwyg ? { embeddedFonts } : { tacteingOdttf }),
    pageSize: { w: 11906, h: 16838 },
    pageMargins,
    footerXml: ADMIN_PAGE_NUMBER_FOOTER_XML
  });
}

/**
 * Export Welcome Speech (កិច្ចស្វាគមន៍ — ក្នុងប៊ូតុង ចែកបណ្ណសរសើរ) to Word (.docx)
 * Matches OfficialWelcomeSpeechDocument (Image 2 Header + > Salutations + I. សាវតារ + II. ស្ថិតិ ក/ខ + III. សេចក្ដីបញ្ចប់)
 */
export async function exportWelcomeSpeechToWord(welcomeModel, options = {}) {
  if (!welcomeModel) return;
  const isMobileWysiwyg = Boolean(options?.mobileWysiwyg);
  const [redLogoBytes, fallbackLogoBytes, tacteingOdttf, embeddedFonts] = await Promise.all([
    loadPublicAssetBytes('/logo-red.png'),
    loadOfficialLogoBytes(),
    isMobileWysiwyg ? Promise.resolve(null) : loadTacteingOdttfBytes(),
    isMobileWysiwyg ? loadMobileEmbeddedFonts(['tacteing', 'moul', 'siemreap']) : Promise.resolve(null)
  ]);
  const logoBytes = redLogoBytes && redLogoBytes.length > 0 ? redLogoBytes : fallbackLogoBytes;
  const hasLogo = Boolean(logoBytes && logoBytes.length > 0);
  const NAVY = '002060';
  const SZ = isMobileWysiwyg ? 11.5 : 12;
  const LINE_SP = isMobileWysiwyg ? 340 : 240;
  const BODY_INDENT = 540;
  const SUB_INDENT = 540;
  const FIRST_LINE = isMobileWysiwyg ? 540 : 680;

  const pageMargins = isMobileWysiwyg
    ? { top: 720, right: 1080, bottom: 690, left: 1080, header: 360, footer: 284 }
    : { top: 1080, right: 1080, bottom: 1080, left: 1080, header: 720, footer: 284 };
  const contentWidth = 11907 - pageMargins.left - pageMargins.right;

  let topKingdomParas = '';
  let leftSchoolTableXml = '';

  if (isMobileWysiwyg) {
    // Match OfficialWelcomeSpeechDocument.jsx: centered Kingdom/Motto/Tacteing on top, then left Red Logo (70x86px) + School block below
    topKingdomParas = [
      wParagraph('ព្រះរាជាណាចក្រកម្ពុជា', { font: FONT_MOUL, sizePt: 13.5, color: NAVY, align: 'center' }),
      wParagraph('ជាតិ   សាសនា   ព្រះមហាក្សត្រ', { font: FONT_MOUL, sizePt: 12, color: NAVY, align: 'center' }),
      wTacteingDividerParagraph({ color: NAVY, sizePt: 26 })
    ].join('');

    const leftSchoolParas = [
      ...(hasLogo ? [wLogoParagraph(666750, { heightEmu: 819150, align: 'center' })] : []),
      wParagraph('មន្ទីរធម្មការ និងសាសនា ខេត្តកំពង់ចាម', { font: FONT_MOUL, sizePt: 10.2, color: NAVY, align: 'center', spaceBefore: 20, spaceAfter: 30 }),
      wParagraph('ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង', { font: FONT_MOUL, sizePt: 10.2, color: NAVY, align: 'center', spaceAfter: 30 }),
      wParagraph('ក្រុងកំពង់ចាម', { font: FONT_MOUL, sizePt: 10.2, color: NAVY, align: 'center', spaceAfter: 40 })
    ].join('');

    const leftColWidth = 4200;
    leftSchoolTableXml = wTable(
      [leftColWidth, contentWidth - leftColWidth],
      [
        `<w:tr>${wCell(leftSchoolParas, { widthDxa: leftColWidth, vAlign: 'top', marginsDxa: ZERO_MARGINS })}${wCell(
          wParagraph('', { sizePt: 10 }),
          { widthDxa: contentWidth - leftColWidth, vAlign: 'top', marginsDxa: ZERO_MARGINS }
        )}</w:tr>`
      ],
      { bordered: false }
    );
  } else {
    const sideColW = 3600;
    const centerColW = contentWidth - sideColW * 2;
    const dividerAndLogoRowXml = wTable(
      [sideColW, centerColW, sideColW],
      [
        `<w:tr>${wCell(
          hasLogo ? wLogoParagraph(450000, { heightEmu: 706000, align: 'center' }) : wParagraph('', { sizePt: 10 }),
          { widthDxa: sideColW, vAlign: 'top', marginsDxa: ZERO_MARGINS }
        )}${wCell(
          wTacteingDividerParagraph({ color: NAVY, sizePt: 28 }),
          { widthDxa: centerColW, vAlign: 'top', marginsDxa: ZERO_MARGINS }
        )}${wCell(
          wParagraph('', { sizePt: 10 }),
          { widthDxa: sideColW, vAlign: 'top', marginsDxa: ZERO_MARGINS }
        )}</w:tr>`
      ],
      { bordered: false }
    );

    topKingdomParas = [
      wParagraph('ព្រះរាជាណាចក្រកម្ពុជា', { font: FONT_MOUL, sizePt: 14, color: NAVY, align: 'center' }),
      wParagraph('ជាតិ   សាសនា   ព្រះមហាក្សត្រ', { font: FONT_MOUL, sizePt: 14, color: NAVY, align: 'center' }),
      dividerAndLogoRowXml
    ].join('');

    const leftSchoolParas = [
      wParagraph('មន្ទីរធម្មការ និងសាសនា ខេត្តកំពង់ចាម', { font: FONT_MOUL, sizePt: 11, color: NAVY, align: 'center', spaceBefore: 20, spaceAfter: 40 }),
      wParagraph('ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង', { font: FONT_MOUL, sizePt: 11, color: NAVY, align: 'center', spaceAfter: 40 }),
      wParagraph('ក្រុងកំពង់ចាម', {
        font: FONT_MOUL,
        sizePt: 11,
        color: NAVY,
        align: 'center',
        spaceAfter: 40
      })
    ].join('');

    const leftColWidth = 4400;
    leftSchoolTableXml = wTable(
      [leftColWidth, contentWidth - leftColWidth],
      [
        `<w:tr>${wCell(leftSchoolParas, { widthDxa: leftColWidth, vAlign: 'top', marginsDxa: ZERO_MARGINS })}${wCell(
          wParagraph('', { sizePt: 11 }),
          { widthDxa: contentWidth - leftColWidth, vAlign: 'top', marginsDxa: ZERO_MARGINS }
        )}</w:tr>`
      ],
      { bordered: false }
    );
  }

  const listItem = (text, bullet = '✓', indentLeft = BODY_INDENT + SUB_INDENT) => {
    const raw = preserveWordLineSpaces(text);
    const isDiamond = /^❖/.test(raw.trim());
    const stripped = raw.replace(/^[❖✓✔•▪◦➢>-]+\s*/, '');
    const sym = isDiamond ? '❖' : bullet;

    // 2-column stat rows (e.g. "ចំនួនគ្រូបង្រៀនសរុប | ១២ អង្គ/នាក់"): align right column cleanly via tab stop
    if (stripped.includes('|')) {
      const [leftPart, ...restParts] = stripped.split('|');
      const rightPart = restParts.join('|').trim();
      const statTabPos = indentLeft + 3570; // ~238px matching OfficialWelcomeSpeechDocument.jsx
      if (isMobileWysiwyg) {
        const hangWidth = 340;
        const textStart = indentLeft + hangWidth;
        return wMultiRunParagraph(
          [
            { text: sym, font: FONT_SIEMREAP, sizePt: SZ },
            { tab: true },
            ...buildHighlightedRuns(leftPart.trim(), [], SZ, FONT_SIEMREAP, false),
            { tab: true },
            ...buildHighlightedRuns(rightPart, [], SZ, FONT_SIEMREAP, false)
          ],
          {
            align: 'left',
            indentLeft: textStart,
            hanging: hangWidth,
            lineSpacing: LINE_SP,
            tabStops: [
              { val: 'left', pos: textStart },
              { val: 'left', pos: statTabPos }
            ]
          }
        );
      }
      return wMultiRunParagraph(
        [
          { text: `${sym} `, font: FONT_SIEMREAP, sizePt: SZ },
          ...buildHighlightedRuns(leftPart.trim(), [], SZ, FONT_SIEMREAP, false),
          { tab: true },
          ...buildHighlightedRuns(rightPart, [], SZ, FONT_SIEMREAP, false)
        ],
        {
          align: 'left',
          indentLeft,
          tabStops: [{ val: 'left', pos: statTabPos }]
        }
      );
    }

    if (isMobileWysiwyg) {
      const hangWidth = 340;
      const textStart = indentLeft + hangWidth;
      return wMultiRunParagraph(
        [
          { text: sym, font: FONT_SIEMREAP, sizePt: SZ },
          { tab: true },
          ...buildHighlightedRuns(stripped, [], SZ, FONT_SIEMREAP, false)
        ],
        {
          align: 'both',
          indentLeft: textStart,
          hanging: hangWidth,
          tabStops: [textStart],
          lineSpacing: LINE_SP
        }
      );
    }

    return wMultiRunParagraph(
      [
        { text: `${sym} `, font: FONT_SIEMREAP, sizePt: SZ },
        ...buildHighlightedRuns(stripped, [], SZ, FONT_SIEMREAP, false)
      ],
      {
        align: 'both',
        indentLeft
      }
    );
  };

  const bodyPara = (text, highlightMonastic = false, indentAllLeft = 0, explicitSpacesMode = true) =>
    String(text || '')
      .split(/\r?\n/)
      .map((ln) => {
        const { text: cleanLn, firstLine } = resolveWordLineIndent(ln, FIRST_LINE, explicitSpacesMode);
        if (!cleanLn.trim()) return wParagraph('', { font: FONT_SIEMREAP, sizePt: SZ, lineSpacing: LINE_SP });
        return wMultiRunParagraph(buildHighlightedRuns(cleanLn, [], SZ, FONT_SIEMREAP, highlightMonastic), {
          align: 'both',
          indentLeft: indentAllLeft || undefined,
          firstLine: indentAllLeft ? 0 : firstLine,
          lineSpacing: LINE_SP
        });
      })
      .join('');

  const buildTrainedSummaryXml = (rawLine) => {
    if (!isMobileWysiwyg) {
      return listItem(rawLine, '✓', BODY_INDENT + SUB_INDENT);
    }
    const raw = preserveWordLineSpaces(rawLine);
    const stripped = raw.replace(/^[❖✓✔•▪◦➢>-]+\s*/, '');
    const trainedMatch = stripped.match(/^(.*?)([០-៩0-9]+[\s,]+[០-៩0-9]+)(.*)$/);
    if (!trainedMatch) return listItem(rawLine, '✓', BODY_INDENT + SUB_INDENT);
    const indentLeft = BODY_INDENT + SUB_INDENT;
    const hangWidth = 340;
    const textStart = indentLeft + hangWidth;
    return wMultiRunParagraph(
      [
        { text: '✓', font: FONT_SIEMREAP, sizePt: SZ },
        { tab: true },
        ...buildHighlightedRuns(trainedMatch[1], [], SZ, FONT_SIEMREAP, false),
        { text: trainedMatch[2], font: FONT_SIEMREAP, sizePt: 13.2 },
        ...buildHighlightedRuns(trainedMatch[3], [], SZ, FONT_SIEMREAP, false)
      ],
      {
        align: 'both',
        indentLeft: textStart,
        hanging: hangWidth,
        tabStops: [textStart],
        lineSpacing: LINE_SP
      }
    );
  };

  const bgHeadLines = String(welcomeModel.backgroundHeading || '')
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  const bgHeadPt = isMobileWysiwyg ? 10.8 : SZ;
  const bgParaPt = isMobileWysiwyg ? 10.5 : SZ;
  const bgLineSp = isMobileWysiwyg ? 310 : 240;

  const openingParaXml = welcomeModel.openingWelcomeParagraph
    ? isMobileWysiwyg
      ? bodyPara(welcomeModel.openingWelcomeParagraph, false, 0, false)
      : bodyPara(`        ${welcomeModel.openingWelcomeParagraph}`, false)
    : '';

  const bodyParts = [
    topKingdomParas,
    leftSchoolTableXml,
    wParagraph(welcomeModel.welcomeTitle || 'របាយការណ៍ស្វាគមន៍', {
      font: FONT_MOUL,
      sizePt: 12,
      color: NAVY,
      align: 'center',
      spaceBefore: 40,
      spaceAfter: 20
    }),
    ...(welcomeModel.eventSubtitleLines || []).map((ln, idx) =>
      wParagraph(ln, {
        font: FONT_MOUL,
        sizePt: idx === 0 ? 12 : 11,
        color: NAVY,
        align: 'center',
        spaceAfter: 20
      })
    ),
    ...(welcomeModel.eventDateLine
      ? [
          wParagraph(welcomeModel.eventDateLine, {
            font: FONT_SIEMREAP,
            sizePt: SZ,
            color: NAVY,
            align: 'center',
            spaceAfter: 20
          })
        ]
      : []),
    wTacteingDividerParagraph({ color: '000000', sizePt: 22 }),
    ...(welcomeModel.salutationLines || []).map((line) => listItem(line, '➢', BODY_INDENT)),
    ...(openingParaXml ? [openingParaXml] : []),
    ...bgHeadLines.map((ln) =>
      wParagraph(ln, {
        font: FONT_MOUL,
        sizePt: bgHeadPt,
        align: 'left',
        indentLeft: BODY_INDENT,
        spaceBefore: 20,
        lineSpacing: LINE_SP,
        keepNext: isMobileWysiwyg
      })
    ),
    ...(welcomeModel.backgroundParagraphs || []).flatMap((p) =>
      String(p || '').split(/\r?\n/).map((ln) => {
        const { text: cleanP, firstLine } = resolveWordLineIndent(ln, FIRST_LINE, true);
        if (!cleanP.trim()) return wParagraph('', { font: FONT_SIEMREAP, sizePt: bgParaPt, lineSpacing: bgLineSp });
        return wMultiRunParagraph(buildHighlightedRuns(cleanP, [], bgParaPt, FONT_SIEMREAP, false), {
          align: 'both',
          firstLine,
          spaceAfter: 20,
          lineSpacing: bgLineSp
        });
      })
    ),
    ...(welcomeModel.trainedStudentsSummaryLine
      ? [buildTrainedSummaryXml(welcomeModel.trainedStudentsSummaryLine)]
      : []),
    ...(welcomeModel.reportTransitionSalutation
      ? [
          wParagraph(welcomeModel.reportTransitionSalutation, {
            font: FONT_MOUL,
            sizePt: isMobileWysiwyg ? 10.8 : SZ,
            align: 'left',
            indentLeft: BODY_INDENT,
            spaceBefore: 40,
            lineSpacing: LINE_SP,
            keepNext: isMobileWysiwyg
          })
        ]
      : []),
    ...(welcomeModel.reportTransitionIntro ? [bodyPara(welcomeModel.reportTransitionIntro, false)] : []),
    wParagraph(welcomeModel.section1Heading || '១.ស្ថានភាពបុគ្គលិក និងសមណៈសិស្ស/សិស្ស', {
      font: FONT_SIEMREAP,
      sizePt: SZ,
      bold: true,
      align: 'left',
      indentLeft: BODY_INDENT,
      spaceBefore: 40,
      lineSpacing: LINE_SP,
      keepNext: isMobileWysiwyg
    }),
    ...(welcomeModel.staffStatLines || []).map((line) => listItem(line, '✓')),
    ...(welcomeModel.studentStatLines || []).map((line) => listItem(line, '✓')),
    wParagraph(welcomeModel.section2Heading || '២.លទ្ធផលសិក្សា និងស្នាដៃលេចធ្លោ', {
      font: FONT_SIEMREAP,
      sizePt: SZ,
      bold: true,
      align: 'left',
      indentLeft: BODY_INDENT,
      spaceBefore: 40,
      lineSpacing: LINE_SP,
      keepNext: isMobileWysiwyg
    }),
    ...(welcomeModel.achievementLines || []).map((line) => listItem(line, '✓')),
    wParagraph(welcomeModel.section3Heading || '៣.គោលបំណងនៃកម្មវិធីនាថ្ងៃនេះ', {
      font: FONT_SIEMREAP,
      sizePt: SZ,
      bold: true,
      align: 'left',
      indentLeft: BODY_INDENT,
      spaceBefore: 40,
      lineSpacing: LINE_SP,
      keepNext: isMobileWysiwyg
    }),
    ...(welcomeModel.section3Intro
      ? String(welcomeModel.section3Intro)
          .split(/\r?\n/)
          .map((ln) => {
            const cleanLn = preserveWordLineSpaces(ln);
            if (!cleanLn.trim()) return wParagraph('', { font: FONT_SIEMREAP, sizePt: SZ, lineSpacing: LINE_SP });
            return wMultiRunParagraph(buildHighlightedRuns(cleanLn, [], SZ, FONT_SIEMREAP, false), {
              align: 'left',
              indentLeft: BODY_INDENT,
              lineSpacing: LINE_SP
            });
          })
      : []),
    ...(welcomeModel.purposeLines || []).map((line) => listItem(line, '✓')),
    ...(welcomeModel.conclusionParagraphs || []).map((p, idx, arr) =>
      bodyPara(p, false, idx === arr.length - 1 && arr.length > 1 && !/^ {4,}/.test(p) ? BODY_INDENT : 0)
    ),
    ...(welcomeModel.finalThanksLine
      ? [
          wParagraph(welcomeModel.finalThanksLine, {
            font: FONT_MOUL,
            sizePt: SZ,
            italic: true,
            align: 'right',
            spaceBefore: 60,
            lineSpacing: LINE_SP
          })
        ]
      : [])
  ];

  downloadDocxDocument(
    bodyParts.join(''),
    `${welcomeModel.shortFileNameTag || 'របាយការណ៍ស្វាគមន៍'}.docx`,
    logoBytes,
    {
      ...(isMobileWysiwyg ? { embeddedFonts } : { tacteingOdttf }),
      pageSize: { w: 11907, h: 16840 },
      pageMargins,
      headerXml: '',
      headerMedia: null,
      footerXml: ''
    }
  );
}

/**
 * Export Award Ceremony Distribution Report (របាយការណ៍ — តារាងបែងចែកទេយ្យទាន និងទេយ្យវត្ថុ) to Word (.docx)
 * Exact 2-Page A4 Portrait replica: No Logo on header, Page 1 = Staff/Teachers (14), Page 2 = Winners (20) + Non-Winners (60) + Signatures
 */
export async function exportAwardReportToWord(reportModel, options = {}) {
  if (!reportModel) return;
  const isMobileWysiwyg = Boolean(options?.mobileWysiwyg);
  const [tacteingOdttf, embeddedFonts] = await Promise.all([
    isMobileWysiwyg ? Promise.resolve(null) : loadTacteingOdttfBytes(),
    isMobileWysiwyg ? loadMobileEmbeddedFonts(['tacteing', 'moul', 'siemreap']) : Promise.resolve(null)
  ]);

  const pageMargins = { top: 567, right: 567, bottom: 567, left: 567, header: 420, footer: 420 };
  const contentW = 11906 - pageMargins.left - pageMargins.right; // 10772 dxa
  // Proportional to original .docx, widened col 2 slightly so long monastic titles stay on 1 crisp line
  const colWidths = fitColumns([620, 2720, 1420, 3290, 1790, 932], contentW);
  const firstThreeW = colWidths[0] + colWidths[1] + colWidths[2];
  const col2And3W = colWidths[1] + colWidths[2];

  const { header, staffGroups, winnerRows, nonWinners, signatures } = reportModel;

  // 1. Official Header (NO logo per user instruction)
  const leftW = Math.round(contentW * 0.54);
  const rightW = contentW - leftW;
  const headerTableXml = wTable(
    [leftW, rightW],
    [
      `<w:tr>
        ${wCell(
          [
            wParagraph('', { font: FONT_MOUL, sizePt: 8, spaceAfter: 40 }),
            wParagraph(header.ministry, { font: FONT_MOUL, sizePt: 10.5, align: 'center' }),
            wParagraph(header.school, { font: FONT_MOUL, sizePt: 10.5, align: 'center' }),
            ...(header.location ? [wParagraph(header.location, { font: FONT_MOUL, sizePt: 10.5, align: 'center' })] : []),
            wParagraph(header.docNo, { font: FONT_SIEMREAP, sizePt: 10.5, align: 'center' })
          ].join(''),
          { widthDxa: leftW, vAlign: 'top', marginsDxa: ZERO_MARGINS }
        )}
        ${wCell(
          [
            wParagraph('ព្រះរាជាណាចក្រកម្ពុជា', { font: FONT_MOUL, sizePt: 12.5, align: 'center' }),
            wParagraph('ជាតិ  សាសនា  ព្រះមហាក្សត្រ', { font: FONT_MOUL, sizePt: 11.5, align: 'center' }),
            wTacteingDividerParagraph({ color: '000000', sizePt: 26 })
          ].join(''),
          { widthDxa: rightW, vAlign: 'top', marginsDxa: ZERO_MARGINS }
        )}
      </w:tr>`
    ],
    { bordered: false }
  );

  // 2. Centered 3-Line Document Title
  const titleXml = [
    wParagraph(header.titleLine1, { font: FONT_MOUL, sizePt: 12.5, align: 'center', spaceBefore: 60 }),
    wParagraph(header.titleLine2, { font: FONT_MOUL, sizePt: 12, align: 'center' }),
    wParagraph(header.titleLine3, { font: FONT_MOUL, sizePt: 10.5, align: 'center', spaceAfter: 100 })
  ].join('');

  // 3. Page 1 Table: Staff & Teachers (4 Groups + 3-Row Merged Summary)
  const staffRowsXml = [];
  const staffColHeaders = ['ល.រ', 'គោត្តនាម.នាម', 'តួនាទី', 'ទេយ្យវត្ថុដែលត្រូវទទួលបាន', 'ចំនួនបច្ច័យ', 'ផ្សេងៗ'];

  staffGroups.forEach((grp, gIdx) => {
    staffRowsXml.push(
      `<w:tr>${wCell(
        wParagraph(grp.title, { font: FONT_MOUL, sizePt: 11, align: 'center' }),
        { widthDxa: contentW, gridSpan: 6 }
      )}</w:tr>`
    );
    if (gIdx === 0) {
      staffRowsXml.push(
        `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${staffColHeaders
          .map((h, i) => wCell(wParagraph(h, { font: FONT_MOUL, sizePt: 10, align: 'center' }), { widthDxa: colWidths[i] }))
          .join('')}</w:tr>`
      );
    }
    (grp.rows || []).forEach((r) => {
      const { prefix, personal } = splitStaffDisplayName(r.name);
      const namePt = String(r.name || '').length > 26 ? 9.5 : 10.5;
      const namePara = prefix
        ? wMultiRunParagraph(
            [
              { text: `${prefix} `, font: FONT_SIEMREAP, sizePt: namePt, bold: false },
              { text: personal, font: FONT_SIEMREAP, sizePt: namePt, bold: true }
            ],
            { align: 'left' }
          )
        : wParagraph(personal, { font: FONT_SIEMREAP, sizePt: namePt, bold: true, align: 'left' });

      const rolePt = String(r.role || '').length > 12 ? 9.5 : 10.5;
      staffRowsXml.push(
        `<w:tr>
          ${wCell(wParagraph(r.noText, { font: FONT_SIEMREAP, sizePt: 10.5, align: 'center' }), { widthDxa: colWidths[0] })}
          ${wCell(namePara, { widthDxa: colWidths[1] })}
          ${wCell(wParagraph(r.role, { font: FONT_SIEMREAP, sizePt: rolePt, align: 'center' }), { widthDxa: colWidths[2] })}
          ${wCell(wParagraph(r.items, { font: FONT_SIEMREAP, sizePt: 10.5, align: 'center' }), { widthDxa: colWidths[3] })}
          ${wCell(wParagraph(r.amountText, { font: FONT_SIEMREAP, sizePt: 10.5, align: 'right' }), { widthDxa: colWidths[4] })}
          ${wCell(wParagraph(r.note, { font: FONT_SIEMREAP, sizePt: 10, align: 'center' }), { widthDxa: colWidths[5] })}
        </w:tr>`
      );
    });
  });

  const staffSumLines = reportModel.staffSummaryLines || ['—'];
  staffSumLines.forEach((line, sIdx) => {
    const vm = sIdx === 0 ? 'restart' : 'continue';
    staffRowsXml.push(
      `<w:tr>
        ${wCell(
          wParagraph(sIdx === 0 ? reportModel.staffTotalLabel : '', { font: FONT_SIEMREAP, sizePt: 10.5, bold: true, align: 'center' }),
          { widthDxa: firstThreeW, gridSpan: 3, vMerge: vm }
        )}
        ${wCell(wParagraph(line, { font: FONT_SIEMREAP, sizePt: 10.5, bold: true, align: 'left' }), { widthDxa: colWidths[3] })}
        ${wCell(
          wParagraph(sIdx === 0 ? reportModel.staffMoneyTotalText : '', { font: FONT_SIEMREAP, sizePt: 10.5, bold: true, align: 'right' }),
          { widthDxa: colWidths[4], vMerge: vm }
        )}
        ${wCell(wParagraph('', { font: FONT_SIEMREAP, sizePt: 10 }), { widthDxa: colWidths[5] })}
      </w:tr>`
    );
  });

  const staffTableXml = wTable(colWidths, staffRowsXml, { bordered: true });

  // Clean Page Break so Winners Table + 7-row summary + Non-Winners + Signatures sit intact on Page 2
  const pageBreakXml = '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';

  // 4. Page 2 Table: Winners (Ranks 1-5) + Non-Winners
  const studentRowsXml = [];
  studentRowsXml.push(
    `<w:tr>${wCell(
      wParagraph(reportModel.winnersSectionTitle, { font: FONT_MOUL, sizePt: 11, align: 'center' }),
      { widthDxa: contentW, gridSpan: 6 }
    )}</w:tr>`
  );
  const winnerHeaders = ['ល.រ', 'គោត្តនាម.នាម', 'ចំនួន', 'ទេយ្យវត្ថុដែលត្រូវទទួលបាន', 'ចំនួនបច្ច័យ', 'ផ្សេងៗ'];
  studentRowsXml.push(
    `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${winnerHeaders
      .map((h, i) => wCell(wParagraph(h, { font: FONT_MOUL, sizePt: 10, align: 'center' }), { widthDxa: colWidths[i] }))
      .join('')}</w:tr>`
  );

  winnerRows.forEach((w) => {
    studentRowsXml.push(
      `<w:tr>
        ${wCell(wParagraph(w.noText, { font: FONT_SIEMREAP, sizePt: 10.5, align: 'center' }), { widthDxa: colWidths[0] })}
        ${wCell(wParagraph(w.label, { font: FONT_SIEMREAP, sizePt: 10.5, align: 'center' }), { widthDxa: colWidths[1] })}
        ${wCell(wParagraph(w.countDisplay, { font: FONT_SIEMREAP, sizePt: 10.5, align: 'center' }), { widthDxa: colWidths[2] })}
        ${wCell(wParagraph(w.items, { font: FONT_SIEMREAP, sizePt: 10, align: 'center' }), { widthDxa: colWidths[3] })}
        ${wCell(wParagraph(w.amountPerStudentText, { font: FONT_SIEMREAP, sizePt: 10.5, align: 'right' }), { widthDxa: colWidths[4] })}
        ${wCell(wParagraph(w.note, { font: FONT_SIEMREAP, sizePt: 10, align: 'center' }), { widthDxa: colWidths[5] })}
      </w:tr>`
    );
  });

  const winSumLines = reportModel.winnerSummaryLines || ['—'];
  winSumLines.forEach((line, sIdx) => {
    const vm = sIdx === 0 ? 'restart' : 'continue';
    studentRowsXml.push(
      `<w:tr>
        ${wCell(
          wParagraph(sIdx === 0 ? reportModel.winnersTotalLabel : '', { font: FONT_SIEMREAP, sizePt: 10.5, bold: true, align: 'center' }),
          { widthDxa: firstThreeW, gridSpan: 3, vMerge: vm }
        )}
        ${wCell(wParagraph(line, { font: FONT_SIEMREAP, sizePt: 10.5, bold: true, align: 'left' }), { widthDxa: colWidths[3] })}
        ${wCell(
          wParagraph(sIdx === 0 ? reportModel.winnersMoneyTotalText : '', { font: FONT_SIEMREAP, sizePt: 10.5, bold: true, align: 'right' }),
          { widthDxa: colWidths[4], vMerge: vm }
        )}
        ${wCell(wParagraph('', { font: FONT_SIEMREAP, sizePt: 10 }), { widthDxa: colWidths[5], vMerge: vm })}
      </w:tr>`
    );
  });

  // Non-Winners rows appended seamlessly inside the same student table
  studentRowsXml.push(
    `<w:tr>${wCell(
      wParagraph(nonWinners.sectionTitle, { font: FONT_MOUL, sizePt: 11, align: 'center' }),
      { widthDxa: contentW, gridSpan: 6 }
    )}</w:tr>`
  );
  studentRowsXml.push(
    `<w:tr>
      ${wCell(wParagraph(reportModel.useKhmerNumerals ? '១' : '1', { font: FONT_SIEMREAP, sizePt: 10.5, align: 'center' }), { widthDxa: colWidths[0] })}
      ${wCell(wParagraph(nonWinners.rowLabel, { font: FONT_SIEMREAP, sizePt: 10.5, align: 'left' }), { widthDxa: col2And3W, gridSpan: 2 })}
      ${wCell(wParagraph(nonWinners.itemsPerStudent, { font: FONT_SIEMREAP, sizePt: 10.5, align: 'center' }), { widthDxa: colWidths[3] })}
      ${wCell(wParagraph('', { font: FONT_SIEMREAP, sizePt: 10.5 }), { widthDxa: colWidths[4] })}
      ${wCell(wParagraph(nonWinners.note, { font: FONT_SIEMREAP, sizePt: 10, align: 'center' }), { widthDxa: colWidths[5] })}
    </w:tr>`
  );
  studentRowsXml.push(
    `<w:tr>
      ${wCell(wParagraph(nonWinners.summaryLabel, { font: FONT_SIEMREAP, sizePt: 10, bold: true, align: 'center' }), { widthDxa: firstThreeW, gridSpan: 3 })}
      ${wCell(wParagraph(nonWinners.summaryItemsText, { font: FONT_SIEMREAP, sizePt: 10.5, bold: true, align: 'center' }), { widthDxa: colWidths[3] })}
      ${wCell(wParagraph('', { font: FONT_SIEMREAP, sizePt: 10.5 }), { widthDxa: colWidths[4] })}
      ${wCell(wParagraph('', { font: FONT_SIEMREAP, sizePt: 10.5 }), { widthDxa: colWidths[5] })}
    </w:tr>`
  );

  const studentTableXml = wTable(colWidths, studentRowsXml, { bordered: true });

  // 5. Signatures Block (Right Reporter higher, Left Director lower)
  const sigHalfW = Math.round(contentW / 2);
  const sigTableXml = wTable(
    [sigHalfW, contentW - sigHalfW],
    [
      `<w:tr>
        ${wCell(
          [
            wParagraph('', { sizePt: 10, spaceAfter: 160 }),
            wParagraph(signatures.directorSeenLine, { font: FONT_MOUL, sizePt: 10, align: 'center' }),
            wParagraph(signatures.directorLunarDate, { font: FONT_SIEMREAP, sizePt: 10.5, align: 'center' }),
            wParagraph(signatures.directorSolarDate, { font: FONT_SIEMREAP, sizePt: 10.5, align: 'center' }),
            wParagraph(signatures.directorTitle, { font: FONT_MOUL, sizePt: 11, align: 'center', spaceBefore: 60 })
          ].join(''),
          { widthDxa: sigHalfW, vAlign: 'top', marginsDxa: ZERO_MARGINS }
        )}
        ${wCell(
          [
            wParagraph(signatures.reporterLunarDate, { font: FONT_SIEMREAP, sizePt: 10.5, align: 'center' }),
            wParagraph(signatures.reporterSolarDate, { font: FONT_SIEMREAP, sizePt: 10.5, align: 'center' }),
            wParagraph(signatures.reporterTitle, { font: FONT_MOUL, sizePt: 11, align: 'center', spaceBefore: 60 })
          ].join(''),
          { widthDxa: contentW - sigHalfW, vAlign: 'top', marginsDxa: ZERO_MARGINS }
        )}
      </w:tr>`
    ],
    { bordered: false }
  );

  const bodyXml = [
    headerTableXml,
    titleXml,
    staffTableXml,
    pageBreakXml,
    studentTableXml,
    wParagraph('', { sizePt: 6, spaceAfter: 100 }),
    sigTableXml
  ].join('');

  downloadDocxDocument(
    bodyXml,
    `${reportModel.shortFileNameTag || 'របាយការណ៍បែងចែកទេយ្យទាន'}.docx`,
    null,
    {
      ...(isMobileWysiwyg ? { embeddedFonts } : { tacteingOdttf }),
      pageMargins
    }
  );
}

/**
 * Export Award Ceremony Finance Table (តារាងចំណូល-ចំណាយ កម្មវិធីចែកបណ្ណសរសើរ) to Word (.docx)
 * Exact 1-Page A4 Portrait replica: Red seal logo on left + centered Kingdom/Motto + unified 6-col table + signatures
 */
export async function exportAwardFinanceToWord(financeModel, options = {}) {
  if (!financeModel) return;
  const isMobileWysiwyg = Boolean(options?.mobileWysiwyg);
  const [redLogoBytes, fallbackLogoBytes, tacteingOdttf, embeddedFonts] = await Promise.all([
    loadPublicAssetBytes('/logo-red.png'),
    loadOfficialLogoBytes(),
    isMobileWysiwyg ? Promise.resolve(null) : loadTacteingOdttfBytes(),
    isMobileWysiwyg ? loadMobileEmbeddedFonts(['tacteing', 'moul', 'siemreap']) : Promise.resolve(null)
  ]);
  const logoBytes = redLogoBytes && redLogoBytes.length > 0 ? redLogoBytes : fallbackLogoBytes;
  const hasLogo = Boolean(logoBytes && logoBytes.length > 0);

  const pageMargins = { top: 520, right: 480, bottom: 480, left: 520, header: 400, footer: 400 };
  const contentW = 11906 - pageMargins.left - pageMargins.right; // 10906 dxa
  // Exact column widths matching source .docx [806, 3300, 1379, 1534, 2210, 1675]
  const colWidths = fitColumns([806, 3300, 1379, 1534, 2210, 1675], contentW);
  const donorSpanW = colWidths[1] + colWidths[2];
  const amtSpanW = colWidths[3] + colWidths[4];
  const incTotalSpanW = colWidths[0] + colWidths[1] + colWidths[2];
  const expTotalSpanW = colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3];

  const { header, incomeRows, expenseRows, signatures } = financeModel;

  // 1. Header: 3-column top band so Red Logo sits cleanly on left beside centered Kingdom/Motto (matches screen A4 1:1 & saves vertical space!)
  const sideColW = 3650;
  const midColW = contentW - sideColW * 2;
  const headerBandXml = wTable(
    [sideColW, midColW, sideColW],
    [
      `<w:tr>
        ${wCell(
          [
            ...(hasLogo ? [wLogoParagraph(450000, { heightEmu: 540000, align: 'center' })] : [wParagraph('', { sizePt: 10, spaceAfter: 180 })]),
            wParagraph(header.ministry, { font: FONT_MOUL, sizePt: 9.4, align: 'center' }),
            wParagraph(header.school, { font: FONT_MOUL, sizePt: 9.4, align: 'center' }),
            wParagraph(header.location, { font: FONT_MOUL, sizePt: 9.4, align: 'center' })
          ].join(''),
          { widthDxa: sideColW, vAlign: 'top', marginsDxa: ZERO_MARGINS }
        )}
        ${wCell(
          [
            wParagraph('ព្រះរាជាណាចក្រកម្ពុជា', { font: FONT_MOUL, sizePt: 12.2, align: 'center' }),
            wParagraph('ជាតិ  សាសនា  ព្រះមហាក្សត្រ', { font: FONT_MOUL, sizePt: 11, align: 'center' }),
            wTacteingDividerParagraph({ color: '000000', sizePt: 22 })
          ].join(''),
          { widthDxa: midColW, vAlign: 'top', marginsDxa: ZERO_MARGINS }
        )}
        ${wCell(wParagraph('', { sizePt: 9 }), { widthDxa: sideColW, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
      </w:tr>`
    ],
    { bordered: false }
  );

  // 2. Centered 3-Line Title
  const titleXml = [
    wParagraph(header.titleLine1, { font: FONT_MOUL, sizePt: 12.5, align: 'center', spaceBefore: 20 }),
    wParagraph(header.titleLine2, { font: FONT_MOUL, sizePt: 12, align: 'center' }),
    wParagraph(header.titleLine3, { font: FONT_MOUL, sizePt: 11, align: 'center', spaceAfter: 80 })
  ].join('');

  // 3. Unified 6-Column Table: ចំណូល + ចំណាយ
  const rowsXml = [];

  // Section 1: ចំណូល
  rowsXml.push(
    `<w:tr>${wCell(wParagraph('ចំណូល', { font: FONT_MOUL, sizePt: 11.5, align: 'center' }), { widthDxa: contentW, gridSpan: 6 })}</w:tr>`
  );
  rowsXml.push(
    `<w:tr>
      ${wCell(wParagraph('ល.រ', { font: FONT_MOUL, sizePt: 10, align: 'center' }), { widthDxa: colWidths[0] })}
      ${wCell(wParagraph('នាមសប្បុរសជនចូលរួម', { font: FONT_MOUL, sizePt: 10, align: 'center' }), { widthDxa: donorSpanW, gridSpan: 2 })}
      ${wCell(wParagraph('ចំនួនថវិកា', { font: FONT_MOUL, sizePt: 10, align: 'center' }), { widthDxa: amtSpanW, gridSpan: 2 })}
      ${wCell(wParagraph('ផ្សេងៗ', { font: FONT_MOUL, sizePt: 10, align: 'center' }), { widthDxa: colWidths[5] })}
    </w:tr>`
  );

  incomeRows.forEach((item) => {
    const donorPt = String(item.donor || '').length > 40 ? 9.5 : 10.5;
    rowsXml.push(
      `<w:tr>
        ${wCell(wParagraph(item.noText, { font: FONT_SIEMREAP, sizePt: 10.5, align: 'center' }), { widthDxa: colWidths[0] })}
        ${wCell(wParagraph(item.donor, { font: FONT_SIEMREAP, sizePt: donorPt, align: 'left' }), { widthDxa: donorSpanW, gridSpan: 2 })}
        ${wCell(wParagraph(item.displayAmount, { font: FONT_SIEMREAP, sizePt: 10.5, align: 'right' }), { widthDxa: amtSpanW, gridSpan: 2 })}
        ${wCell(wParagraph(item.note, { font: FONT_SIEMREAP, sizePt: 10, align: 'center' }), { widthDxa: colWidths[5] })}
      </w:tr>`
    );
  });

  rowsXml.push(
    `<w:tr>
      ${wCell(wParagraph('សរុប', { font: FONT_SIEMREAP, sizePt: 11, bold: true, align: 'center' }), { widthDxa: incTotalSpanW, gridSpan: 3 })}
      ${wCell(wParagraph(financeModel.incomeTotalText, { font: FONT_SIEMREAP, sizePt: 11, bold: true, underline: 'single', align: 'right' }), { widthDxa: amtSpanW, gridSpan: 2 })}
      ${wCell(
        wParagraph(financeModel.incomeInKindSummary, {
          font: FONT_SIEMREAP,
          sizePt: 10.5,
          bold: true,
          underline: financeModel.incomeInKindSummary ? 'single' : false,
          align: 'right'
        }),
        { widthDxa: colWidths[5] }
      )}
    </w:tr>`
  );

  // Section 2: ចំណាយ
  rowsXml.push(
    `<w:tr>${wCell(wParagraph('ចំណាយ', { font: FONT_MOUL, sizePt: 11.5, align: 'center' }), { widthDxa: contentW, gridSpan: 6 })}</w:tr>`
  );
  const expHeaders = ['ល.រ', 'បរិយាយឈ្មោះទំនិញ', 'ចំនួន', 'តម្លៃរាយ', 'តម្លៃសរុប', 'ផ្សេងៗ'];
  rowsXml.push(
    `<w:tr>${expHeaders
      .map((h, i) => wCell(wParagraph(h, { font: FONT_MOUL, sizePt: 10, align: 'center' }), { widthDxa: colWidths[i] }))
      .join('')}</w:tr>`
  );

  expenseRows.forEach((item) => {
    const descPt = String(item.desc || '').length > 32 ? 9.5 : 10.5;
    rowsXml.push(
      `<w:tr>
        ${wCell(wParagraph(item.noText, { font: FONT_SIEMREAP, sizePt: 10.5, align: 'center' }), { widthDxa: colWidths[0] })}
        ${wCell(wParagraph(item.desc, { font: FONT_SIEMREAP, sizePt: descPt, align: 'left' }), { widthDxa: colWidths[1] })}
        ${wCell(wParagraph(item.qty, { font: FONT_SIEMREAP, sizePt: 10, align: 'center' }), { widthDxa: colWidths[2] })}
        ${wCell(wParagraph(item.unitPriceText, { font: FONT_SIEMREAP, sizePt: 10, align: 'right' }), { widthDxa: colWidths[3] })}
        ${wCell(wParagraph(item.displayTotal, { font: FONT_SIEMREAP, sizePt: 10.5, align: 'right' }), { widthDxa: colWidths[4] })}
        ${wCell(wParagraph(item.note, { font: FONT_SIEMREAP, sizePt: 10, align: 'center' }), { widthDxa: colWidths[5] })}
      </w:tr>`
    );
  });

  rowsXml.push(
    `<w:tr>
      ${wCell(wParagraph('សរុប', { font: FONT_SIEMREAP, sizePt: 11, bold: true, align: 'center' }), { widthDxa: expTotalSpanW, gridSpan: 4 })}
      ${wCell(wParagraph(financeModel.expenseTotalText, { font: FONT_SIEMREAP, sizePt: 11, bold: true, underline: 'single', align: 'right' }), { widthDxa: colWidths[4] })}
      ${wCell(
        wParagraph(financeModel.expenseInKindSummary, {
          font: FONT_SIEMREAP,
          sizePt: 10.5,
          bold: true,
          underline: financeModel.expenseInKindSummary ? 'single' : false,
          align: 'right'
        }),
        { widthDxa: colWidths[5] }
      )}
    </w:tr>`
  );

  // Balance Row (សមតុល្យ = ចំណូល − ចំណាយ, red with '-' when expenses exceed ceremony income)
  const balColor = financeModel.isDeficit ? 'B91C1C' : '000000';
  rowsXml.push(
    `<w:tr>
      ${wCell(wParagraph('សមតុល្យ', { font: FONT_SIEMREAP, sizePt: 11, bold: true, color: balColor, align: 'center' }), { widthDxa: expTotalSpanW, gridSpan: 4 })}
      ${wCell(wParagraph(financeModel.balanceText, { font: FONT_SIEMREAP, sizePt: 11, bold: true, underline: 'double', color: balColor, align: 'right' }), { widthDxa: colWidths[4] })}
      ${wCell(wParagraph(financeModel.isDeficit ? 'លើសខ្ទង់' : '', { font: FONT_SIEMREAP, sizePt: 10, bold: true, color: balColor, align: 'center' }), { widthDxa: colWidths[5] })}
    </w:tr>`
  );

  const mainTableXml = wTable(colWidths, rowsXml, { bordered: true });

  // 4. Signatures Block
  const sigHalfW = Math.round(contentW / 2);
  const sigTableXml = wTable(
    [sigHalfW, contentW - sigHalfW],
    [
      `<w:tr>
        ${wCell(
          [
            wParagraph(signatures.directorSeenLine, { font: FONT_MOUL, sizePt: 10, align: 'center' }),
            wParagraph(signatures.directorLunarDate, { font: FONT_SIEMREAP, sizePt: 10.5, align: 'center' }),
            wParagraph(signatures.directorSolarDate, { font: FONT_SIEMREAP, sizePt: 10.5, align: 'center' }),
            wParagraph(signatures.directorTitle, { font: FONT_MOUL, sizePt: 11, align: 'center', spaceBefore: 40 })
          ].join(''),
          { widthDxa: sigHalfW, vAlign: 'top', marginsDxa: ZERO_MARGINS }
        )}
        ${wCell(
          [
            wParagraph(signatures.reporterLunarDate, { font: FONT_SIEMREAP, sizePt: 10.5, align: 'center' }),
            wParagraph(signatures.reporterSolarDate, { font: FONT_SIEMREAP, sizePt: 10.5, align: 'center' }),
            wParagraph(signatures.reporterTitle, { font: FONT_MOUL, sizePt: 11, align: 'center', spaceBefore: 40 })
          ].join(''),
          { widthDxa: contentW - sigHalfW, vAlign: 'top', marginsDxa: ZERO_MARGINS }
        )}
      </w:tr>`
    ],
    { bordered: false }
  );

  const bodyXml = [
    headerBandXml,
    titleXml,
    mainTableXml,
    wParagraph('', { sizePt: 5, spaceAfter: 60 }),
    sigTableXml
  ].join('');

  downloadDocxDocument(
    bodyXml,
    `${financeModel.shortFileNameTag || 'ចំណូលចំណាយចែកបណ្ណសរសើរ'}.docx`,
    logoBytes,
    {
      ...(isMobileWysiwyg ? { embeddedFonts } : { tacteingOdttf }),
      pageMargins
    }
  );
}

/**
 * Export Exam Application Document (ដាក់ពាក្យប្រឡង ធម្មវិន័យ ថ្នាក់ត្រី-ទោ-ឯក / សង្ខេប / ចំណូល) to Word (.docx)
 * - tri | tho | ek | fee: A4 Portrait (11906 x 16838 dxa)
 * - summary: A4 Landscape (16838 x 11906 dxa)
 */
function buildExamSubTabSection(examModel, tabKey) {
  const isClassTab = tabKey === 'tri' || tabKey === 'tho' || tabKey === 'ek';
  const isLandscape = tabKey === 'summary';
  const pageSize = isLandscape ? { w: 16838, h: 11906, orient: 'landscape' } : { w: 11906, h: 16838 };
  const pageMargins = isClassTab
    ? { top: 680, right: 560, bottom: 680, left: 560, header: 360, footer: 360 }
    : { top: 680, right: 620, bottom: 680, left: 620, header: 360, footer: 360 };
  const contentW = pageSize.w - pageMargins.left - pageMargins.right;

  const { header, classes, summary, feeIncome, signatures } = examModel;

  // 1. Official Dual-Column Letterhead
  const leftW = Math.round(contentW * (isLandscape ? 0.42 : 0.48));
  const rightW = contentW - leftW;
  const headerBandXml = wTable(
    [leftW, rightW],
    [
      `<w:tr>
        ${wCell(
          [
            wParagraph('', { sizePt: 8, spaceAfter: 60 }),
            wParagraph(header.ministry, { font: FONT_MOUL, sizePt: isLandscape ? 10.5 : 10, align: 'center' }),
            wParagraph(header.department, { font: FONT_MOUL, sizePt: isLandscape ? 10.2 : 9.8, align: 'center' }),
            wParagraph(header.provinceLine, { font: FONT_MOUL, sizePt: isLandscape ? 10 : 9.8, align: 'center' })
          ].join(''),
          { widthDxa: leftW, vAlign: 'top', marginsDxa: ZERO_MARGINS }
        )}
        ${wCell(
          [
            wParagraph('ព្រះរាជាណាចក្រកម្ពុជា', { font: FONT_MOUL, sizePt: isLandscape ? 11.5 : 11, align: 'center' }),
            wParagraph('ជាតិ  សាសនា  ព្រះមហាក្សត្រ', { font: FONT_MOUL, sizePt: isLandscape ? 10.5 : 10, align: 'center' }),
            wTacteingDividerParagraph({ sizePt: 26 })
          ].join(''),
          { widthDxa: rightW, vAlign: 'top', marginsDxa: ZERO_MARGINS }
        )}
      </w:tr>`
    ],
    { bordered: false }
  );

  // 2. Signatures Block (for Class Rosters: approverSeenLine uses SIEMREAP matching source Excel)
  const sigHalfW = Math.round(contentW / 2);
  const sigTableXml = wTable(
    [sigHalfW, contentW - sigHalfW],
    [
      `<w:tr>
        ${wCell(
          [
            wParagraph('', { sizePt: 8, spaceAfter: 100 }),
            wParagraph(signatures.approverSeenLine, { font: FONT_SIEMREAP, sizePt: 10, align: 'center' }),
            wParagraph(signatures.approverLunarDate, { font: FONT_SIEMREAP, sizePt: 10, align: 'center' }),
            wParagraph(signatures.approverSolarDate, { font: FONT_SIEMREAP, sizePt: 10, align: 'center' }),
            wParagraph(signatures.approverTitle, { font: FONT_MOUL, sizePt: 10.5, align: 'center', spaceBefore: 40 })
          ].join(''),
          { widthDxa: sigHalfW, vAlign: 'top', marginsDxa: ZERO_MARGINS }
        )}
        ${wCell(
          [
            wParagraph(signatures.preparerLunarDate, { font: FONT_SIEMREAP, sizePt: 10, align: 'center' }),
            wParagraph(signatures.preparerSolarDate, { font: FONT_SIEMREAP, sizePt: 10, align: 'center' }),
            wParagraph(signatures.preparerTitle, { font: FONT_MOUL, sizePt: 10.5, align: 'center', spaceBefore: 40 })
          ].join(''),
          { widthDxa: contentW - sigHalfW, vAlign: 'top', marginsDxa: ZERO_MARGINS }
        )}
      </w:tr>`
    ],
    { bordered: false }
  );

  let middleXml = '';
  let fileLabel = 'បញ្ជីប្រឡងធម្មវិន័យ';
  let customHeaderXml = headerBandXml;
  let customSigXml = sigTableXml;

  if (isClassTab) {
    const cls = classes[tabKey];
    fileLabel = `បញ្ជីឈ្មោះប្រឡងធម្មវិន័យ_${cls.label}_${examModel.year}`;
    const colWidths = fitColumns([36, 138, 64, 45, 78, 64, 48, 102, 93, 88, 87, 93, 64], contentW);
    const dobSpanW = colWidths[3] + colWidths[4] + colWidths[5];
    const locSpanW = colWidths[8] + colWidths[9] + colWidths[10] + colWidths[11];
    const rosterMar = { top: 34, bottom: 34, left: 20, right: 20 };

    const subHeaderBand = wTable(
      [Math.round(contentW / 2), contentW - Math.round(contentW / 2)],
      [
        `<w:tr>
          ${wCell(wParagraph('', { font: FONT_MOUL, sizePt: 10, align: 'left' }), { widthDxa: Math.round(contentW / 2), marginsDxa: ZERO_MARGINS })}
          ${wCell(wParagraph(cls.label, { font: FONT_MOUL, sizePt: 10.5, align: 'right' }), { widthDxa: contentW - Math.round(contentW / 2), marginsDxa: ZERO_MARGINS })}
        </w:tr>`
      ],
      { bordered: false }
    );

    const headerRow1 = `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>
      ${wCell(wParagraph('ល.រ', { font: FONT_MOUL, sizePt: 8.6, align: 'center' }), { widthDxa: colWidths[0], vMerge: 'restart', marginsDxa: rosterMar })}
      ${wCell(wParagraph('គោត្តនាម-នាម', { font: FONT_MOUL, sizePt: 8.6, align: 'center' }), { widthDxa: colWidths[1], vMerge: 'restart', marginsDxa: rosterMar })}
      ${wCell(wParagraph('ភេទ', { font: FONT_MOUL, sizePt: 8.6, align: 'center' }), { widthDxa: colWidths[2], vMerge: 'restart', marginsDxa: rosterMar })}
      ${wCell(wParagraph('ថ្ងៃខែឆ្នាំកំណើត', { font: FONT_MOUL, sizePt: 8.6, align: 'center' }), { widthDxa: dobSpanW, gridSpan: 3, marginsDxa: rosterMar })}
      ${wCell(wParagraph('វស្សា', { font: FONT_MOUL, sizePt: 8.6, align: 'center' }), { widthDxa: colWidths[6], vMerge: 'restart', marginsDxa: rosterMar })}
      ${wCell(wParagraph('នាមបញ្ញត្តិ', { font: FONT_MOUL, sizePt: 8.6, align: 'center' }), { widthDxa: colWidths[7], vMerge: 'restart', marginsDxa: rosterMar })}
      ${wCell(wParagraph('ទីតាំងសាលាស្ថិតនៅ', { font: FONT_MOUL, sizePt: 8.6, align: 'center' }), { widthDxa: locSpanW, gridSpan: 4, marginsDxa: rosterMar })}
      ${wCell(wParagraph('ផ្សេងៗ', { font: FONT_MOUL, sizePt: 8.6, align: 'center' }), { widthDxa: colWidths[12], vMerge: 'restart', marginsDxa: rosterMar })}
    </w:tr>`;

    const headerRow2 = `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>
      ${wCell(wParagraph('', { sizePt: 7.5 }), { widthDxa: colWidths[0], vMerge: 'continue', marginsDxa: rosterMar })}
      ${wCell(wParagraph('', { sizePt: 7.5 }), { widthDxa: colWidths[1], vMerge: 'continue', marginsDxa: rosterMar })}
      ${wCell(wParagraph('', { sizePt: 7.5 }), { widthDxa: colWidths[2], vMerge: 'continue', marginsDxa: rosterMar })}
      ${wCell(wParagraph('ថ្ងៃ', { font: FONT_MOUL, sizePt: 8.0, align: 'center' }), { widthDxa: colWidths[3], marginsDxa: rosterMar })}
      ${wCell(wParagraph('ខែ', { font: FONT_MOUL, sizePt: 8.0, align: 'center' }), { widthDxa: colWidths[4], marginsDxa: rosterMar })}
      ${wCell(wParagraph('ឆ្នាំ', { font: FONT_MOUL, sizePt: 8.0, align: 'center' }), { widthDxa: colWidths[5], marginsDxa: rosterMar })}
      ${wCell(wParagraph('', { sizePt: 7.5 }), { widthDxa: colWidths[6], vMerge: 'continue', marginsDxa: rosterMar })}
      ${wCell(wParagraph('', { sizePt: 7.5 }), { widthDxa: colWidths[7], vMerge: 'continue', marginsDxa: rosterMar })}
      ${wCell(wParagraph('វត្ត', { font: FONT_MOUL, sizePt: 8.0, align: 'center' }), { widthDxa: colWidths[8], marginsDxa: rosterMar })}
      ${wCell(wParagraph('ឃុំ/សង្កាត់', { font: FONT_MOUL, sizePt: 8.0, align: 'center' }), { widthDxa: colWidths[9], marginsDxa: rosterMar })}
      ${wCell(wParagraph('ក្រុង/ស្រុក', { font: FONT_MOUL, sizePt: 8.0, align: 'center' }), { widthDxa: colWidths[10], marginsDxa: rosterMar })}
      ${wCell(wParagraph('រាជធានី/ខេត្ត', { font: FONT_MOUL, sizePt: 8.0, align: 'center' }), { widthDxa: colWidths[11], marginsDxa: rosterMar })}
      ${wCell(wParagraph('', { sizePt: 7.5 }), { widthDxa: colWidths[12], vMerge: 'continue', marginsDxa: rosterMar })}
    </w:tr>`;

    const dataRowsXml = cls.rows.map((r) => `<w:tr><w:trPr><w:trHeight w:val="390" w:hRule="atLeast"/></w:trPr>
      ${wCell(wParagraph(r.noText, { font: FONT_SIEMREAP, sizePt: 9.2, align: 'center' }), { widthDxa: colWidths[0], marginsDxa: rosterMar })}
      ${wCell(wParagraph(r.name, { font: FONT_SIEMREAP, sizePt: 9.2, align: 'left' }), { widthDxa: colWidths[1], marginsDxa: rosterMar })}
      ${wCell(wParagraph(r.gender, { font: FONT_SIEMREAP, sizePt: 9.2, align: 'center' }), { widthDxa: colWidths[2], marginsDxa: rosterMar })}
      ${wCell(wParagraph(r.birthDayText, { font: FONT_SIEMREAP, sizePt: 9.2, align: 'center' }), { widthDxa: colWidths[3], marginsDxa: rosterMar })}
      ${wCell(wParagraph(r.birthMonth, { font: FONT_SIEMREAP, sizePt: 9.2, align: 'center' }), { widthDxa: colWidths[4], marginsDxa: rosterMar })}
      ${wCell(wParagraph(r.birthYearText, { font: FONT_SIEMREAP, sizePt: 9.2, align: 'center' }), { widthDxa: colWidths[5], marginsDxa: rosterMar })}
      ${wCell(wParagraph(r.vassaText, { font: FONT_SIEMREAP, sizePt: 9.2, align: 'center' }), { widthDxa: colWidths[6], marginsDxa: rosterMar })}
      ${wCell(wParagraph(r.monkTitle, { font: FONT_SIEMREAP, sizePt: 9.0, align: 'left' }), { widthDxa: colWidths[7], marginsDxa: rosterMar })}
      ${wCell(wParagraph(r.pagoda, { font: FONT_SIEMREAP, sizePt: 9.0, align: 'center' }), { widthDxa: colWidths[8], marginsDxa: rosterMar })}
      ${wCell(wParagraph(r.commune, { font: FONT_SIEMREAP, sizePt: 9.0, align: 'center' }), { widthDxa: colWidths[9], marginsDxa: rosterMar })}
      ${wCell(wParagraph(r.district, { font: FONT_SIEMREAP, sizePt: 9.0, align: 'center' }), { widthDxa: colWidths[10], marginsDxa: rosterMar })}
      ${wCell(wParagraph(r.province, { font: FONT_SIEMREAP, sizePt: 9.0, align: 'center' }), { widthDxa: colWidths[11], marginsDxa: rosterMar })}
      ${wCell(wParagraph(r.note, { font: FONT_SIEMREAP, sizePt: 9.0, align: 'center' }), { widthDxa: colWidths[12], marginsDxa: rosterMar })}
    </w:tr>`);

    middleXml = [
      wParagraph(header.docTitle, { font: FONT_MOUL, sizePt: 10.5, align: 'center', spaceBefore: 40 }),
      wParagraph(header.academicYearLine, { font: FONT_MOUL, sizePt: 10, align: 'center', spaceAfter: 60 }),
      subHeaderBand,
      wParagraph('', { sizePt: 4, spaceAfter: 20 }),
      wTable(colWidths, [headerRow1, headerRow2, ...dataRowsXml], { bordered: true }),
      wParagraph(
        `សរុបបេក្ខជន${cls.label}៖ ${cls.counts.totalText} អង្គ/នាក់ (បព្វជិត ${cls.counts.monkText} អង្គ • ប្រុស ${cls.counts.maleText} នាក់ • ស្រី ${cls.counts.femaleText} នាក់)`,
        { font: FONT_SIEMREAP, sizePt: 9.5, bold: true, align: 'left', spaceBefore: 80 }
      )
    ].join('');
  } else if (tabKey === 'summary') {
    // Matches source Excel (តារាងសង្ខេប២០២៦): clean summary without extra letterhead or signatures
    fileLabel = `តារាងសង្ខេបបេក្ខជនប្រឡងធម្មវិន័យ_${examModel.year}`;
    customHeaderXml = '';
    customSigXml = '';
    const colWidths = fitColumns([7, 19, 12, 11, 11, 13, 13, 14], contentW);
    const genderSpanW = colWidths[2] + colWidths[3] + colWidths[4];
    const totalSpanW = colWidths[5] + colWidths[6];

    const h1 = `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>
      ${wCell(wParagraph('ល.រ', { font: FONT_MOUL, sizePt: 10, align: 'center' }), { widthDxa: colWidths[0], vMerge: 'restart' })}
      ${wCell(wParagraph('ថ្នាក់', { font: FONT_MOUL, sizePt: 10, align: 'center' }), { widthDxa: colWidths[1], vMerge: 'restart' })}
      ${wCell(wParagraph('ភេទ', { font: FONT_MOUL, sizePt: 10, align: 'center' }), { widthDxa: genderSpanW, gridSpan: 3 })}
      ${wCell(wParagraph('សរុប', { font: FONT_MOUL, sizePt: 10, align: 'center' }), { widthDxa: totalSpanW, gridSpan: 2 })}
      ${wCell(wParagraph('ផ្សេងៗ', { font: FONT_MOUL, sizePt: 10, align: 'center' }), { widthDxa: colWidths[7], vMerge: 'restart' })}
    </w:tr>`;
    const h2 = `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>
      ${wCell(wParagraph('', { sizePt: 8 }), { widthDxa: colWidths[0], vMerge: 'continue' })}
      ${wCell(wParagraph('', { sizePt: 8 }), { widthDxa: colWidths[1], vMerge: 'continue' })}
      ${wCell(wParagraph('បព្វជិត', { font: FONT_MOUL, sizePt: 9.8, align: 'center' }), { widthDxa: colWidths[2] })}
      ${wCell(wParagraph('ប្រុស', { font: FONT_MOUL, sizePt: 9.8, align: 'center' }), { widthDxa: colWidths[3] })}
      ${wCell(wParagraph('ស្រី', { font: FONT_MOUL, sizePt: 9.8, align: 'center' }), { widthDxa: colWidths[4] })}
      ${wCell(wParagraph('តាមថ្នាក់', { font: FONT_MOUL, sizePt: 9.8, align: 'center' }), { widthDxa: colWidths[5] })}
      ${wCell(wParagraph('ទាំងអស់', { font: FONT_MOUL, sizePt: 9.8, align: 'center' }), { widthDxa: colWidths[6] })}
      ${wCell(wParagraph('', { sizePt: 8 }), { widthDxa: colWidths[7], vMerge: 'continue' })}
    </w:tr>`;

    const bodyRows = summary.rows.map((r, idx) => `<w:tr>
      ${wCell(wParagraph(r.noText, { font: FONT_SIEMREAP, sizePt: 10.5, align: 'center' }), { widthDxa: colWidths[0] })}
      ${wCell(wParagraph(r.label, { font: FONT_SIEMREAP, sizePt: 10.5, bold: true, align: 'left' }), { widthDxa: colWidths[1] })}
      ${wCell(wParagraph(r.monkText, { font: FONT_SIEMREAP, sizePt: 10.5, align: 'center' }), { widthDxa: colWidths[2] })}
      ${wCell(wParagraph(r.maleText, { font: FONT_SIEMREAP, sizePt: 10.5, align: 'center' }), { widthDxa: colWidths[3] })}
      ${wCell(wParagraph(r.femaleText, { font: FONT_SIEMREAP, sizePt: 10.5, align: 'center' }), { widthDxa: colWidths[4] })}
      ${wCell(wParagraph(r.totalText, { font: FONT_SIEMREAP, sizePt: 10.5, bold: true, align: 'center' }), { widthDxa: colWidths[5] })}
      ${wCell(
        wParagraph(idx === 0 ? summary.totals.grandTotalText : '', { font: FONT_SIEMREAP, sizePt: 12, bold: true, align: 'center' }),
        { widthDxa: colWidths[6], vMerge: idx === 0 ? 'restart' : 'continue' }
      )}
      ${wCell(wParagraph(r.note, { font: FONT_SIEMREAP, sizePt: 10, align: 'center' }), { widthDxa: colWidths[7] })}
    </w:tr>`);

    const totalRow = `<w:tr>
      ${wCell(wParagraph('សរុប', { font: FONT_SIEMREAP, sizePt: 10.5, bold: true, align: 'center' }), { widthDxa: colWidths[0] + colWidths[1], gridSpan: 2 })}
      ${wCell(wParagraph(summary.totals.monkText, { font: FONT_SIEMREAP, sizePt: 10.5, bold: true, align: 'center' }), { widthDxa: colWidths[2] })}
      ${wCell(wParagraph(summary.totals.maleText, { font: FONT_SIEMREAP, sizePt: 10.5, bold: true, align: 'center' }), { widthDxa: colWidths[3] })}
      ${wCell(wParagraph(summary.totals.femaleText, { font: FONT_SIEMREAP, sizePt: 10.5, bold: true, align: 'center' }), { widthDxa: colWidths[4] })}
      ${wCell(wParagraph(summary.totals.grandTotalText, { font: FONT_SIEMREAP, sizePt: 10.5, bold: true, align: 'center' }), { widthDxa: colWidths[5] })}
      ${wCell(wParagraph(summary.totals.grandTotalText, { font: FONT_SIEMREAP, sizePt: 10.5, bold: true, align: 'center' }), { widthDxa: colWidths[6] })}
      ${wCell(wParagraph('', { sizePt: 10 }), { widthDxa: colWidths[7] })}
    </w:tr>`;

    middleXml = [
      wParagraph(header.summaryTitle, { font: FONT_MOUL, sizePt: 11.5, align: 'center', spaceBefore: 60 }),
      wParagraph(header.academicYearLine, { font: FONT_MOUL, sizePt: 10.5, align: 'center', spaceAfter: 60 }),
      wParagraph(header.districtLabel, { font: FONT_MOUL, sizePt: 10, align: 'left', spaceAfter: 60 }),
      wTable(colWidths, [h1, h2, ...bodyRows, totalRow], { bordered: true })
    ].join('');
  } else {
    fileLabel = `ចំណូលលក់ពាក្យប្រឡង_${examModel.year}`;
    // Exact top-centered Kingdom + left-below org matching source Excel (ចំណូលលក់ពាក្យប្រឡង)
    const feeLeftW = Math.round(contentW * 0.52);
    customHeaderXml = [
      wParagraph('ព្រះរាជាណាចក្រកម្ពុជា', { font: FONT_MOUL, sizePt: 11.5, align: 'center' }),
      wParagraph('ជាតិ   សាសនា   ព្រះមហាក្សត្រ', { font: FONT_MOUL, sizePt: 10.5, align: 'center' }),
      wTacteingDividerParagraph({ sizePt: 26 }),
      wTable(
        [feeLeftW, contentW - feeLeftW],
        [
          `<w:tr>
            ${wCell(
              [
                wParagraph('មន្ទីរធម្មការនិងសាសនា', { font: FONT_MOUL, sizePt: 10, align: 'center' }),
                wParagraph('សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង', { font: FONT_MOUL, sizePt: 10, align: 'center' }),
                wParagraph('ក្រុងកំពង់ចាម', { font: FONT_MOUL, sizePt: 10, align: 'center' })
              ].join(''),
              { widthDxa: feeLeftW, vAlign: 'top', marginsDxa: ZERO_MARGINS }
            )}
            ${wCell(wParagraph('', { sizePt: 8 }), { widthDxa: contentW - feeLeftW, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
          </w:tr>`
        ],
        { bordered: false }
      )
    ].join('');

    const colWidths = fitColumns([8, 32, 12, 16, 19, 13], contentW);
    const feeHeaders = ['ល.រ', 'បរិយាយ', 'ចំនួន', 'តម្លៃរាយ', 'តម្លៃសរុប', 'ផ្សេងៗ'];
    const hdrRow = `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${feeHeaders
      .map((h, i) => wCell(wParagraph(h, { font: FONT_MOUL, sizePt: 10, align: 'center' }), { widthDxa: colWidths[i] }))
      .join('')}</w:tr>`;

    const bodyRows = feeIncome.rows.map((r) => `<w:tr>
      ${wCell(wParagraph(r.noText, { font: FONT_SIEMREAP, sizePt: 10.5, align: 'center' }), { widthDxa: colWidths[0] })}
      ${wCell(wParagraph(r.label, { font: FONT_SIEMREAP, sizePt: 10.5, align: 'left' }), { widthDxa: colWidths[1] })}
      ${wCell(wParagraph(r.countText, { font: FONT_SIEMREAP, sizePt: 10.5, align: 'center' }), { widthDxa: colWidths[2] })}
      ${wCell(wParagraph(r.unitPriceText, { font: FONT_SIEMREAP, sizePt: 10.5, align: 'right' }), { widthDxa: colWidths[3] })}
      ${wCell(wParagraph(r.totalAmountText, { font: FONT_SIEMREAP, sizePt: 10.5, bold: true, align: 'right' }), { widthDxa: colWidths[4] })}
      ${wCell(wParagraph(r.note, { font: FONT_SIEMREAP, sizePt: 10, align: 'center' }), { widthDxa: colWidths[5] })}
    </w:tr>`);

    const subRow = `<w:tr>
      ${wCell(wParagraph(feeIncome.dhammaSubtotal.label, { font: FONT_SIEMREAP, sizePt: 10.5, bold: true, align: 'center' }), { widthDxa: colWidths[0] + colWidths[1], gridSpan: 2 })}
      ${wCell(wParagraph(feeIncome.dhammaSubtotal.countText, { font: FONT_SIEMREAP, sizePt: 10.5, bold: true, align: 'center' }), { widthDxa: colWidths[2] })}
      ${wCell(wParagraph(feeIncome.dhammaSubtotal.unitPriceText, { font: FONT_SIEMREAP, sizePt: 10.5, bold: true, align: 'right' }), { widthDxa: colWidths[3] })}
      ${wCell(wParagraph(feeIncome.dhammaSubtotal.totalAmountText, { font: FONT_SIEMREAP, sizePt: 10.5, bold: true, underline: 'single', align: 'right' }), { widthDxa: colWidths[4] })}
      ${wCell(wParagraph('', { sizePt: 10 }), { widthDxa: colWidths[5] })}
    </w:tr>`;

    const grandRow = `<w:tr>
      ${wCell(wParagraph(feeIncome.grandTotal.label, { font: FONT_SIEMREAP, sizePt: 10.5, bold: true, align: 'center' }), { widthDxa: colWidths[0] + colWidths[1], gridSpan: 2 })}
      ${wCell(wParagraph(feeIncome.grandTotal.countText, { font: FONT_SIEMREAP, sizePt: 10.5, bold: true, align: 'center' }), { widthDxa: colWidths[2] })}
      ${wCell(wParagraph(feeIncome.grandTotal.unitPriceText, { font: FONT_SIEMREAP, sizePt: 10.5, bold: true, align: 'right' }), { widthDxa: colWidths[3] })}
      ${wCell(wParagraph(feeIncome.grandTotal.totalAmountText, { font: FONT_SIEMREAP, sizePt: 10.5, bold: true, underline: 'double', align: 'right' }), { widthDxa: colWidths[4] })}
      ${wCell(wParagraph('', { sizePt: 10 }), { widthDxa: colWidths[5] })}
    </w:tr>`;

    middleXml = [
      wParagraph('តារាងរបាយការណ៍សង្ខេបស្ដីពី', { font: FONT_MOUL, sizePt: 11.2, align: 'center', spaceBefore: 60 }),
      wParagraph('ចំនួនសមណសិស្សដាក់ពាក្យប្រឡង (បាលីរង) និង (ធម្មវិន័យ ត្រី ទោ ឯក)', { font: FONT_MOUL, sizePt: 10.8, align: 'center' }),
      wParagraph('ក្រុងកំពង់ចាម', { font: FONT_MOUL, sizePt: 10.5, align: 'center', spaceAfter: 60 }),
      wParagraph(feeIncome.title, { font: FONT_MOUL, sizePt: 10.5, align: 'center' }),
      wParagraph(header.academicYearLine, { font: FONT_MOUL, sizePt: 10, align: 'center', spaceAfter: 60 }),
      wTable(colWidths, [hdrRow, ...bodyRows, subRow, grandRow], { bordered: true })
    ].join('');

    customSigXml = wTable(
      [sigHalfW, contentW - sigHalfW],
      [
        `<w:tr>
          ${wCell(
            [
              wParagraph('', { sizePt: 8, spaceAfter: 160 }),
              wParagraph('អ្នកទទួល', { font: FONT_MOUL, sizePt: 10.5, align: 'center', spaceBefore: 40 })
            ].join(''),
            { widthDxa: sigHalfW, vAlign: 'top', marginsDxa: ZERO_MARGINS }
          )}
          ${wCell(
            [
              wParagraph(signatures.preparerLunarDate || 'ថ្ងៃព្រហស្បតិ៍ ១១ កើត ខែអស្សុជ ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០', { font: FONT_SIEMREAP, sizePt: 10, align: 'center' }),
              wParagraph(signatures.preparerSolarDate || 'កំពង់ចាម ថ្ងៃទី ២២ ខែ តុលា ឆ្នាំ ២០២៦', { font: FONT_SIEMREAP, sizePt: 10, align: 'center' }),
              wParagraph('អ្នកប្រគល់ជូន', { font: FONT_MOUL, sizePt: 10.5, align: 'center', spaceBefore: 40 })
            ].join(''),
            { widthDxa: contentW - sigHalfW, vAlign: 'top', marginsDxa: ZERO_MARGINS }
          )}
        </w:tr>`
      ],
      { bordered: false }
    );
  }

  const bodyXml = [
    customHeaderXml,
    middleXml,
    customSigXml ? wParagraph('', { sizePt: 6, spaceAfter: 80 }) : '',
    customSigXml
  ].join('');

  return { bodyXml, pageSize, pageMargins, fileLabel };
}

export async function exportExamApplicationToWord(examModel, activeSubTab = 'tri', options = {}) {
  if (!examModel) return;
  const isMobileWysiwyg = Boolean(options?.mobileWysiwyg);
  const [tacteingOdttf, embeddedFonts] = await Promise.all([
    isMobileWysiwyg ? Promise.resolve(null) : loadTacteingOdttfBytes(),
    isMobileWysiwyg ? loadMobileEmbeddedFonts(['tacteing', 'moul', 'siemreap']) : Promise.resolve(null)
  ]);

  if (activeSubTab === 'all') {
    const allKeys = ['tri', 'tho', 'ek', 'summary', 'fee'];
    const sections = allKeys.map((k) => buildExamSubTabSection(examModel, k));
    const combinedBodyXml = sections
      .map((sec, idx) => {
        if (idx === sections.length - 1) return sec.bodyXml;
        const m = sec.pageMargins;
        const sectBreak = `<w:p><w:pPr><w:sectPr><w:type w:val="nextPage"/><w:pgSz w:w="${sec.pageSize.w}" w:h="${sec.pageSize.h}"${sec.pageSize.orient ? ` w:orient="${sec.pageSize.orient}"` : ''}/><w:pgMar w:top="${m.top}" w:right="${m.right}" w:bottom="${m.bottom}" w:left="${m.left}" w:header="${m.header ?? 360}" w:footer="${m.footer ?? 360}" w:gutter="0"/></w:sectPr></w:pPr></w:p>`;
        return `${sec.bodyXml}${sectBreak}`;
      })
      .join('');
    const lastSec = sections[sections.length - 1];
    downloadDocxDocument(combinedBodyXml, `បញ្ជីដាក់ពាក្យប្រឡងធម្មវិន័យ_ទាំងអស់_${examModel.year}.docx`, null, {
      ...(isMobileWysiwyg ? { embeddedFonts } : { tacteingOdttf }),
      pageSize: lastSec.pageSize,
      pageMargins: lastSec.pageMargins
    });
    return;
  }

  const singleSec = buildExamSubTabSection(examModel, activeSubTab);
  downloadDocxDocument(singleSec.bodyXml, `${singleSec.fileLabel}.docx`, null, {
    ...(isMobileWysiwyg ? { embeddedFonts } : { tacteingOdttf }),
    pageSize: singleSec.pageSize,
    pageMargins: singleSec.pageMargins
  });
}

function normWordHexColor(c, fallback = '000000') {
  const cleaned = String(c || '').replace(/^#/, '').trim().toUpperCase();
  return /^[0-9A-F]{6}$/.test(cleaned) ? cleaned : fallback;
}

function buildGenericWatermarkHeaderXml(widthPt = 612, heightPt = 860) {
  return `<w:p>
  <w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr>
  <w:r>
    <w:rPr><w:noProof/></w:rPr>
    <w:pict>
      <v:shapetype id="_x0000_t75" coordsize="21600,21600" o:spt="75" o:preferrelative="t" path="m@4@5l@4@11@9@11@9@5xe" filled="f" stroked="f">
        <v:stroke joinstyle="miter"/>
        <v:formulas>
          <v:f eqn="if lineDrawn pixelLineWidth 0"/>
          <v:f eqn="sum @0 1 0"/>
          <v:f eqn="sum 0 0 @1"/>
          <v:f eqn="prod @2 1 2"/>
          <v:f eqn="prod @3 21600 pixelWidth"/>
          <v:f eqn="prod @3 21600 pixelHeight"/>
          <v:f eqn="sum @0 0 1"/>
          <v:f eqn="prod @6 1 2"/>
          <v:f eqn="prod @7 21600 pixelWidth"/>
          <v:f eqn="sum @8 21600 0"/>
          <v:f eqn="prod @7 21600 pixelHeight"/>
          <v:f eqn="sum @10 21600 0"/>
        </v:formulas>
        <v:path o:extrusionok="f" gradientshapeok="t" o:connecttype="rect"/>
        <o:lock v:ext="edit" aspectratio="t"/>
      </v:shapetype>
      <v:shape id="WordPictureWatermarkGeneric" o:spid="_x0000_s2050" type="#_x0000_t75" style="position:absolute;margin-left:0;margin-top:0;width:${widthPt}pt;height:${heightPt}pt;z-index:-251654144;mso-position-horizontal:center;mso-position-horizontal-relative:page;mso-position-vertical:center;mso-position-vertical-relative:page" o:allowincell="f">
        <v:imagedata r:id="rIdBg" o:title="Watermark"/>
        <w10:wrap anchorx="page" anchory="page"/>
      </v:shape>
    </w:pict>
  </w:r>
</w:p>`;
}

/**
 * Reusable Official Cambodian Administrative Word (.docx) Exporter
 * Powers Hourly Teacher Report, Notice, Invitation, Meeting Minutes/Attendance,
 * Teacher HR/Certificate/Leave, Student History Profiles, and School/Classroom Admin.
 */
export async function exportGenericAdminDocToWord({
  fileName = 'Document.docx',
  orientation = 'portrait',
  showLogo = false,
  logoPath = '/logo-red.png',
  logoWidthPx = 76,
  logoHeightPx = 76,
  watermarkLogoPath = '',
  watermarkSizePt = 0,
  headerLayout = '', // '' (default 2-col) | 'kingdom_center_org_left'
  headerColPercents = null, // optional [left%, gap%, right%] for exact Screen letterhead parity
  leftHeaderSizePt = 0,
  leftDocNoSizePt = 0,
  customPageMargins = null, // optional { top, right, bottom, left, header, footer } in dxa
  centeredKingdomHeader = false,
  hideRoyalHeader = false,
  defaultColor = '000000',
  headerColor = '',
  bodyColor = '000000',
  kingdomSizePt = 0,
  mottoSizePt = 0,
  bodyFont = FONT_SIEMREAP,
  bodySizePt = 11,
  mobileWysiwyg = false,
  leftHeaderLines = [],
  titleLines = [],
  titleBlocks = [],
  paragraphs = [],
  richParagraphs = [],
  tableTitleLines = [],
  table = null,
  afterTableParagraphs = [],
  signatures = null,
  afterSignaturesParagraphs = [],
  footerLines = []
} = {}) {
  const isLandscape = orientation === 'landscape';
  const hdrHex = normWordHexColor(headerColor || defaultColor, '000000');
  const bodyHex = normWordHexColor(bodyColor, '000000');
  const resolvedBodyFont = bodyFont || FONT_SIEMREAP;
  const fontKeysNeeded = ['tacteing', 'moul', 'siemreap'];
  if (resolvedBodyFont.toLowerCase().includes('battambang')) fontKeysNeeded.push('battambang');

  const loadSelectedLogo = async () => {
    if (!showLogo) return null;
    if (logoPath && logoPath !== '/logo.png') {
      const custom = await loadPublicAssetBytes(logoPath);
      if (custom && custom.length > 0) return custom;
      return loadRedOfficialLogoBytes();
    }
    return loadOfficialLogoBytes();
  };

  const [logoBytes, watermarkBytes, tacteingOdttf, embeddedFonts] = await Promise.all([
    loadSelectedLogo(),
    watermarkLogoPath ? loadPublicAssetBytes(watermarkLogoPath) : Promise.resolve(null),
    mobileWysiwyg ? Promise.resolve(null) : loadTacteingOdttfBytes(),
    mobileWysiwyg ? loadMobileEmbeddedFonts(fontKeysNeeded) : Promise.resolve(null)
  ]);
  const hasLogo = Boolean(logoBytes && logoBytes.length > 0);
  const logoCxEmu = Math.round((Number(logoWidthPx) || 76) * 9525);
  const logoCyEmu = Math.round((Number(logoHeightPx) || Number(logoWidthPx) || 76) * 9525);

  const pageSize = isLandscape
    ? { w: 16838, h: 11906, orient: 'landscape' }
    : { w: 11906, h: 16838 };
  const pageMargins = customPageMargins
    ? { header: 360, footer: 360, ...customPageMargins }
    : isLandscape
      ? { top: 600, right: 580, bottom: 600, left: 580, header: 360, footer: 360 }
      : { top: 680, right: 680, bottom: 640, left: 680, header: 360, footer: 360 };
  const contentW = pageSize.w - pageMargins.left - pageMargins.right;

  // Optional behind-text header watermark (for Notice Logo BG or Internal Rules diagonal BG)
  let headerXml = '';
  let headerMedia = null;
  if (watermarkBytes && watermarkBytes.length > 0) {
    const isJpeg = /\.jpe?g(\?|$)/i.test(watermarkLogoPath);
    headerMedia = {
      path: isJpeg ? 'media/bg.jpeg' : 'media/bg.png',
      bytes: watermarkBytes,
      ext: isJpeg ? 'jpeg' : 'png',
      contentType: isJpeg ? 'image/jpeg' : 'image/png'
    };
    const isCenteredSquareLogo = watermarkLogoPath.includes('logo-red-watermark');
    const wmPt = Number(watermarkSizePt) || 450;
    headerXml = isCenteredSquareLogo
      ? buildGenericWatermarkHeaderXml(wmPt, wmPt)
      : buildGenericWatermarkHeaderXml(612, 860);
  }

  const parts = [];

  // 1. Header
  if (!hideRoyalHeader) {
    const kPt = kingdomSizePt || (centeredKingdomHeader ? 12 : isLandscape ? 11.5 : 11);
    const mPt = mottoSizePt || (centeredKingdomHeader ? 11 : isLandscape ? 10.5 : 10);

    if (headerLayout === 'kingdom_center_org_left') {
      parts.push(
        wParagraph('ព្រះរាជាណាចក្រកម្ពុជា', { font: FONT_MOUL, sizePt: kPt, align: 'center', color: hdrHex }),
        wParagraph('ជាតិ   សាសនា   ព្រះមហាក្សត្រ', { font: FONT_MOUL, sizePt: mPt, align: 'center', color: hdrHex }),
        wTacteingDividerParagraph({ sizePt: 26, color: hdrHex })
      );
      if (hasLogo || (leftHeaderLines || []).length > 0) {
        const leftW = Math.round(contentW * 0.54);
        const rightW = contentW - leftW;
        const leftBlocks = [];
        if (hasLogo) {
          leftBlocks.push(wLogoParagraph(logoCxEmu, { align: 'center', heightEmu: logoCyEmu }));
        }
        (leftHeaderLines || []).forEach((line) => {
          const isNumLine = String(line || '').trim().startsWith('លេខ');
          leftBlocks.push(
            wParagraph(line, {
              font: isNumLine ? FONT_SIEMREAP : FONT_MOUL,
              sizePt: isNumLine ? 10.5 : 10.2,
              align: 'center',
              color: isNumLine && hdrHex === '000000' ? '0070C0' : hdrHex
            })
          );
        });
        parts.push(
          wTable(
            [leftW, rightW],
            [
              `<w:tr>
                ${wCell(leftBlocks.join(''), { widthDxa: leftW, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
                ${wCell(wParagraph('', { sizePt: 8 }), { widthDxa: rightW, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
              </w:tr>`
            ],
            { bordered: false }
          )
        );
      }
    } else if (centeredKingdomHeader) {
      parts.push(
        wParagraph('ព្រះរាជាណាចក្រកម្ពុជា', { font: FONT_MOUL, sizePt: kPt, align: 'center', color: hdrHex }),
        wParagraph('ជាតិ   សាសនា   ព្រះមហាក្សត្រ', { font: FONT_MOUL, sizePt: mPt, align: 'center', color: hdrHex }),
        wTacteingDividerParagraph({ sizePt: 26, color: hdrHex })
      );
    } else {
      const hasThreeColHeader =
        Array.isArray(headerColPercents) && headerColPercents.length === 3;
      const [leftW, gapW, rightW] = hasThreeColHeader
        ? fitColumns(headerColPercents, contentW)
        : [Math.round(contentW * (isLandscape ? 0.44 : 0.5)), 0, contentW - Math.round(contentW * (isLandscape ? 0.44 : 0.5))];
      const leftBlocks = [];
      if (hasLogo) {
        leftBlocks.push(wLogoParagraph(logoCxEmu, { align: 'center', heightEmu: logoCyEmu }));
      } else {
        leftBlocks.push(wParagraph('', { sizePt: 8, spaceAfter: 60 }));
      }
      (leftHeaderLines || []).forEach((line) => {
        const isNumLine = String(line || '').trim().startsWith('លេខ');
        leftBlocks.push(
          wParagraph(line, {
            font: isNumLine ? FONT_SIEMREAP : FONT_MOUL,
            sizePt: isNumLine
              ? (leftDocNoSizePt || 10)
              : (leftHeaderSizePt || (isLandscape ? 10 : 9.8)),
            align: 'center',
            color: hdrHex
          })
        );
      });
      const rightBlocks = [
        wParagraph('ព្រះរាជាណាចក្រកម្ពុជា', { font: FONT_MOUL, sizePt: kPt, align: 'center', color: hdrHex }),
        wParagraph('ជាតិ  សាសនា  ព្រះមហាក្សត្រ', { font: FONT_MOUL, sizePt: mPt, align: 'center', color: hdrHex }),
        wTacteingDividerParagraph({ sizePt: 26, color: hdrHex })
      ];
      parts.push(
        hasThreeColHeader
          ? wTable(
              [leftW, gapW, rightW],
              [
                `<w:tr>
                  ${wCell(leftBlocks.join(''), { widthDxa: leftW, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
                  ${wCell(wParagraph('', { sizePt: 4 }), { widthDxa: gapW, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
                  ${wCell(rightBlocks.join(''), { widthDxa: rightW, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
                </w:tr>`
              ],
              { bordered: false }
            )
          : wTable(
              [leftW, rightW],
              [
                `<w:tr>
                  ${wCell(leftBlocks.join(''), { widthDxa: leftW, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
                  ${wCell(rightBlocks.join(''), { widthDxa: rightW, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
                </w:tr>`
              ],
              { bordered: false }
            )
      );
    }
  }

  // 2. Rich Title Blocks (takes precedence when provided) or legacy titleLines
  if (Array.isArray(titleBlocks) && titleBlocks.length > 0) {
    titleBlocks.forEach((tb, idx) => {
      const obj = typeof tb === 'object' && tb !== null ? tb : { text: String(tb ?? '') };
      if (!String(obj.text || '').trim()) return;
      parts.push(
        wParagraph(obj.text, {
          font: obj.moul === false ? resolvedBodyFont : FONT_MOUL,
          sizePt: obj.sizePt || (idx === 0 ? 13 : 11.5),
          bold: Boolean(obj.bold),
          underline: obj.underline || false,
          align: obj.align || 'center',
          color: normWordHexColor(obj.color, hdrHex),
          spaceBefore: obj.spaceBefore ?? (idx === 0 ? 80 : 0),
          spaceAfter: obj.spaceAfter ?? (idx === titleBlocks.length - 1 ? 100 : 20)
        })
      );
    });
  } else {
    (titleLines || []).forEach((line, idx) => {
      parts.push(
        wParagraph(line, {
          font: FONT_MOUL,
          sizePt: idx === 0 ? 12 : 10.8,
          align: 'center',
          color: hdrHex,
          spaceBefore: idx === 0 ? 60 : 0,
          spaceAfter: idx === titleLines.length - 1 ? 80 : 0
        })
      );
    });
  }

  // 3a. Rich Paragraphs (supports labelMoul, labelUnderline, inline **bold**/==moul==, color, indent, sizePt)
  if (Array.isArray(richParagraphs) && richParagraphs.length > 0) {
    richParagraphs.forEach((rp) => {
      if (!rp) return;
      const obj = typeof rp === 'string' ? { text: rp } : rp;
      const pSize = obj.sizePt || bodySizePt || 11;
      const pColor = normWordHexColor(obj.color, bodyHex);
      const pAlign = obj.align || 'both';
      const pIndentLeft = Number(obj.leftIndentTwips) || 0;
      const pFirstLine = obj.indent ? 560 : 0;
      const pSpaceBefore = obj.spaceBefore ?? 0;
      const pSpaceAfter = obj.spaceAfter ?? 60;
      const rawText = String(obj.text ?? '');
      const subLines = rawText.split(/\r?\n/);

      subLines.forEach((seg, segIdx) => {
        const isFirstSeg = segIdx === 0;
        if (!seg.trim() && !(isFirstSeg && obj.labelMoul)) return;
        const runs = [];
        if (isFirstSeg && obj.labelMoul) {
          runs.push({
            text: obj.labelMoul,
            font: FONT_MOUL,
            sizePt: pSize,
            bold: false,
            underline: Boolean(obj.labelUnderline),
            color: normWordHexColor(obj.labelColor, pColor)
          });
        }
        if (seg) {
          if (obj.moul) {
            runs.push({
              text: seg,
              font: FONT_MOUL,
              sizePt: pSize,
              bold: false,
              italic: Boolean(obj.italic),
              underline: Boolean(obj.underline),
              color: pColor
            });
          } else {
            const parsedRuns = buildHighlightedRuns(seg, [], pSize, resolvedBodyFont, false).map((r) => ({
              ...r,
              bold: Boolean(r.bold || obj.bold),
              italic: Boolean(obj.italic),
              underline: Boolean(obj.underline),
              color: pColor
            }));
            runs.push(...parsedRuns);
          }
        }
        parts.push(
          wMultiRunParagraph(runs, {
            align: pAlign,
            indentLeft: pIndentLeft,
            firstLine: isFirstSeg ? pFirstLine : 0,
            spaceBefore: isFirstSeg ? pSpaceBefore : 0,
            spaceAfter: pSpaceAfter,
            lineSpacing: 276
          })
        );
      });
    });
  }

  // 3b. Legacy Body Paragraphs (preserve explicit \n line breaks as separate paragraphs)
  (paragraphs || []).forEach((p) => {
    const rawStr = String(p ?? '');
    if (!rawStr.trim()) return;
    const subLines = rawStr.split(/\r?\n/);
    subLines.forEach((lineText) => {
      if (!lineText.trim()) return;
      parts.push(
        wMultiRunParagraph(
          buildHighlightedRuns(lineText, [], bodySizePt || 10.8, resolvedBodyFont, false).map((r) => ({
            ...r,
            color: bodyHex
          })),
          {
            align: 'left',
            firstLine: 480,
            spaceAfter: 60,
            lineSpacing: 276
          }
        )
      );
    });
  });

  // 4. Optional Table Title & Bordered Table
  (tableTitleLines || []).forEach((line, idx) => {
    parts.push(
      wParagraph(line, {
        font: FONT_MOUL,
        sizePt: 11,
        align: 'center',
        spaceBefore: idx === 0 ? 40 : 0,
        spaceAfter: idx === tableTitleLines.length - 1 ? 50 : 0
      })
    );
  });

  if (table && ((Array.isArray(table.headers) && table.headers.length > 0) || (Array.isArray(table.headerRows) && table.headerRows.length > 0))) {
    const rawWeights = Array.isArray(table.colPercents)
      ? table.colPercents
      : Array.isArray(table.colWeights)
        ? table.colWeights
        : null;
    const colCount =
      (rawWeights && rawWeights.length) ||
      (Array.isArray(table.headers) && table.headers.length) ||
      (Array.isArray(table.rows) && table.rows[0] ? table.rows[0].length : 1);
    const weights =
      rawWeights && rawWeights.length === colCount
        ? rawWeights
        : Array(colCount).fill(10);
    const colAligns = Array.isArray(table.colAligns) ? table.colAligns : [];
    const colWidths = fitColumns(weights, contentW);
    const cellPt = Number(table.fontSizePt) || (isLandscape ? 9.2 : 10.2);
    const hdrPt = Number(table.headerFontSizePt) || (isLandscape ? 9 : Math.min(cellPt, 10.5));

    const rowsXml = [];
    if (Array.isArray(table.headerRows) && table.headerRows.length > 0) {
      const activeVSpans = new Array(colWidths.length).fill(0);
      const activeVGridSpan = new Array(colWidths.length).fill(1);
      table.headerRows.forEach((hRow) => {
        let specIdx = 0;
        let colCursor = 0;
        const cellsXml = [];
        while (colCursor < colWidths.length) {
          if (activeVSpans[colCursor] > 0) {
            const gSpan = activeVGridSpan[colCursor] || 1;
            let spanW = 0;
            for (let k = 0; k < gSpan; k++) spanW += colWidths[colCursor + k] || 0;
            cellsXml.push(
              wCell(wParagraph('', { sizePt: 8 }), {
                widthDxa: spanW || 600,
                gridSpan: gSpan,
                vMerge: 'continue'
              })
            );
            activeVSpans[colCursor] -= 1;
            colCursor += gSpan;
            continue;
          }
          const rawSpec = hRow[specIdx++];
          const spec = typeof rawSpec === 'object' && rawSpec !== null ? rawSpec : { text: String(rawSpec ?? '') };
          const cSpan = Math.max(1, Number(spec.colSpan) || 1);
          const rSpan = Math.max(1, Number(spec.rowSpan) || 1);
          let spanW = 0;
          for (let k = 0; k < cSpan; k++) spanW += colWidths[colCursor + k] || 0;
          const useMoul = spec.moul !== false && !spec.sub;
          cellsXml.push(
            wCell(
              wParagraph(spec.text ?? '', {
                font: useMoul ? FONT_MOUL : FONT_SIEMREAP,
                sizePt: spec.sizePt || hdrPt,
                bold: useMoul ? false : spec.bold !== false,
                align: spec.align || 'center'
              }),
              {
                widthDxa: spanW || 600,
                gridSpan: cSpan,
                vMerge: rSpan > 1 ? 'restart' : ''
              }
            )
          );
          if (rSpan > 1) {
            activeVSpans[colCursor] = rSpan - 1;
            activeVGridSpan[colCursor] = cSpan;
          }
          colCursor += cSpan;
        }
        rowsXml.push(`<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${cellsXml.join('')}</w:tr>`);
      });
    } else {
      rowsXml.push(
        `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${table.headers
          .map((h, i) => wCell(wParagraph(h, { font: FONT_MOUL, sizePt: hdrPt, align: 'center' }), { widthDxa: colWidths[i] }))
          .join('')}</w:tr>`
      );
    }

    (table.rows || []).forEach((row) => {
      let colCursor = 0;
      const cells = row
        .map((cell) => {
          const obj = typeof cell === 'object' && cell !== null ? cell : { text: String(cell ?? '') };
          const span = Math.max(1, obj.colSpan || 1);
          let spanW = 0;
          for (let k = 0; k < span; k++) spanW += colWidths[colCursor + k] || 0;
          const fallbackAlign = colAligns[colCursor] || 'center';
          colCursor += span;
          const lines = String(obj.text ?? '').split('\n');
          const cellBody = lines
            .map((line) =>
              wParagraph(line, {
                font: obj.moul ? FONT_MOUL : FONT_SIEMREAP,
                sizePt: obj.sizePt || cellPt,
                bold: Boolean(obj.bold),
                underline: obj.underline || false,
                color: normWordHexColor(obj.color, '000000'),
                align: obj.align || fallbackAlign
              })
            )
            .join('');
          return wCell(cellBody, {
            widthDxa: spanW || 1000,
            ...(span > 1 ? { gridSpan: span } : {})
          });
        })
        .join('');
      const trPrXml =
        Number(table.rowHeightTwips) > 0
          ? `<w:trPr><w:trHeight w:val="${Math.round(Number(table.rowHeightTwips))}" w:hRule="atLeast"/><w:cantSplit/></w:trPr>`
          : '';
      rowsXml.push(`<w:tr>${trPrXml}${cells}</w:tr>`);
    });

    if (Array.isArray(table.footerRow) && table.footerRow.length > 0) {
      let colCursor = 0;
      const footCells = table.footerRow
        .map((cell) => {
          const obj = typeof cell === 'object' && cell !== null ? cell : { text: String(cell ?? '') };
          const span = Math.max(1, obj.colSpan || 1);
          let spanW = 0;
          for (let k = 0; k < span; k++) spanW += colWidths[colCursor + k] || 0;
          colCursor += span;
          return wCell(
            wParagraph(obj.text ?? '', {
              font: obj.moul ? FONT_MOUL : FONT_SIEMREAP,
              sizePt: obj.sizePt || cellPt,
              bold: obj.bold !== false,
              underline: obj.underline || false,
              color: normWordHexColor(obj.color, '000000'),
              align: obj.align || 'center'
            }),
            { widthDxa: spanW || 1200, gridSpan: span }
          );
        })
        .join('');
      rowsXml.push(`<w:tr>${footCells}</w:tr>`);
    }

    parts.push(wTable(colWidths, rowsXml, { bordered: true }));
  }

  // 4b. Optional After-Table Paragraphs
  (afterTableParagraphs || []).forEach((p) => {
    const obj = typeof p === 'string' ? { text: p } : p || {};
    const splitLines = String(obj.text || '').split(/\r?\n/);
    splitLines.forEach((seg, segIdx) => {
      parts.push(
        obj.moul
          ? wParagraph(seg, {
              font: FONT_MOUL,
              sizePt: obj.sizePt || 10.5,
              bold: false,
              italic: Boolean(obj.italic),
              underline: obj.underline || false,
              color: normWordHexColor(obj.color, bodyHex),
              align: obj.align || 'left',
              firstLine: segIdx === 0 ? obj.indentFirstLine || 0 : 0,
              spaceBefore: segIdx === 0 ? (obj.spaceBefore ?? 80) : 0,
              spaceAfter: 60,
              lineSpacing: 276
            })
          : wMultiRunParagraph(
              buildHighlightedRuns(seg, [], obj.sizePt || 10.5, resolvedBodyFont, Boolean(obj.bold)).map((r) => ({
                ...r,
                color: normWordHexColor(obj.color, bodyHex)
              })),
              {
                align: obj.align || 'left',
                firstLine: segIdx === 0 ? obj.indentFirstLine || 0 : 0,
                spaceBefore: segIdx === 0 ? (obj.spaceBefore ?? 80) : 0,
                spaceAfter: 60,
                lineSpacing: 276
              }
            )
      );
    });
  });

  // 5. Dual Signatures
  if (
    signatures &&
    ((signatures.centerDateLines || []).length > 0 ||
      (signatures.leftLines || []).length > 0 ||
      (signatures.rightLines || []).length > 0)
  ) {
    parts.push(wParagraph('', { sizePt: 8, spaceAfter: 100 }));
    (signatures.centerDateLines || []).forEach((item, idx, arr) => {
      const obj = typeof item === 'object' && item !== null ? item : { text: String(item || '') };
      if (!String(obj.text || '').trim()) return;
      parts.push(
        wParagraph(obj.text, {
          font: obj.moul ? FONT_MOUL : resolvedBodyFont,
          sizePt: obj.sizePt || 10.5,
          bold: Boolean(obj.bold),
          color: normWordHexColor(obj.color, bodyHex),
          align: 'center',
          spaceAfter: idx === arr.length - 1 ? 100 : 20
        })
      );
    });
    const hasLeft = (signatures.leftLines || []).length > 0;
    const hasRight = (signatures.rightLines || []).length > 0;
    if (hasLeft || hasRight) {
      const gapPct = Number(signatures.gapPercent) || 0;
      const useSigGap = hasLeft && hasRight && gapPct > 0 && gapPct < 40;
      const [leftW, gapW, rightW] = useSigGap
        ? fitColumns([(100 - gapPct) / 2, gapPct, (100 - gapPct) / 2], contentW)
        : [hasLeft ? Math.round(contentW / 2) : Math.round(contentW * 0.42), 0, contentW - (hasLeft ? Math.round(contentW / 2) : Math.round(contentW * 0.42))];
      const renderSigCol = (lines = [], padTop = false) => {
        const list = padTop && lines.length > 0 ? [wParagraph('', { sizePt: 8, spaceAfter: 80 })] : [];
        lines.forEach((item) => {
          const obj = typeof item === 'object' ? item : { text: String(item || '') };
          if (Array.isArray(obj.runs) && obj.runs.length > 0) {
            list.push(
              wMultiRunParagraph(
                obj.runs.map((r) => ({
                  text: r.text || '',
                  font: r.moul ? FONT_MOUL : r.font || resolvedBodyFont,
                  sizePt: r.sizePt || obj.sizePt || 10.5,
                  bold: Boolean(r.bold),
                  italic: Boolean(r.italic),
                  underline: r.underline || false,
                  color: normWordHexColor(r.color, normWordHexColor(obj.color, bodyHex))
                })),
                {
                  align: obj.align || 'center',
                  spaceBefore: obj.spaceBefore || 0
                }
              )
            );
            return;
          }
          list.push(
            wParagraph(obj.text || '', {
              font: obj.moul ? FONT_MOUL : resolvedBodyFont,
              sizePt: obj.sizePt || (obj.moul ? 10.5 : 10),
              bold: Boolean(obj.bold),
              italic: Boolean(obj.italic),
              underline: obj.underline || false,
              color: normWordHexColor(obj.color, bodyHex),
              align: obj.align || 'center',
              spaceBefore: obj.spaceBefore || 0
            })
          );
        });
        return list.length > 0 ? list.join('') : wParagraph('', { sizePt: 8 });
      };
      parts.push(
        useSigGap
          ? wTable(
              [leftW, gapW, rightW],
              [
                `<w:tr>
                  ${wCell(renderSigCol(signatures.leftLines, hasLeft && !signatures.noLeftPadTop), { widthDxa: leftW, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
                  ${wCell(wParagraph('', { sizePt: 4 }), { widthDxa: gapW, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
                  ${wCell(renderSigCol(signatures.rightLines, false), { widthDxa: rightW, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
                </w:tr>`
              ],
              { bordered: false }
            )
          : wTable(
              [leftW, rightW],
              [
                `<w:tr>
                  ${wCell(renderSigCol(signatures.leftLines, hasLeft && !signatures.noLeftPadTop), { widthDxa: leftW, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
                  ${wCell(renderSigCol(signatures.rightLines, false), { widthDxa: rightW, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
                </w:tr>`
              ],
              { bordered: false }
            )
      );
    }
  }

  // 5b. Optional After-Signatures Paragraphs (e.g. ចម្លងប្រគេន-ជូន below signature block)
  if (Array.isArray(afterSignaturesParagraphs) && afterSignaturesParagraphs.length > 0) {
    afterSignaturesParagraphs.forEach((p) => {
      if (!p) return;
      const obj = typeof p === 'string' ? { text: p } : p;
      const text = String(obj.text ?? '');
      if (!text.trim()) return;
      parts.push(
        wParagraph(text, {
          font: obj.moul ? FONT_MOUL : resolvedBodyFont,
          sizePt: obj.sizePt || 10,
          bold: Boolean(obj.bold),
          italic: Boolean(obj.italic),
          underline: obj.underline || false,
          color: normWordHexColor(obj.color, bodyHex),
          align: obj.align || 'left',
          indentLeft: Number(obj.leftIndentTwips) || 0,
          spaceBefore: obj.spaceBefore ?? 20,
          spaceAfter: obj.spaceAfter ?? 20,
          lineSpacing: 260
        })
      );
    });
  }

  // 6. Optional Footer Lines (e.g. School Address & Facebook Page)
  let footerXml = '';
  if ((footerLines || []).length > 0) {
    footerXml = footerLines
      .map((line) => {
        const obj = typeof line === 'object' && line !== null ? line : { text: String(line || '') };
        return wParagraph(obj.text || '', {
          font: FONT_SIEMREAP,
          sizePt: obj.sizePt || 9.5,
          italic: Boolean(obj.italic),
          underline: obj.underline || false,
          align: 'center',
          color: normWordHexColor(obj.color, '0070C0')
        });
      })
      .join('');
  }

  downloadDocxDocument(parts.join(''), fileName, logoBytes, {
    ...(mobileWysiwyg ? { embeddedFonts } : { tacteingOdttf }),
    pageSize,
    pageMargins,
    ...(headerXml ? { headerXml, headerMedia } : {}),
    ...(footerXml ? { footerXml } : {})
  });
}

/**
 * Pure OpenXML builder for the Single Document Blueprint Engine (ប្លង់កណ្ដាលតែ ១).
 * Translates the EXACT same blueprint rendered by <AdminBlueprintSheet /> into 1:1 Word XML:
 * - Supports `kingdom_center`, `kingdom_center_org_left_photo` (with crisp bordered `រូបថត ៤×៦` box!),
 *   and `two_col_official` headers
 * - Supports `titleBlock`, `sectionHeading`, `justified`, `plainLines`, `bulletList`,
 *   `infoGrid` (aligned 2-col bold grid + Muol/Bold/Dotted runs + indented subLines),
 *   `hangingField` (aligned hanging Muol label + `៖` column), and `signatures`
 * Zero impact on any legacy or locked Word exporters above.
 */
export function buildAdminBlueprintWordXml(blueprint, { hasEmbeddedPhoto = false } = {}) {
  if (!blueprint) return { bodyXml: '', pageSize: { w: 11906, h: 16838 }, pageMargins: { top: 680, right: 680, bottom: 640, left: 680, header: 360, footer: 360 } };

  const isLandscape = blueprint.orientation === 'landscape';
  const bodyPt = Number(blueprint.bodySizePt) || 11.5;
  const metaPt = 10.5;
  const pageSize = isLandscape
    ? { w: 16838, h: 11906, orient: 'landscape' }
    : { w: 11906, h: 16838 };
  const pageMargins = isLandscape
    ? { top: 600, right: 580, bottom: 600, left: 580, header: 360, footer: 360 }
    : { top: 680, right: 680, bottom: 640, left: 680, header: 360, footer: 360 };
  const contentW = pageSize.w - pageMargins.left - pageMargins.right;

  const mapTypedRuns = (runs = [], defaultSizePt = bodyPt) =>
    runs
      .filter((r) => r && r.text)
      .map((r) => {
        if (r.kind === 'moul') {
          return { text: r.text, font: FONT_MOUL, sizePt: r.sizePt || defaultSizePt, bold: false, color: '000000' };
        }
        if (r.kind === 'mottoMoul') {
          return { text: r.text, font: FONT_MOUL, sizePt: r.sizePt || 10.8, bold: false, color: '000000' };
        }
        if (r.kind === 'bold') {
          return { text: r.text, font: FONT_SIEMREAP, sizePt: r.sizePt || defaultSizePt, bold: true, color: '000000' };
        }
        if (r.kind === 'dottedMeta') {
          return { text: r.text, font: FONT_SIEMREAP, sizePt: r.sizePt || metaPt, bold: false, color: '000000' };
        }
        if (r.kind === 'dotted') {
          return { text: r.text, font: FONT_SIEMREAP, sizePt: r.sizePt || defaultSizePt, bold: false, color: '000000' };
        }
        return { text: r.text, font: FONT_SIEMREAP, sizePt: r.sizePt || defaultSizePt, bold: false, color: '000000' };
      });

  const buildBorderedPhotoBoxCell = (photoBox, widthDxa) => {
    const label = photoBox?.label || 'រូបថត ៤×៦';
    const borderSpec = 'w:val="single" w:sz="6" w:space="0" w:color="475569"';
    const useImage = Boolean(hasEmbeddedPhoto && photoBox?.photoDataUrl);
    const padDxa = useImage ? 20 : 40;
    const pXml = useImage
      ? wLogoParagraph(749300, { align: 'center', heightEmu: 914400 })
      : wParagraph(label, {
          font: FONT_SIEMREAP,
          sizePt: 9.5,
          align: 'center',
          color: '64748B'
        });
    return `<w:tc>
      <w:tcPr>
        <w:tcW w:w="${widthDxa}" w:type="dxa"/>
        <w:tcBorders>
          <w:top ${borderSpec}/>
          <w:left ${borderSpec}/>
          <w:bottom ${borderSpec}/>
          <w:right ${borderSpec}/>
        </w:tcBorders>
        <w:tcMar>
          <w:top w:w="${padDxa}" w:type="dxa"/>
          <w:left w:w="${padDxa}" w:type="dxa"/>
          <w:bottom w:w="${padDxa}" w:type="dxa"/>
          <w:right w:w="${padDxa}" w:type="dxa"/>
        </w:tcMar>
        <w:vAlign w:val="center"/>
      </w:tcPr>
      ${pXml}
    </w:tc>`;
  };

  const parts = [];
  const hdr = blueprint.header;

  // 1. Header
  if (hdr) {
    const kPt = hdr.kingdomPt ?? 12;
    const mPt = hdr.mottoPt ?? 11;
    if (hdr.layout === 'kingdom_center') {
      parts.push(
        wParagraph('ព្រះរាជាណាចក្រកម្ពុជា', { font: FONT_MOUL, sizePt: kPt, align: 'center', color: '000000' }),
        wParagraph('ជាតិ   សាសនា   ព្រះមហាក្សត្រ', { font: FONT_MOUL, sizePt: mPt, align: 'center', color: '000000' }),
        wTacteingDividerParagraph({ sizePt: 26, color: '000000' })
      );
    } else if (hdr.layout === 'kingdom_center_org_left') {
      parts.push(
        wParagraph('ព្រះរាជាណាចក្រកម្ពុជា', { font: FONT_MOUL, sizePt: kPt, align: 'center', color: '000000' }),
        wParagraph('ជាតិ   សាសនា   ព្រះមហាក្សត្រ', { font: FONT_MOUL, sizePt: mPt, align: 'center', color: '000000' }),
        wTacteingDividerParagraph({ sizePt: 26, color: '000000' })
      );
      const leftW = Math.round(contentW * 0.42);
      const rightW = contentW - leftW;
      const leftBlocks = [];
      (hdr.leftLines || []).forEach((ln) => {
        leftBlocks.push(
          wParagraph(ln.text || '', {
            font: FONT_MOUL,
            sizePt: ln.isMain ? 10.5 : 10.2,
            align: hdr.leftAlign || 'center',
            color: '000000'
          })
        );
      });
      if (hdr.docNoLine) {
        leftBlocks.push(
          wParagraph(hdr.docNoLine, {
            font: FONT_SIEMREAP,
            sizePt: metaPt,
            align: hdr.leftAlign || 'center',
            color: '000000',
            spaceBefore: 20
          })
        );
      }
      parts.push(
        wTable(
          [leftW, rightW],
          [
            `<w:tr>
              ${wCell(leftBlocks.join('') || wParagraph('', { sizePt: 8 }), { widthDxa: leftW, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
              ${wCell(wParagraph('', { sizePt: 8 }), { widthDxa: rightW, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
            </w:tr>`
          ],
          { bordered: false }
        )
      );
    } else if (hdr.layout === 'kingdom_center_org_left_photo') {
      parts.push(
        wParagraph('ព្រះរាជាណាចក្រកម្ពុជា', { font: FONT_MOUL, sizePt: kPt, align: 'center', color: '000000' }),
        wParagraph('ជាតិ   សាសនា   ព្រះមហាក្សត្រ', { font: FONT_MOUL, sizePt: mPt, align: 'center', color: '000000' }),
        wTacteingDividerParagraph({ sizePt: 26, color: '000000' })
      );
      const photoW = 1220; // ~78px (21.5mm) authentic 4x6 photo box proportion on A4
      const rightGapW = Math.round((Number(hdr.photoBox?.offsetRightPx) || 0) * 15);
      const gapW = 400;
      const leftW = contentW - photoW - gapW - rightGapW;
      const leftBlocks = (hdr.leftLines || []).map((ln) =>
        wParagraph(ln.text || '', {
          font: FONT_MOUL,
          sizePt: ln.isMain ? 10.5 : 10.2,
          align: hdr.leftAlign || 'left',
          color: '000000',
          spaceAfter: hdr.leftLineHeight ? 65 : 20
        })
      );
      const colWidths = rightGapW > 0 ? [leftW, gapW, photoW, rightGapW] : [leftW, gapW, photoW];
      parts.push(
        wTable(
          colWidths,
          [
            `<w:tr>
              <w:trPr><w:trHeight w:val="1480" w:hRule="atLeast"/></w:trPr>
              ${wCell(leftBlocks.join('') || wParagraph('', { sizePt: 8 }), { widthDxa: leftW, vAlign: hdr.leftPadTop ? 'center' : 'top', marginsDxa: ZERO_MARGINS })}
              ${wCell(wParagraph('', { sizePt: 6 }), { widthDxa: gapW, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
              ${buildBorderedPhotoBoxCell(hdr.photoBox, photoW)}
              ${rightGapW > 0 ? wCell(wParagraph('', { sizePt: 6 }), { widthDxa: rightGapW, vAlign: 'top', marginsDxa: ZERO_MARGINS }) : ''}
            </w:tr>`
          ],
          { bordered: false }
        )
      );
    } else if (hdr.layout === 'two_col_official') {
      const leftW = Math.round(contentW * 0.54);
      const rightW = contentW - leftW;
      const leftBlocks = [wParagraph('', { sizePt: 8, spaceAfter: 60 })];
      (hdr.leftLines || []).forEach((ln) => {
        leftBlocks.push(
          wParagraph(ln.text || '', {
            font: FONT_MOUL,
            sizePt: ln.isMain ? 10.5 : 10.2,
            align: 'center',
            color: '000000'
          })
        );
      });
      if (hdr.docNoLine) {
        leftBlocks.push(
          wParagraph(hdr.docNoLine, {
            font: FONT_SIEMREAP,
            sizePt: metaPt,
            align: 'center',
            color: '000000',
            spaceBefore: 20
          })
        );
      }
      const rightBlocks = [
        wParagraph('ព្រះរាជាណាចក្រកម្ពុជា', { font: FONT_MOUL, sizePt: 11.8, align: 'center', color: '000000' }),
        wParagraph('ជាតិ  សាសនា  ព្រះមហាក្សត្រ', { font: FONT_MOUL, sizePt: 10.8, align: 'center', color: '000000' }),
        wTacteingDividerParagraph({ sizePt: 26, color: '000000' })
      ];
      parts.push(
        wTable(
          [leftW, rightW],
          [
            `<w:tr>
              ${wCell(leftBlocks.join(''), { widthDxa: leftW, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
              ${wCell(rightBlocks.join(''), { widthDxa: rightW, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
            </w:tr>`
          ],
          { bordered: false }
        )
      );
    }
  }

  const renderSigLineWord = (item) => {
    if (!item) return '';
    if (item.kind === 'runs' && Array.isArray(item.runs)) {
      return wMultiRunParagraph(mapTypedRuns(item.runs, metaPt), {
        align: 'center',
        spaceBefore: item.marginTop ? item.marginTop * 12 : 0
      });
    }
    const isMoul = item.kind === 'mottoMoul' || item.kind === 'sigTitle';
    const sizePt =
      item.kind === 'sigTitle'
        ? 11.2
        : item.kind === 'mottoMoul'
          ? 10.8
          : item.kind === 'dateFilled'
            ? 10.8
            : metaPt;
    return wParagraph(item.text || '', {
      font: isMoul ? FONT_MOUL : FONT_SIEMREAP,
      sizePt,
      align: 'center',
      color: '000000',
      spaceBefore: item.marginTop ? item.marginTop * 12 : 0
    });
  };

  // 2. Body Blocks (1:1 order with <AdminBlueprintSheet />)
  (blueprint.blocks || []).forEach((blk) => {
    if (!blk) return;

    if (blk.type === 'titleBlock') {
      const lines = blk.lines || [];
      lines.forEach((ln, idx) => {
        const sizePt = ln.role === 'titleMain' ? 12 : ln.role === 'titleSchool' ? 10.8 : 11.2;
        const spaceBefore = idx === 0 ? Math.max(40, (blk.marginTop || 0) * 10) : (ln.marginTop || 0) * 10;
        const spaceAfter = idx === lines.length - 1 ? Math.max(60, (blk.marginBottom ?? 10) * 8) : 20;
        if (Array.isArray(ln.runs)) {
          parts.push(
            wMultiRunParagraph(mapTypedRuns(ln.runs, sizePt), {
              align: 'center',
              spaceBefore,
              spaceAfter
            })
          );
        } else {
          parts.push(
            wParagraph(ln.text || '', {
              font: FONT_MOUL,
              sizePt,
              align: 'center',
              color: '000000',
              spaceBefore,
              spaceAfter
            })
          );
        }
      });
      return;
    }

    if (blk.type === 'sectionHeading') {
      parts.push(
        wParagraph(blk.text || '', {
          font: FONT_MOUL,
          sizePt: 11.2,
          align: 'left',
          color: '000000',
          spaceBefore: Math.max(40, (blk.marginTop || 0) * 10),
          spaceAfter: 30
        })
      );
      return;
    }

    if (blk.type === 'justified') {
      const rawText = String(blk.text ?? '');
      if (!rawText.trim()) return;
      const firstLineTwips = blk.firstLineIndent ? Math.round(blk.firstLineIndent * 15) : 0;
      const runs = buildHighlightedRuns(rawText, [], bodyPt, FONT_SIEMREAP, false).map((r) => ({
        ...r,
        color: '000000'
      }));
      parts.push(
        wMultiRunParagraph(runs, {
          align: 'both',
          firstLine: firstLineTwips,
          spaceBefore: blk.marginTop ? blk.marginTop * 10 : 0,
          spaceAfter: Math.max(40, (blk.marginBottom ?? 8) * 8),
          lineSpacing: 276
        })
      );
      return;
    }

    if (blk.type === 'plainLines') {
      const indentLeft = Number(blk.leftIndentTwips) || (blk.paddingLeft ? Math.round(blk.paddingLeft * 15) : 0);
      const lines = blk.lines || [];
      lines.forEach((ln, idx) => {
        const isLast = idx === lines.length - 1;
        const spaceAfter = isLast ? Math.max(40, (blk.marginBottom ?? 6) * 8) : 25;
        if (Array.isArray(ln.runs)) {
          parts.push(
            wMultiRunParagraph(mapTypedRuns(ln.runs, bodyPt), {
              align: 'left',
              indentLeft,
              spaceAfter,
              lineSpacing: 276
            })
          );
        } else {
          parts.push(
            wParagraph(ln.text || '', {
              font: FONT_SIEMREAP,
              sizePt: bodyPt,
              bold: Boolean(blk.bold || ln.bold),
              align: 'left',
              color: '000000',
              indentLeft,
              spaceAfter,
              lineSpacing: 276
            })
          );
        }
      });
      return;
    }

    if (blk.type === 'bulletList') {
      if (blk.heading) {
        parts.push(
          wParagraph(blk.heading, {
            font: FONT_SIEMREAP,
            sizePt: bodyPt,
            bold: true,
            align: 'left',
            color: '000000',
            spaceBefore: Math.max(40, (blk.marginTop || 0) * 8),
            spaceAfter: 25
          })
        );
      }
      const indentLeft = Number(blk.leftIndentTwips) || 420;
      const items = blk.items || [];
      items.forEach((it, idx) => {
        const spaceAfter = idx === items.length - 1 ? 50 : 20;
        if (Array.isArray(it.runs)) {
          parts.push(
            wMultiRunParagraph(mapTypedRuns(it.runs, bodyPt), {
              align: 'left',
              indentLeft,
              spaceAfter,
              lineSpacing: 276
            })
          );
        } else {
          parts.push(
            wParagraph(it.text || '', {
              font: FONT_SIEMREAP,
              sizePt: bodyPt,
              align: 'left',
              color: '000000',
              indentLeft,
              spaceAfter,
              lineSpacing: 276
            })
          );
        }
      });
      return;
    }

    if (blk.type === 'infoGrid') {
      const padLeft = blk.paddingX ? Math.round(blk.paddingX * 15) : 90;
      const labelW = Number(blk.labelWidthTwips) || 2650;
      const colonW = 240;
      const valW = Math.max(2000, contentW - padLeft - labelW - colonW);
      const rowsXml = (blk.rows || []).map((row) => {
        const lblXml = wParagraph(row.label || '', {
          font: FONT_SIEMREAP,
          sizePt: bodyPt,
          bold: Boolean(blk.boldLabels),
          align: 'left',
          color: '000000',
          spaceAfter: 35,
          lineSpacing: 276
        });
        const colonXml = wParagraph('៖', {
          font: FONT_SIEMREAP,
          sizePt: bodyPt,
          align: 'center',
          color: '000000',
          spaceAfter: 35,
          lineSpacing: 276
        });
        const valParas = [];
        if (Array.isArray(row.valueRuns)) {
          valParas.push(
            wMultiRunParagraph(mapTypedRuns(row.valueRuns, bodyPt), {
              align: 'left',
              spaceAfter: (row.subLines || []).length > 0 ? 15 : 35,
              lineSpacing: 276
            })
          );
        } else {
          valParas.push(
            wParagraph(row.valueText || '', {
              font: FONT_SIEMREAP,
              sizePt: bodyPt,
              align: 'left',
              color: '000000',
              spaceAfter: (row.subLines || []).length > 0 ? 15 : 35,
              lineSpacing: 276
            })
          );
        }
        (row.subLines || []).forEach((sl, sIdx, arr) => {
          valParas.push(
            wParagraph(sl, {
              font: FONT_SIEMREAP,
              sizePt: bodyPt,
              align: 'left',
              color: '000000',
              spaceAfter: sIdx === arr.length - 1 ? 35 : 15,
              lineSpacing: 276
            })
          );
        });
        return `<w:tr>
          ${wCell(wParagraph('', { sizePt: 6 }), { widthDxa: padLeft, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
          ${wCell(lblXml, { widthDxa: labelW, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
          ${wCell(colonXml, { widthDxa: colonW, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
          ${wCell(valParas.join(''), { widthDxa: valW, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
        </w:tr>`;
      });
      if (rowsXml.length > 0) {
        parts.push(wTable([padLeft, labelW, colonW, valW], rowsXml, { bordered: false }));
      }
      return;
    }

    if (blk.type === 'hangingField') {
      const labelW = Number(blk.labelWidthTwips) || 1320;
      const colonW = 240;
      const valW = Math.max(2000, contentW - labelW - colonW);
      const lblXml = wParagraph(blk.label || '', {
        font: blk.labelMoul ? FONT_MOUL : FONT_SIEMREAP,
        sizePt: blk.labelMoul ? 11.2 : bodyPt,
        bold: !blk.labelMoul,
        align: 'left',
        color: '000000',
        spaceAfter: Math.max(40, (blk.marginBottom ?? 10) * 6),
        lineSpacing: 276
      });
      const colonXml = wParagraph('៖', {
        font: FONT_SIEMREAP,
        sizePt: bodyPt,
        align: 'center',
        color: '000000',
        spaceAfter: Math.max(40, (blk.marginBottom ?? 10) * 6),
        lineSpacing: 276
      });
      let valXml;
      if (Array.isArray(blk.valueRuns)) {
        valXml = wMultiRunParagraph(mapTypedRuns(blk.valueRuns, bodyPt), {
          align: 'left',
          spaceAfter: Math.max(40, (blk.marginBottom ?? 10) * 6),
          lineSpacing: 276
        });
      } else {
        const raw = String(blk.inlineFormattedText ?? blk.valueText ?? '');
        const runs = buildHighlightedRuns(raw, [], bodyPt, FONT_SIEMREAP, false).map((r) => ({
          ...r,
          color: '000000'
        }));
        valXml = wMultiRunParagraph(runs, {
          align: 'left',
          spaceAfter: Math.max(40, (blk.marginBottom ?? 10) * 6),
          lineSpacing: 276
        });
      }
      parts.push(
        wTable(
          [labelW, colonW, valW],
          [
            `<w:tr>
              ${wCell(lblXml, { widthDxa: labelW, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
              ${wCell(colonXml, { widthDxa: colonW, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
              ${wCell(valXml, { widthDxa: valW, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
            </w:tr>`
          ],
          { bordered: false }
        )
      );
      return;
    }

    if (blk.type === 'signatures') {
      parts.push(wParagraph('', { sizePt: 8, spaceAfter: 80 }));
      if (blk.layout === 'center_date_dual' && Array.isArray(blk.centerDateLines)) {
        blk.centerDateLines.forEach((ln, idx, arr) => {
          parts.push(
            wParagraph(ln.text || '', {
              font: FONT_SIEMREAP,
              sizePt: ln.kind === 'dateFilled' ? 10.8 : metaPt,
              align: 'center',
              color: '000000',
              spaceAfter: idx === arr.length - 1 ? 100 : 20
            })
          );
        });
      }
      const leftLines = blk.leftLines || [];
      const rightLines = blk.rightLines || [];
      const hasLeft = leftLines.length > 0;
      const leftW = hasLeft ? Math.round(contentW * ((blk.leftWidthPct || 48) / 100)) : Math.round(contentW * 0.44);
      const rightW = contentW - leftW;
      const padLeftTop = Boolean(hasLeft && (blk.leftPadTop ?? 0) > 0);
      const leftXml = hasLeft
        ? [
            ...(padLeftTop ? [wParagraph('', { sizePt: 8, spaceAfter: 80 })] : []),
            ...leftLines.map(renderSigLineWord)
          ].join('')
        : wParagraph('', { sizePt: 8 });
      const rightXml =
        rightLines.length > 0 ? rightLines.map(renderSigLineWord).join('') : wParagraph('', { sizePt: 8 });
      parts.push(
        wTable(
          [leftW, rightW],
          [
            `<w:tr>
              ${wCell(leftXml, { widthDxa: leftW, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
              ${wCell(rightXml, { widthDxa: rightW, vAlign: 'top', marginsDxa: ZERO_MARGINS })}
            </w:tr>`
          ],
          { bordered: false }
        )
      );
    }
  });

  return { bodyXml: parts.join(''), pageSize, pageMargins };
}

async function convertPhotoDataUrlToPngBytes(photoSrc) {
  if (
    !photoSrc ||
    typeof photoSrc !== 'string' ||
    (!photoSrc.startsWith('data:image/') && !photoSrc.startsWith('https://') && !photoSrc.startsWith('http://'))
  ) {
    return null;
  }
  try {
    let imgSrc = photoSrc;
    let objectUrlToRevoke = null;
    if (photoSrc.startsWith('http://') || photoSrc.startsWith('https://')) {
      const res = await fetch(photoSrc, { mode: 'cors' });
      if (!res.ok) return null;
      const blob = await res.blob();
      objectUrlToRevoke = URL.createObjectURL(blob);
      imgSrc = objectUrlToRevoke;
    }
    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('image decode failed'));
        el.src = imgSrc;
      });
      const w = img.naturalWidth || 312;
      const h = img.naturalHeight || 384;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(img, 0, 0, w, h);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob) return null;
      return new Uint8Array(await blob.arrayBuffer());
    } finally {
      if (objectUrlToRevoke) URL.revokeObjectURL(objectUrlToRevoke);
    }
  } catch {
    return null;
  }
}

export async function exportAdminBlueprintToWord(
  blueprint,
  { fileName = 'ឯកសាររដ្ឋបាល.docx', mobileWysiwyg = false } = {}
) {
  if (!blueprint) return;
  const rawPhotoUrl = blueprint?.header?.photoBox?.photoDataUrl || '';
  const [tacteingOdttf, embeddedFonts, photoPngBytes] = await Promise.all([
    mobileWysiwyg ? Promise.resolve(null) : loadTacteingOdttfBytes(),
    mobileWysiwyg ? loadMobileEmbeddedFonts(['tacteing', 'moul', 'siemreap']) : Promise.resolve(null),
    rawPhotoUrl ? convertPhotoDataUrlToPngBytes(rawPhotoUrl) : Promise.resolve(null)
  ]);
  const hasEmbeddedPhoto = Boolean(photoPngBytes && photoPngBytes.length > 0);
  const { bodyXml, pageSize, pageMargins } = buildAdminBlueprintWordXml(blueprint, { hasEmbeddedPhoto });
  downloadDocxDocument(bodyXml, fileName, hasEmbeddedPhoto ? photoPngBytes : null, {
    ...(mobileWysiwyg ? { embeddedFonts } : { tacteingOdttf }),
    pageSize,
    pageMargins
  });
}

/**
 * Export Official Student Enrollment Form (ពាក្យសុំចុះឈ្មោះចូលរៀន — Image 3 1:1) to Word (.docx).
 * Strictly isolated additive function — zero impact on legacy exporters.
 */
export async function exportStudentEnrollFormToWord(
  student,
  { gradeKey = '', activeYear = '2026', useKhmerNumerals = true, fileName = 'ពាក្យសុំចុះឈ្មោះចូលរៀន.docx', mobileWysiwyg = false, template = null } = {}
) {
  const tSrc = template && typeof template === 'object' ? template : {};
  const isLegacyV1 = !tSrc.templateVersion || Number(tSrc.templateVersion) < 2;
  const isLegacyV2 = !tSrc.templateVersion || Number(tSrc.templateVersion) < 3;
  const isLegacyTitlePair =
    isLegacyV1 &&
    String(tSrc.mainTitle ?? '').trim() === 'ពាក្យសុំចុះឈ្មោះ' &&
    String(tSrc.schoolSubtitle ?? '').trim() === 'ចូលរៀនសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង';
  const isLegacyV2Subtitle =
    isLegacyV2 &&
    String(tSrc.schoolSubtitle ?? '').trim() === 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង';
  const isLegacyV2Recipient =
    isLegacyV2 &&
    String(tSrc.greetingRecipient ?? '').trim() === 'ព្រះនាយកពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង';
  const isLegacyV2Body1 =
    isLegacyV2 &&
    String(tSrc.bodyParagraph1Prefix ?? '').trim() ===
      'សូមព្រះនាយក ព្រះមេត្តាអនុញ្ញាតចុះឈ្មោះ ខ្ញុំករុណាក្នុងបញ្ជីសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ដើម្បីសិក្សាបន្ត ក្នុងឆ្នាំ';
  const rawAtts = Array.isArray(tSrc.attachments)
    ? tSrc.attachments.filter((a) => a && typeof a === 'object').map((a) => ({ label: String(a.label ?? ''), unit: String(a.unit ?? '') }))
    : null;
  const isLegacySingleAtt =
    isLegacyV1 &&
    Array.isArray(rawAtts) &&
    rawAtts.length === 1 &&
    rawAtts[0].label.trim() === '១.សំបុត្របញ្ជាក់កំណើត' &&
    rawAtts[0].unit.trim() === '១ច្បាប់។';
  const defaultAtts = [
    { label: '១.សំបុត្របញ្ជាក់កំណើត', unit: '១ច្បាប់។' },
    { label: '២.រូបថត ៤×៦', unit: '៤សន្លឹក។' }
  ];
  const tpl = {
    mainTitle: isLegacyTitlePair
      ? 'ពាក្យសុំចុះឈ្មោះចូលរៀន'
      : tSrc.mainTitle !== undefined
        ? String(tSrc.mainTitle)
        : 'ពាក្យសុំចុះឈ្មោះចូលរៀន',
    schoolSubtitle:
      isLegacyTitlePair || isLegacyV2Subtitle
        ? 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម'
        : tSrc.schoolSubtitle !== undefined
          ? String(tSrc.schoolSubtitle)
          : 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម',
    greetingTop: tSrc.greetingTop !== undefined ? String(tSrc.greetingTop) : 'ក្រាបថ្វាយបង្គំ',
    greetingRecipient: isLegacyV2Recipient
      ? 'ព្រះនាយកពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម'
      : tSrc.greetingRecipient !== undefined
        ? String(tSrc.greetingRecipient)
        : 'ព្រះនាយកពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម',
    salutation: tSrc.salutation !== undefined ? String(tSrc.salutation) : 'ជាទីគោរពសក្ការ!',
    bodyParagraph1Prefix: isLegacyV2Body1
      ? 'សូមព្រះនាយក ព្រះមេត្តាអនុញ្ញាតចុះឈ្មោះ ខ្ញុំករុណាក្នុងបញ្ជីសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ដើម្បីសិក្សាបន្ត ក្នុងឆ្នាំ'
      : tSrc.bodyParagraph1Prefix !== undefined
        ? String(tSrc.bodyParagraph1Prefix)
        : 'សូមព្រះនាយក ព្រះមេត្តាអនុញ្ញាតចុះឈ្មោះ ខ្ញុំករុណាក្នុងបញ្ជីសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ដើម្បីសិក្សាបន្ត ក្នុងឆ្នាំ',
    bodyParagraph2:
      tSrc.bodyParagraph2 !== undefined
        ? String(tSrc.bodyParagraph2)
        : 'អាស្រ័យដូចបានប្រគេនខាងលើ សូម ព្រះគ្រូចៅអធិការ និមន្តពិនិត្យ និងសម្រេចដោយសេចក្តីអនុគ្រោះ។',
    bodyParagraph3:
      tSrc.bodyParagraph3 !== undefined
        ? String(tSrc.bodyParagraph3)
        : 'សូមព្រះចៅអធិការទទួលយកនូវសេចក្តីគោរពដ៏ខ្ពង់ខ្ពស់ពីខ្ញុំព្រះករុណា។',
    attachmentsHeading: tSrc.attachmentsHeading !== undefined ? String(tSrc.attachmentsHeading) : 'សូមភ្ជាប់មកជាមួយនូវ៖',
    attachments: isLegacySingleAtt ? defaultAtts : rawAtts || defaultAtts,
    defaultPlace: tSrc.defaultPlace !== undefined ? String(tSrc.defaultPlace) : 'ខេមវ័ន',
    signatureTitle: tSrc.signatureTitle !== undefined ? String(tSrc.signatureTitle) : 'ហត្ថលេខា និងឈ្មោះសាមីខ្លួន'
  };
  const fmt = (v) => (useKhmerNumerals ? toKhmerDigits(v) : String(v ?? ''));
  const yNum = parseInt(String(activeYear || '2026').replace(/[^0-9]/g, ''), 10) || 2026;
  const yKh = fmt(yNum);
  const yNextKh = fmt(yNum + 1);
  const rec = student || {};
  const isBlank = !String(rec.name || '').trim();
  const fill = (v, dots) => (String(v || '').trim() ? String(v).trim() : dots);

  const rawDob = String(rec.dob || '').trim();
  let dobDay = '';
  let dobMonth = '';
  let dobYear = '';
  const mDmy = rawDob.replace(/[០-៩]/g, (c) => String('០១២៣៤៥៦៧៨៩'.indexOf(c))).match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (mDmy) {
    const khMonths = ['មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា', 'កក្កដា', 'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ'];
    dobDay = fmt(String(parseInt(mDmy[1], 10)).padStart(2, '0'));
    dobMonth = khMonths[parseInt(mDmy[2], 10) - 1] || fmt(mDmy[2]);
    dobYear = fmt(mDmy[3]);
  }

  const gRaw = String(gradeKey || rec.targetGradeKey || '').trim();
  const gradeText =
    gRaw === 'k' ? 'មត្តេយ្យ' : gRaw === 'g1' ? fmt('1') : gRaw === 'g2' ? fmt('2') : gRaw === 'g3' ? fmt('3') : '';

  const rawRank = String(rec.monkRank || rec.monkStatus || '').trim();
  const isBhikkhu = rawRank === 'ភិក្ខុ';
  const isSamanera = rawRank === 'សាមណេរ' || (!rawRank && !isBlank && rec.gender === 'បព្វជិត');
  const chk = (b) => (b ? '☑' : '☐');
  const rawDocType = String(rec.monkDocType || '').trim();
  const isChhaya = rawDocType === 'ឆាយា' || (!rawDocType && isBhikkhu && Boolean(rec.monkDocNo));
  const isSanghaDika = rawDocType === 'សង្ឃដីកា' || (!rawDocType && !isBhikkhu && Boolean(rec.monkDocNo));
  const rawRole = String(rec.studentRole || '').trim();
  const isLayGender = rec.gender === 'ប្រុស' || rec.gender === 'ស្រី' || rec.gender === 'គ្រហស្ថ';
  const isLayStd = rawRole === 'សិស្ស' || rawRole === 'និស្សិត' || (!rawRole && !isBlank && isLayGender);
  const isMonkStd = rawRole === 'សមណៈសិស្ស' || (!rawRole && !isBlank && !isLayGender);

  const parentPhones = [];
  const abbotPhones = [];
  const collectP = (n, o) => {
    const c = String(n || '').trim();
    if (!c) return;
    if (o === 'abbot') abbotPhones.push(c);
    else parentPhones.push(c);
  };
  const pO1 = rec.guardianPhoneOwner === 'abbot' ? 'abbot' : rec.guardianType === 'abbot' && !rec.guardianPhoneOwner ? 'abbot' : 'parents';
  const pO2 = rec.secondaryPhoneOwner === 'abbot' || rec.secondaryPhoneOwner === 'parents' ? rec.secondaryPhoneOwner : pO1 === 'abbot' ? 'parents' : 'abbot';
  const pO3 = rec.thirdPhoneOwner === 'parents' ? 'parents' : 'abbot';
  collectP(rec.guardianPhone, pO1);
  collectP(rec.secondaryPhone, pO2);
  collectP(rec.thirdPhone, pO3);

  const [tacteingOdttf, embeddedFonts, photoPngBytes] = await Promise.all([
    mobileWysiwyg ? Promise.resolve(null) : loadTacteingOdttfBytes(),
    mobileWysiwyg ? loadMobileEmbeddedFonts(['tacteing', 'moul', 'siemreap']) : Promise.resolve(null),
    rec.photoUrl ? convertPhotoDataUrlToPngBytes(rec.photoUrl) : Promise.resolve(null)
  ]);
  const hasPhoto = Boolean(photoPngBytes && photoPngBytes.length > 0);

  const pageSize = { w: 11906, h: 16838 };
  const pageMargins = { top: 560, right: 640, bottom: 520, left: 640, header: 360, footer: 360 };
  const contentW = pageSize.w - pageMargins.left - pageMargins.right;
  const ZERO_M = { top: 0, bottom: 0, left: 0, right: 0 };
  const bodyPt = 10.8;

  const sideW = 1650;
  const centerW = contentW - sideW * 2;
  const photoBorder = 'w:val="single" w:sz="6" w:space="0" w:color="475569"';
  const photoCellContent = hasPhoto
    ? wLogoParagraph(840000, { align: 'center', heightEmu: 1020000 })
    : wParagraph('រូបថត ៤×៦', { font: FONT_SIEMREAP, sizePt: 9.5, align: 'center', color: '64748B' });
  const photoCellXml = `<w:tc>
    <w:tcPr>
      <w:tcW w:w="${sideW}" w:type="dxa"/>
      <w:tcBorders><w:top ${photoBorder}/><w:left ${photoBorder}/><w:bottom ${photoBorder}/><w:right ${photoBorder}/></w:tcBorders>
      <w:tcMar><w:top w:w="25" w:type="dxa"/><w:bottom w:w="25" w:type="dxa"/><w:left w:w="25" w:type="dxa"/><w:right w:w="25" w:type="dxa"/></w:tcMar>
      <w:vAlign w:val="center"/>
    </w:tcPr>
    ${photoCellContent}
  </w:tc>`;

  const hdrCenter = [
    wParagraph('ព្រះរាជាណាចក្រកម្ពុជា', { font: FONT_MOUL, sizePt: 11.8, align: 'center', color: '000000' }),
    wParagraph('ជាតិ  សាសនា  ព្រះមហាក្សត្រ', { font: FONT_MOUL, sizePt: 10.8, align: 'center', color: '000000' }),
    wTacteingDividerParagraph({ sizePt: 26, color: '000000' })
  ].join('');

  const parts = [];
  parts.push(
    wTable(
      [sideW, centerW, sideW],
      [`<w:tr>${wCell(wParagraph('', { sizePt: 6 }), { widthDxa: sideW, marginsDxa: ZERO_M })}${wCell(hdrCenter, { widthDxa: centerW, vAlign: 'top', marginsDxa: ZERO_M })}${photoCellXml}</w:tr>`],
      { bordered: false }
    )
  );

  if (tpl.mainTitle) {
    parts.push(wParagraph(tpl.mainTitle, { font: FONT_MOUL, sizePt: 12, align: 'center', color: '000000', spaceBefore: 40, spaceAfter: 15 }));
  }
  parts.push(
    wParagraph(
      `${tpl.schoolSubtitle} ${gradeText === 'មត្តេយ្យ' ? `ថ្នាក់ ${gradeText}` : `ថ្នាក់ទី ${fill(gradeText, '........')}`}`,
      { font: FONT_MOUL, sizePt: 10.8, align: 'center', color: '000000', spaceAfter: 80 }
    )
  );

  const lineP = (txt, indent = 0) =>
    wParagraph(txt, { font: FONT_SIEMREAP, sizePt: bodyPt, align: 'left', color: '000000', firstLine: indent, spaceAfter: 30, lineSpacing: 276 });

  parts.push(lineP(`ខ្ញុំព្រះករុណាគោត្តនាម-នាម ${fill(rec.name, '..............................')} អក្សរឡាតាំង ${fill(rec.nameLatin, '........................')} ព្រះជន្ម ${fill(rec.age ? fmt(rec.age) : '', '........')}`, 420));
  parts.push(lineP(`ភិក្ខុ ${chk(isBhikkhu)}  សាមណេរ ${chk(isSamanera)}  កើតថ្ងៃទី ${fill(dobDay, '..........')} ខែ ${fill(dobMonth, '..............')} ឆ្នាំ ${fill(dobYear, '..........')} ភូមិ ${fill(rec.village, '........................')}`));
  parts.push(lineP(`ឃុំ/សង្កាត់ ${fill(rec.commune, '........................')} ស្រុក/ខណ្ឌ ${fill(rec.district, '........................')} រាជធានី/ខេត្ត ${fill(rec.province, '........................')}`));
  parts.push(lineP(`បួសជា៖ ភិក្ខុ ${chk(isBhikkhu)}  សាមណេរ ${chk(isSamanera)}  បាន ${fill(rec.vassa ? fmt(rec.vassa) : '', '........')} វស្សា នៅវត្ត ${fill(rec.templeName, '....................................')}`));
  parts.push(lineP(`ភូមិ ${fill(rec.templeVillage, '........................')} ឃុំ/សង្កាត់ ${fill(rec.templeCommune, '........................')} ស្រុក/ក្រុង ${fill(rec.templeDistrict, '........................')}`));
  parts.push(lineP(`រាជធានី/ខេត្ត ${fill(rec.templeProvince, '........................')} កាន់លេខសង្ឃដីកា ${chk(isSanghaDika)}  ឆាយា ${chk(isChhaya)}  ${fill(rec.monkDocNo ? fmt(rec.monkDocNo) : '', '..........................')}`));
  parts.push(lineP(`ជាសមណៈសិស្ស ${chk(isMonkStd)}  សិស្ស ${chk(isLayStd)}  នៅ ${fill(rec.studyPlace || (!isBlank ? 'វត្តខេមវ័ន (បឹងស្នាយ)' : ''), '........................................')} ថ្នាក់ឆ្នាំទី ${fill(rec.studyYear || (!isBlank ? gradeText : ''), '........')}`));
  parts.push(lineP(`ទូរស័ព្ទអាណាព្យាបាលលេខ៖ ${fill(parentPhones.join(' , '), '............................................................................')}`));
  parts.push(lineP(`ទូរស័ព្ទព្រះចៅអធិការវត្តលេខ៖ ${fill(abbotPhones.join(' , '), '........................................................................')}`));

  if (tpl.greetingTop) {
    parts.push(wParagraph(tpl.greetingTop, { font: FONT_MOUL, sizePt: 11, align: 'center', color: '000000', spaceBefore: 80, spaceAfter: 15 }));
  }
  if (tpl.greetingRecipient) {
    parts.push(wParagraph(tpl.greetingRecipient, { font: FONT_MOUL, sizePt: 11, align: 'center', color: '000000', spaceAfter: 25 }));
  }
  if (tpl.salutation) {
    parts.push(wParagraph(tpl.salutation, { font: FONT_MOUL, sizePt: 10.5, align: 'right', color: '000000', spaceAfter: 60 }));
  }

  if (tpl.bodyParagraph1Prefix) {
    parts.push(
      wParagraph(
        `${tpl.bodyParagraph1Prefix} ${isBlank ? '២០២...... ២០២......' : `${yKh}-${yNextKh}`}។`,
        { font: FONT_SIEMREAP, sizePt: bodyPt, align: 'both', firstLine: 500, color: '000000', spaceAfter: 35, lineSpacing: 276 }
      )
    );
  }
  if (tpl.bodyParagraph2) {
    parts.push(
      wParagraph(
        tpl.bodyParagraph2,
        { font: FONT_SIEMREAP, sizePt: bodyPt, align: 'both', firstLine: 500, color: '000000', spaceAfter: 35, lineSpacing: 276 }
      )
    );
  }
  if (tpl.bodyParagraph3) {
    parts.push(
      wParagraph(
        tpl.bodyParagraph3,
        { font: FONT_SIEMREAP, sizePt: bodyPt, align: 'both', firstLine: 500, color: '000000', spaceAfter: 60, lineSpacing: 276 }
      )
    );
  }

  if (tpl.attachmentsHeading) {
    parts.push(wParagraph(tpl.attachmentsHeading, { font: FONT_MOUL, sizePt: 10.5, align: 'left', color: '000000', spaceAfter: 25 }));
  }
  tpl.attachments.forEach((att) => {
    const lbl = String(att?.label || '').trim();
    const unit = String(att?.unit || '').trim();
    if (!lbl && !unit) return;
    parts.push(lineP(`${lbl}...............................................................................${unit ? ` ${unit}` : ''}`));
  });

  const lunarText = String(rec.enrollLunarDate || '').trim() || `ថ្ងៃ..................... ខែ.............. ឆ្នាំ... ព.ស.${fmt(yNum + 544)}`;
  const placeName = String(rec.enrollPlace || '').trim() || tpl.defaultPlace || 'ខេមវ័ន';
  const solarText = String(rec.enrollSolarDate || '').trim() || `${placeName}, ថ្ងៃទី........... ខែ.............. ឆ្នាំ${yKh}`;
  const leftW = Math.round(contentW * 0.42);
  const rightW = contentW - leftW;
  const rightXml = [
    wParagraph(lunarText, { font: FONT_SIEMREAP, sizePt: 10.2, align: 'center', color: '000000', spaceAfter: 15 }),
    wParagraph(solarText, { font: FONT_SIEMREAP, sizePt: 10.2, align: 'center', color: '000000', spaceAfter: 30 }),
    ...(tpl.signatureTitle
      ? [wParagraph(tpl.signatureTitle, { font: FONT_MOUL, sizePt: 10.8, align: 'center', color: '000000', spaceAfter: isBlank ? 0 : 420 })]
      : []),
    ...(!isBlank ? [wParagraph(rec.name, { font: FONT_SIEMREAP, sizePt: 11, bold: true, align: 'center', color: '000000' })] : [])
  ].join('');
  parts.push(
    wTable(
      [leftW, rightW],
      [`<w:tr>${wCell(wParagraph('', { sizePt: 6 }), { widthDxa: leftW, marginsDxa: ZERO_M })}${wCell(rightXml, { widthDxa: rightW, vAlign: 'top', marginsDxa: ZERO_M })}</w:tr>`],
      { bordered: false }
    )
  );

  downloadDocxDocument(parts.join(''), fileName, hasPhoto ? photoPngBytes : null, {
    ...(mobileWysiwyg ? { embeddedFonts } : { tacteingOdttf }),
    pageSize,
    pageMargins
  });
}
