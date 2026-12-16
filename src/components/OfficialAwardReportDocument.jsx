import React, { useMemo, useRef, useState, useEffect, useLayoutEffect } from 'react';
import KhmerRoyalDivider from './KhmerRoyalDivider';
import ReportEditableZone from './ReportEditableZone';
import {
  AWARD_REPORT_SECTION_LABELS,
  splitStaffDisplayName
} from '../utils/awardCeremonyBuilder';
import { getAdaptiveMoneyFontSize } from '../utils/khmerNumerals';
import { subscribeKhmerFontReady, getKhmerFontVersion } from '../utils/khmerJustifyEngine';

const SIEMREAP_FONT = "'Khmer OS Siemreap', 'Siemreap', 'Battambang', sans-serif";
const MOUL_FONT = "'Khmer OS Muol Light', 'Khmer OS Moul Light', 'Khmer OS Muol', 'Moul', serif";
const MAX_PAGE_CONTENT_PX = 1046;

// Exact column proportions tuned so long monastic titles fit cleanly without orphan wraps
const REPORT_COLS = [
  { key: 'no', width: '5.8%' },
  { key: 'name', width: '25.0%' },
  { key: 'role', width: '13.2%' },
  { key: 'items', width: '30.8%' },
  { key: 'amount', width: '16.6%' },
  { key: 'note', width: '8.6%' }
];

const thCellStyle = {
  fontFamily: MOUL_FONT,
  fontWeight: 400,
  fontSize: 12.2,
  lineHeight: 1.45,
  textAlign: 'center',
  verticalAlign: 'middle',
  padding: '5px 3px',
  color: '#000000',
  background: '#ffffff',
  boxSizing: 'border-box'
};

const groupBannerStyle = {
  fontFamily: MOUL_FONT,
  fontWeight: 400,
  fontSize: 13.5,
  lineHeight: 1.5,
  textAlign: 'center',
  verticalAlign: 'middle',
  padding: '5px 6px',
  color: '#000000',
  background: '#ffffff',
  boxSizing: 'border-box'
};

const tdCellStyle = {
  fontFamily: SIEMREAP_FONT,
  fontWeight: 400,
  fontSize: 13.2,
  lineHeight: 1.45,
  verticalAlign: 'middle',
  padding: '4px 5px',
  color: '#000000',
  background: '#ffffff',
  boxSizing: 'border-box'
};

const tdSummaryBoldStyle = {
  ...tdCellStyle,
  fontWeight: 700,
  fontSize: 13.4,
  padding: '4.5px 6px'
};

function renderStaffName(fullName = '') {
  const { prefix, personal } = splitStaffDisplayName(fullName);
  const len = String(fullName || '').length;
  const fontSize = len > 28 ? 11.4 : len > 22 ? 12.4 : 13.2;
  return (
    <span style={{ fontSize, lineHeight: 1.4 }}>
      {prefix ? <span>{prefix} </span> : null}
      <strong style={{ fontWeight: 700 }}>{personal}</strong>
    </span>
  );
}

/**
 * OfficialAwardReportDocument: Authentic 2-Page A4 Portrait Replica of
 * `របាការណ៍_តារាងរៀបទេយ្យទាក់ចែកគណគ្របគ្រង់_គ្រូ_សិស្ស.docx`
 * - Zero logo on letterhead (per user preference, exact match to source Word file)
 * - Clean Khmer typography & corrected spelling
 * - Comma thousands separators (`៤,២០០,០០០៛`, `៦៦០,០០០៛`)
 * - Smart A4 pagination so multi-row merged summaries NEVER split awkwardly across pages
 */
const OfficialAwardReportDocument = React.memo(function OfficialAwardReportDocument({
  id = 'printable-award-report-document',
  reportModel,
  editMode = false,
  canEdit = true,
  activeEditSection = null,
  onSelectEditSection = null,
  isMobile = false
}) {
  const probeRef = useRef(null);
  const [measured, setMeasured] = useState(null);
  const [fontVersion, setFontVersion] = useState(() => getKhmerFontVersion());

  useEffect(() => subscribeKhmerFontReady(setFontVersion), []);

  // Build reusable section nodes
  const sections = useMemo(() => {
    if (!reportModel || fontVersion < 0) return null;
    const { header, staffGroups, winnerRows, nonWinners, signatures } = reportModel;

    const colgroupNode = (
      <colgroup>
        {REPORT_COLS.map((c) => (
          <col key={c.key} style={{ width: c.width }} />
        ))}
      </colgroup>
    );

    // 1. Header & Title (No Logo — matches source .docx exactly)
    const headerNode = (
      <ReportEditableZone
        editMode={editMode}
        canEdit={canEdit}
        sectionId="report_header"
        label={AWARD_REPORT_SECTION_LABELS.report_header}
        activeSectionId={activeEditSection}
        onSelectSection={onSelectEditSection}
        isMobile={isMobile}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            marginBottom: 4
          }}
        >
          {/* Left: Ministry, School, Location, Doc No (no logo per user instruction) */}
          <div
            style={{
              width: '52%',
              textAlign: 'center',
              paddingTop: 18,
              lineHeight: 1.52,
              color: '#000000'
            }}
          >
            <div style={{ fontFamily: MOUL_FONT, fontSize: 13.5, whiteSpace: 'nowrap' }}>
              {header.ministry}
            </div>
            <div style={{ fontFamily: MOUL_FONT, fontSize: 13.2, lineHeight: 1.52 }}>
              {header.school}
            </div>
            {header.location ? (
              <div style={{ fontFamily: MOUL_FONT, fontSize: 13.2, lineHeight: 1.52 }}>
                {header.location}
              </div>
            ) : null}
            <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 13, marginTop: 1 }}>
              {header.docNo}
            </div>
          </div>

          {/* Right: Kingdom & Motto + Tacteing 3 Divider */}
          <div
            style={{
              width: '44%',
              textAlign: 'center',
              lineHeight: 1.5,
              color: '#000000'
            }}
          >
            <div style={{ fontFamily: MOUL_FONT, fontSize: 15.5, whiteSpace: 'nowrap' }}>
              ព្រះរាជាណាចក្រកម្ពុជា
            </div>
            <div style={{ fontFamily: MOUL_FONT, fontSize: 14.5, whiteSpace: 'nowrap' }}>
              ជាតិ{'\u00A0\u00A0'}សាសនា{'\u00A0\u00A0'}ព្រះមហាក្សត្រ
            </div>
            <div style={{ marginTop: 2 }}>
              <KhmerRoyalDivider width={116} height={8} color="#000000" />
            </div>
          </div>
        </div>

        {/* Centered 3-Line Document Title */}
        <div
          style={{
            textAlign: 'center',
            color: '#000000',
            marginTop: 2,
            marginBottom: 8,
            lineHeight: 1.58
          }}
        >
          <div style={{ fontFamily: MOUL_FONT, fontSize: 15 }}>{header.titleLine1}</div>
          <div style={{ fontFamily: MOUL_FONT, fontSize: 15 }}>{header.titleLine2}</div>
          <div
            style={{
              fontFamily: MOUL_FONT,
              fontSize: 13.2,
              lineHeight: 1.65,
              padding: '0 6px'
            }}
          >
            {header.titleLine3}
          </div>
        </div>
      </ReportEditableZone>
    );

    // 2. Staff & Teachers Table (flattened into rows so overflow across pages stays clean)
    const staffFlatItems = [];
    staffGroups.forEach((grp, gIdx) => {
      staffFlatItems.push({ type: 'group', id: `g-${grp.id}`, title: grp.title, isFirstGroup: gIdx === 0 });
      (grp.rows || []).forEach((row) => {
        staffFlatItems.push({ type: 'row', id: `r-${row.id}`, row });
      });
    });

    const renderStaffTableBlock = (itemsSlice, { includeColHeaders = true, includeSummary = false, key = 'staff-tbl' } = {}) => {
      const sumLines = reportModel.staffSummaryLines || ['—'];
      const firstGroupIdx = itemsSlice.findIndex((it) => it.type === 'group');
      const hasFirstGroupOnTop = includeColHeaders && firstGroupIdx === 0;

      return (
        <ReportEditableZone
          key={key}
          editMode={editMode}
          canEdit={canEdit}
          sectionId="report_staff"
          label={AWARD_REPORT_SECTION_LABELS.report_staff}
          activeSectionId={activeEditSection}
          onSelectSection={onSelectEditSection}
          isMobile={isMobile}
        >
          <table
            className="official-grid"
            style={{
              width: '100%',
              tableLayout: 'fixed',
              borderCollapse: 'separate',
              borderSpacing: 0,
              background: '#ffffff'
            }}
          >
            {colgroupNode}
            <tbody>
              {itemsSlice.map((item, idx) => {
                if (item.type === 'group') {
                  return (
                    <React.Fragment key={item.id}>
                      <tr>
                        <td colSpan={6} style={groupBannerStyle}>
                          {item.title}
                        </td>
                      </tr>
                      {hasFirstGroupOnTop && idx === 0 && (
                        <tr>
                          <th style={thCellStyle}>ល.រ</th>
                          <th style={thCellStyle}>គោត្តនាម.នាម</th>
                          <th style={thCellStyle}>តួនាទី</th>
                          <th style={thCellStyle}>ទេយ្យវត្ថុដែលត្រូវទទួលបាន</th>
                          <th style={thCellStyle}>ចំនួនបច្ច័យ</th>
                          <th style={thCellStyle}>ផ្សេងៗ</th>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                }
                const { row } = item;
                const roleLen = String(row.role || '').length;
                return (
                  <React.Fragment key={item.id}>
                    {includeColHeaders && !hasFirstGroupOnTop && idx === 0 && (
                      <tr>
                        <th style={thCellStyle}>ល.រ</th>
                        <th style={thCellStyle}>គោត្តនាម.នាម</th>
                        <th style={thCellStyle}>តួនាទី</th>
                        <th style={thCellStyle}>ទេយ្យវត្ថុដែលត្រូវទទួលបាន</th>
                        <th style={thCellStyle}>ចំនួនបច្ច័យ</th>
                        <th style={thCellStyle}>ផ្សេងៗ</th>
                      </tr>
                    )}
                    <tr>
                      <td style={{ ...tdCellStyle, textAlign: 'center' }}>{row.noText}</td>
                      <td style={{ ...tdCellStyle, textAlign: 'left', paddingLeft: 6 }}>
                        {renderStaffName(row.name)}
                      </td>
                      <td
                        style={{
                          ...tdCellStyle,
                          textAlign: 'center',
                          fontSize: roleLen > 12 ? 11.4 : 12.6,
                          padding: '4px 3px'
                        }}
                      >
                        {row.role}
                      </td>
                      <td style={{ ...tdCellStyle, textAlign: 'center' }}>{row.items}</td>
                      <td
                        style={{
                          ...tdCellStyle,
                          textAlign: 'right',
                          paddingRight: 6,
                          whiteSpace: 'nowrap',
                          fontSize: getAdaptiveMoneyFontSize(row.amountText, 10.2, 8.2)
                        }}
                      >
                        {row.amountText}
                      </td>
                      <td style={{ ...tdCellStyle, textAlign: 'center', fontSize: 12 }}>{row.note}</td>
                    </tr>
                  </React.Fragment>
                );
              })}

              {includeSummary &&
                sumLines.map((line, sIdx) => (
                  <tr key={`staff-sum-${sIdx}`}>
                    {sIdx === 0 && (
                      <td
                        colSpan={3}
                        rowSpan={sumLines.length}
                        style={{ ...tdSummaryBoldStyle, textAlign: 'center', verticalAlign: 'middle' }}
                      >
                        {reportModel.staffTotalLabel}
                      </td>
                    )}
                    <td style={{ ...tdSummaryBoldStyle, textAlign: 'left', paddingLeft: 8 }}>
                      {line}
                    </td>
                    {sIdx === 0 && (
                      <td
                        rowSpan={sumLines.length}
                        style={{
                          ...tdSummaryBoldStyle,
                          textAlign: 'right',
                          verticalAlign: 'middle',
                          paddingRight: 6,
                          whiteSpace: 'nowrap',
                          fontSize: getAdaptiveMoneyFontSize(reportModel.staffMoneyTotalText, 10.5, 8.2)
                        }}
                      >
                        {reportModel.staffMoneyTotalText}
                      </td>
                    )}
                    <td style={{ ...tdCellStyle, textAlign: 'center' }}></td>
                  </tr>
                ))}
            </tbody>
          </table>
        </ReportEditableZone>
      );
    };

    // 3. Winners Table (5 Ranks + Multi-Row Material Summary — kept together on 1 page so summary NEVER splits!)
    const winSumLines = reportModel.winnerSummaryLines || ['—'];
    const winnersTableNode = (
      <ReportEditableZone
        editMode={editMode}
        canEdit={canEdit}
        sectionId="report_winners"
        label={AWARD_REPORT_SECTION_LABELS.report_winners}
        activeSectionId={activeEditSection}
        onSelectSection={onSelectEditSection}
        isMobile={isMobile}
      >
        <table
          className="official-grid"
          style={{
            width: '100%',
            tableLayout: 'fixed',
            borderCollapse: 'separate',
            borderSpacing: 0,
            background: '#ffffff'
          }}
        >
          {colgroupNode}
          <tbody>
            <tr>
              <td colSpan={6} style={groupBannerStyle}>
                {reportModel.winnersSectionTitle}
              </td>
            </tr>
            <tr>
              <th style={thCellStyle}>ល.រ</th>
              <th style={thCellStyle}>គោត្តនាម.នាម</th>
              <th style={thCellStyle}>ចំនួន</th>
              <th style={thCellStyle}>ទេយ្យវត្ថុដែលត្រូវទទួលបាន</th>
              <th style={thCellStyle}>ចំនួនបច្ច័យ</th>
              <th style={thCellStyle}>ផ្សេងៗ</th>
            </tr>
            {winnerRows.map((w) => (
              <tr key={w.id}>
                <td style={{ ...tdCellStyle, textAlign: 'center' }}>{w.noText}</td>
                <td style={{ ...tdCellStyle, textAlign: 'center' }}>{w.label}</td>
                <td style={{ ...tdCellStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>
                  {w.countDisplay}
                </td>
                <td style={{ ...tdCellStyle, textAlign: 'center', fontSize: 12.6, lineHeight: 1.5 }}>
                  {w.items}
                </td>
                <td
                  style={{
                    ...tdCellStyle,
                    textAlign: 'right',
                    paddingRight: 6,
                    whiteSpace: 'nowrap',
                    fontSize: getAdaptiveMoneyFontSize(w.amountPerStudentText, 10.2, 8.2)
                  }}
                >
                  {w.amountPerStudentText}
                </td>
                <td style={{ ...tdCellStyle, textAlign: 'center', fontSize: 12 }}>{w.note}</td>
              </tr>
            ))}

            {winSumLines.map((line, sIdx) => (
              <tr key={`win-sum-${sIdx}`}>
                {sIdx === 0 && (
                  <td
                    colSpan={3}
                    rowSpan={winSumLines.length}
                    style={{ ...tdSummaryBoldStyle, textAlign: 'center', verticalAlign: 'middle' }}
                  >
                    {reportModel.winnersTotalLabel}
                  </td>
                )}
                <td style={{ ...tdSummaryBoldStyle, textAlign: 'left', paddingLeft: 8 }}>
                  {line}
                </td>
                {sIdx === 0 && (
                  <td
                    rowSpan={winSumLines.length}
                    style={{
                      ...tdSummaryBoldStyle,
                      textAlign: 'right',
                      verticalAlign: 'middle',
                      paddingRight: 6,
                      whiteSpace: 'nowrap',
                      fontSize: getAdaptiveMoneyFontSize(reportModel.winnersMoneyTotalText, 10.5, 8.2)
                    }}
                  >
                    {reportModel.winnersMoneyTotalText}
                  </td>
                )}
                {sIdx === 0 && (
                  <td rowSpan={winSumLines.length} style={{ ...tdCellStyle, textAlign: 'center' }}></td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </ReportEditableZone>
    );

    // 4. Non-Winners Table (joined cleanly below Winners Table when on the same page)
    const renderNonWinnersNode = (joinedDirectlyBelow = true) => (
      <ReportEditableZone
        editMode={editMode}
        canEdit={canEdit}
        sectionId="report_non_winners"
        label={AWARD_REPORT_SECTION_LABELS.report_non_winners}
        activeSectionId={activeEditSection}
        onSelectSection={onSelectEditSection}
        isMobile={isMobile}
      >
        <table
          className={`official-grid${joinedDirectlyBelow ? ' official-grid-joined-below' : ''}`}
          style={{
            width: '100%',
            tableLayout: 'fixed',
            borderCollapse: 'separate',
            borderSpacing: 0,
            background: '#ffffff'
          }}
        >
          {colgroupNode}
          <tbody>
            <tr>
              <td colSpan={6} style={groupBannerStyle}>
                {nonWinners.sectionTitle}
              </td>
            </tr>
            <tr>
              <td style={{ ...tdCellStyle, textAlign: 'center' }}>
                {reportModel.useKhmerNumerals ? '១' : '1'}
              </td>
              <td colSpan={2} style={{ ...tdCellStyle, textAlign: 'left', paddingLeft: 6 }}>
                {nonWinners.rowLabel}
              </td>
              <td style={{ ...tdCellStyle, textAlign: 'center' }}>{nonWinners.itemsPerStudent}</td>
              <td style={{ ...tdCellStyle, textAlign: 'right' }}></td>
              <td style={{ ...tdCellStyle, textAlign: 'center', fontSize: 12 }}>{nonWinners.note}</td>
            </tr>
            <tr>
              <td colSpan={3} style={{ ...tdSummaryBoldStyle, textAlign: 'center', fontSize: 12.6 }}>
                {nonWinners.summaryLabel}
              </td>
              <td style={{ ...tdSummaryBoldStyle, textAlign: 'center', fontSize: 12.8 }}>
                {nonWinners.summaryItemsText}
              </td>
              <td style={{ ...tdCellStyle }}></td>
              <td style={{ ...tdCellStyle }}></td>
            </tr>
          </tbody>
        </table>
      </ReportEditableZone>
    );

    // 5. Signatures Block (Right Reporter slightly higher, Left Director slightly lower — exact match to .docx)
    const signaturesNode = (
      <ReportEditableZone
        editMode={editMode}
        canEdit={canEdit}
        sectionId="report_signatures"
        label={AWARD_REPORT_SECTION_LABELS.report_signatures}
        activeSectionId={activeEditSection}
        onSelectSection={onSelectEditSection}
        isMobile={isMobile}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            marginTop: 18,
            color: '#000000',
            fontFamily: SIEMREAP_FONT,
            fontSize: 13.5,
            lineHeight: 1.72
          }}
        >
          {/* Left Signature: Director (slightly lower) */}
          <div style={{ width: '48%', textAlign: 'center', paddingTop: 30 }}>
            <div style={{ fontFamily: MOUL_FONT, fontSize: 12.6, marginBottom: 2 }}>
              {signatures.directorSeenLine}
            </div>
            <div style={{ whiteSpace: 'nowrap' }}>{signatures.directorLunarDate}</div>
            <div style={{ whiteSpace: 'nowrap' }}>{signatures.directorSolarDate}</div>
            <div style={{ fontFamily: MOUL_FONT, fontSize: 13.5, marginTop: 4 }}>
              {signatures.directorTitle}
            </div>
          </div>

          {/* Right Signature: Reporter (higher) */}
          <div style={{ width: '48%', textAlign: 'center' }}>
            <div style={{ whiteSpace: 'nowrap' }}>{signatures.reporterLunarDate}</div>
            <div style={{ whiteSpace: 'nowrap' }}>{signatures.reporterSolarDate}</div>
            <div style={{ fontFamily: MOUL_FONT, fontSize: 13.5, marginTop: 4 }}>
              {signatures.reporterTitle}
            </div>
          </div>
        </div>
      </ReportEditableZone>
    );

    return {
      headerNode,
      staffFlatItems,
      renderStaffTableBlock,
      winnersTableNode,
      renderNonWinnersNode,
      signaturesNode
    };
  }, [reportModel, editMode, canEdit, activeEditSection, onSelectEditSection, isMobile, fontVersion]);

  // Measure blocks to handle overflow smoothly if user adds many rows
  useLayoutEffect(() => {
    const root = probeRef.current;
    if (!root || !sections) return;
    if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('print').matches) return;
    const rootRect = root.getBoundingClientRect();
    if (root.offsetWidth <= 0 || rootRect.width <= 0) return;
    const readH = (sel, fallback) => {
      const el = root.querySelector(sel);
      if (!el) return fallback;
      const h = Math.ceil(el.offsetHeight || el.getBoundingClientRect().height);
      return h > 0 ? h : fallback;
    };
    const next = {
      headerH: readH('[data-probe="header"]', 205),
      staffFullH: readH('[data-probe="staff-full"]', 680),
      winnersH: readH('[data-probe="winners"]', 490),
      nonWinnersH: readH('[data-probe="non-winners"]', 120),
      sigH: readH('[data-probe="sigs"]', 165)
    };
    setMeasured((prev) =>
      prev &&
      prev.headerH === next.headerH &&
      prev.staffFullH === next.staffFullH &&
      prev.winnersH === next.winnersH &&
      prev.nonWinnersH === next.nonWinnersH &&
      prev.sigH === next.sigH
        ? prev
        : next
    );
  }, [sections, fontVersion]);

  // Compute discrete A4 pages:
  // Default: Page 1 = Header + Staff Table (clean complete table), Page 2 = Winners + Non-Winners + Signatures (zero split summary!)
  // Overflow-safe: if Staff exceeds Page 1, splits Staff cleanly; if Winners+NonWinners+Sigs exceeds Page 2, pushes overflow cleanly to Page 3.
  const pages = useMemo(() => {
    if (!sections) return [];
    const m = measured || { headerH: 205, staffFullH: 680, winnersH: 490, nonWinnersH: 120, sigH: 165 };
    const resultPages = [];

    // Page 1 (and overflow if user adds lots of staff rows)
    const staffBudgetP1 = MAX_PAGE_CONTENT_PX - m.headerH;
    if (m.staffFullH <= staffBudgetP1 || sections.staffFlatItems.length <= 22) {
      resultPages.push([
        <div key="p1-header">{sections.headerNode}</div>,
        <div key="p1-staff">
          {sections.renderStaffTableBlock(sections.staffFlatItems, {
            includeColHeaders: true,
            includeSummary: true,
            key: 'staff-p1'
          })}
        </div>
      ]);
    } else {
      // Split staff items cleanly across 2 pages (20 rows on Page 1, remainder + summary on next page)
      const splitAt = Math.min(sections.staffFlatItems.length - 1, 20);
      resultPages.push([
        <div key="p1-header">{sections.headerNode}</div>,
        <div key="p1-staff-a">
          {sections.renderStaffTableBlock(sections.staffFlatItems.slice(0, splitAt), {
            includeColHeaders: true,
            includeSummary: false,
            key: 'staff-p1-a'
          })}
        </div>
      ]);
      resultPages.push([
        <div key="p2-staff-b">
          {sections.renderStaffTableBlock(sections.staffFlatItems.slice(splitAt), {
            includeColHeaders: true,
            includeSummary: true,
            key: 'staff-p2-b'
          })}
        </div>
      ]);
    }

    // Student Winners + Non-Winners + Signatures (starts cleanly on its own page so 7-row merged summary NEVER splits!)
    if (m.winnersH + m.nonWinnersH + m.sigH <= MAX_PAGE_CONTENT_PX) {
      resultPages.push([
        <div key="stu-winners">{sections.winnersTableNode}</div>,
        <div key="stu-nonwinners">{sections.renderNonWinnersNode(true)}</div>,
        <div key="stu-sigs">{sections.signaturesNode}</div>
      ]);
    } else if (m.winnersH + m.nonWinnersH <= MAX_PAGE_CONTENT_PX) {
      resultPages.push([
        <div key="stu-winners">{sections.winnersTableNode}</div>,
        <div key="stu-nonwinners">{sections.renderNonWinnersNode(true)}</div>
      ]);
      resultPages.push([<div key="stu-sigs">{sections.signaturesNode}</div>]);
    } else {
      resultPages.push([<div key="stu-winners">{sections.winnersTableNode}</div>]);
      resultPages.push([
        <div key="stu-nonwinners">{sections.renderNonWinnersNode(false)}</div>,
        <div key="stu-sigs">{sections.signaturesNode}</div>
      ]);
    }

    return resultPages;
  }, [sections, measured]);

  if (!reportModel || !sections) return null;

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
      {/* Hidden Measurement Probe (exact 730px inner content width matching 794 - 32*2) */}
      <div
        ref={probeRef}
        aria-hidden="true"
        className="admin-a4-measure-probe"
        style={{
          position: 'fixed',
          top: 0,
          left: -10000,
          width: 730,
          minWidth: 730,
          maxWidth: 730,
          visibility: 'hidden',
          pointerEvents: 'none',
          fontFamily: SIEMREAP_FONT
        }}
      >
        <div data-probe="header">{sections.headerNode}</div>
        <div data-probe="staff-full">
          {sections.renderStaffTableBlock(sections.staffFlatItems, {
            includeColHeaders: true,
            includeSummary: true,
            key: 'probe-staff'
          })}
        </div>
        <div data-probe="winners">{sections.winnersTableNode}</div>
        <div data-probe="non-winners">{sections.renderNonWinnersNode(true)}</div>
        <div data-probe="sigs">{sections.signaturesNode}</div>
      </div>

      {/* Rendered Pure-White Discrete A4 Pages */}
      {pages.map((pageChildren, idx) => {
        const pageNum = idx + 1;
        const isLastPage = pageNum === pages.length;
        return (
          <div
            key={`award-report-page-${pageNum}`}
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
              color: '#000000',
              margin: '0 auto',
              flexShrink: 0,
              WebkitPrintColorAdjust: 'exact',
              printColorAdjust: 'exact'
            }}
          >
            <div
              style={{
                position: 'relative',
                zIndex: 1,
                padding: '36px 32px 34px 32px',
                width: '100%',
                height: '100%',
                boxSizing: 'border-box',
                overflow: 'hidden'
              }}
            >
              {pageChildren}
            </div>
          </div>
        );
      })}
    </div>
  );
});

export default OfficialAwardReportDocument;
