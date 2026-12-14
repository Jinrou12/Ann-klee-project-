import React, { useMemo, useRef, useState, useEffect, useLayoutEffect } from 'react';
import KhmerRoyalDivider from './KhmerRoyalDivider';
import ReportEditableZone from './ReportEditableZone';
import { AWARD_FINANCE_SECTION_LABELS } from '../utils/awardCeremonyBuilder';
import { getAdaptiveMoneyFontSize } from '../utils/khmerNumerals';
import { subscribeKhmerFontReady, getKhmerFontVersion } from '../utils/khmerJustifyEngine';

const SIEMREAP_FONT = "'Khmer OS Siemreap', 'Siemreap', 'Battambang', sans-serif";
const MOUL_FONT = "'Khmer OS Muol Light', 'Khmer OS Moul Light', 'Khmer OS Muol', 'Moul', serif";
const MAX_PAGE_CONTENT_PX = 1068;

// Exact 6-column proportions from original .docx gridCols=[806,3300,1379,1534,2210,1675] (sum = 10904)
const FINANCE_COLS = [
  { key: 'no', width: '7.0%' },
  { key: 'desc', width: '31.0%' },
  { key: 'qty', width: '12.6%' },
  { key: 'unitPrice', width: '14.2%' },
  { key: 'total', width: '19.8%' },
  { key: 'note', width: '15.4%' }
];

const bannerCellStyle = {
  fontFamily: MOUL_FONT,
  fontWeight: 400,
  fontSize: 13.8,
  lineHeight: 1.5,
  textAlign: 'center',
  verticalAlign: 'middle',
  padding: '5px 4px',
  boxSizing: 'border-box'
};

const thCellStyle = {
  fontFamily: MOUL_FONT,
  fontWeight: 400,
  fontSize: 12.2,
  lineHeight: 1.45,
  textAlign: 'center',
  verticalAlign: 'middle',
  padding: '4.5px 3px',
  boxSizing: 'border-box'
};

const tdCellStyle = {
  fontFamily: SIEMREAP_FONT,
  fontWeight: 400,
  fontSize: 12.6,
  lineHeight: 1.38,
  verticalAlign: 'middle',
  padding: '3px 5px',
  boxSizing: 'border-box'
};

const totalCellStyle = {
  fontFamily: SIEMREAP_FONT,
  fontWeight: 700,
  fontSize: 13.4,
  lineHeight: 1.42,
  verticalAlign: 'middle',
  padding: '4px 5px',
  boxSizing: 'border-box'
};

/**
 * OfficialAwardFinanceDocument: Authentic 1-Page (Auto-Paginating) A4 Portrait Replica of
 * `តារាងចំណូល_ចំណាយ_ចែកបណ្ណសរសើរ.docx`
 * - Red official seal logo (`/logo-red.png`) cleanly placed above left Ministry/School lines (zero text overlap!)
 * - Unified 6-column table: Section 1 `ចំណូល` (colSpans 1|2|2|1) + Section 2 `ចំណាយ` (6 cols)
 * - Auto-calculated real totals with comma thousands separators (`៥,០៦០,០០០៛` / `៥,៤៣២,១០០៛`) + in-kind summary (`ចីវរ២០លៀង` / `២០លៀង`)
 * - Single-edge `0.55px solid #4b5563` hairline borders (Screen === Print === PDF parity)
 */
const OfficialAwardFinanceDocument = React.memo(function OfficialAwardFinanceDocument({
  id = 'printable-award-finance-document',
  financeModel,
  editMode = false,
  canEdit = true,
  activeEditSection = null,
  onSelectEditSection = null,
  onToggleSchoolIncome = null,
  onToggleSchoolExpense = null,
  isMobile = false
}) {
  const probeRef = useRef(null);
  const [measured, setMeasured] = useState(null);
  const [fontVersion, setFontVersion] = useState(() => getKhmerFontVersion());

  useEffect(() => subscribeKhmerFontReady(setFontVersion), []);

  const sections = useMemo(() => {
    if (!financeModel || fontVersion < 0) return null;
    const { header, incomeRows, expenseRows, signatures } = financeModel;

    const colgroupNode = (
      <colgroup>
        {FINANCE_COLS.map((c) => (
          <col key={c.key} style={{ width: c.width }} />
        ))}
      </colgroup>
    );

    // 1. Official Letterhead (Matches Doc 1: Centered Kingdom/Motto/Divider + Left Red Logo cleanly above 3 school lines)
    const headerNode = (
      <ReportEditableZone
        editMode={editMode}
        canEdit={canEdit}
        sectionId="finance_header"
        label={AWARD_FINANCE_SECTION_LABELS.finance_header}
        activeSectionId={activeEditSection}
        onSelectSection={onSelectEditSection}
        isMobile={isMobile}
      >
        <div style={{ position: 'relative', marginBottom: 4 }}>
          {/* Centered Kingdom & Motto */}
          <div style={{ textAlign: 'center', color: '#000000', lineHeight: 1.48 }}>
            <div style={{ fontFamily: MOUL_FONT, fontSize: 15.5, whiteSpace: 'nowrap' }}>
              ព្រះរាជាណាចក្រកម្ពុជា
            </div>
            <div style={{ fontFamily: MOUL_FONT, fontSize: 14, whiteSpace: 'nowrap' }}>
              ជាតិ{'\u00A0\u00A0'}សាសនា{'\u00A0\u00A0'}ព្រះមហាក្សត្រ
            </div>
            <div style={{ marginTop: 1 }}>
              <KhmerRoyalDivider width={108} height={7.5} color="#000000" />
            </div>
          </div>

          {/* Left School Block with Red Stamp Logo cleanly above text (zero overlap!) */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-start',
              marginTop: -46,
              marginBottom: 4
            }}
          >
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                textAlign: 'center',
                color: '#000000',
                lineHeight: 1.48,
                width: 268
              }}
            >
              <img
                src="/logo-red.png"
                alt="Logo"
                style={{
                  width: 50,
                  height: 60,
                  objectFit: 'contain',
                  marginBottom: 2
                }}
              />
              <div style={{ fontFamily: MOUL_FONT, fontSize: 12.2, whiteSpace: 'nowrap' }}>
                {header.ministry}
              </div>
              <div style={{ fontFamily: MOUL_FONT, fontSize: 12.2, whiteSpace: 'nowrap' }}>
                {header.school}
              </div>
              <div style={{ fontFamily: MOUL_FONT, fontSize: 12.2, whiteSpace: 'nowrap' }}>
                {header.location}
              </div>
            </div>
          </div>
        </div>

        {/* Centered 3-Line Document Title */}
        <div
          className="fin-doc-title"
          style={{
            textAlign: 'center',
            marginTop: -6,
            marginBottom: 8,
            lineHeight: 1.5
          }}
        >
          <div style={{ fontFamily: MOUL_FONT, fontSize: 14.8 }}>{header.titleLine1}</div>
          <div style={{ fontFamily: MOUL_FONT, fontSize: 14.5 }}>{header.titleLine2}</div>
          <div style={{ fontFamily: MOUL_FONT, fontSize: 13.4, marginTop: 1 }}>
            {header.titleLine3}
          </div>
        </div>
      </ReportEditableZone>
    );

    // 2. Income Table (4 visual columns mapped onto unified 6-col grid: 1 | 2 | 2 | 1)
    const renderIncomeTable = (rowsSlice = incomeRows, { includeTitle = true, includeTotal = true, key = 'inc-tbl' } = {}) => (
      <ReportEditableZone
        key={key}
        editMode={editMode}
        canEdit={canEdit}
        sectionId="finance_income"
        label={AWARD_FINANCE_SECTION_LABELS.finance_income}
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
            {includeTitle && (
              <tr className="fin-inc-banner">
                <td colSpan={6} style={bannerCellStyle}>
                  ចំណូល
                </td>
              </tr>
            )}
            <tr className="fin-inc-header">
              <th style={thCellStyle}>ល.រ</th>
              <th colSpan={2} style={thCellStyle}>
                នាមសប្បុរសជនចូលរួម
              </th>
              <th colSpan={2} style={thCellStyle}>
                ចំនួនថវិកា
              </th>
              <th style={thCellStyle}>ផ្សេងៗ</th>
            </tr>
            {rowsSlice.map((item, idx) => {
              const donorLen = String(item.donor || '').length;
              return (
                <tr key={item.id} className={`fin-inc-row${idx % 2 === 1 ? ' fin-row-alt' : ''}`}>
                  <td style={{ ...tdCellStyle, textAlign: 'center' }}>{item.noText}</td>
                  <td
                    colSpan={2}
                    style={{
                      ...tdCellStyle,
                      textAlign: 'left',
                      paddingLeft: 7,
                      fontSize: donorLen > 42 ? 11.4 : donorLen > 34 ? 12 : 12.8
                    }}
                  >
                    {item.donor}
                  </td>
                  <td
                    colSpan={2}
                    className="fin-inc-amt"
                    style={{
                      ...tdCellStyle,
                      textAlign: 'right',
                      paddingRight: 7,
                      whiteSpace: 'nowrap',
                      fontSize: getAdaptiveMoneyFontSize(item.displayAmount, 10, 8)
                    }}
                  >
                    {item.displayAmount}
                  </td>
                  <td style={{ ...tdCellStyle, textAlign: 'center', fontSize: 12.2 }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4, flexWrap: 'wrap' }}>
                      {item.note ? <span>{item.note}</span> : null}
                      {canEdit && !item.isInKind && item.amount > 0 && typeof onToggleSchoolIncome === 'function' && (
                        <button
                          type="button"
                          className="no-print"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleSchoolIncome(item.id);
                          }}
                          title={
                            item.includeInSchoolIncome
                              ? 'កំពុងបូក Auto ចូលចំណូលប្រចាំខែសាលា (ចុចដើម្បីដកចេញ)'
                              : 'មិនបានរាប់ចូលចំណូលប្រចាំខែសាលាទេ (ចុចដើម្បីបញ្ចូល)'
                          }
                          style={{
                            padding: '1px 5px',
                            borderRadius: 999,
                            border: item.includeInSchoolIncome ? '1px solid #86efac' : '1px solid #cbd5e1',
                            background: item.includeInSchoolIncome ? '#f0fdf4' : '#f8fafc',
                            color: item.includeInSchoolIncome ? '#15803d' : '#64748b',
                            fontSize: 9.5,
                            fontWeight: 700,
                            lineHeight: 1.35,
                            cursor: 'pointer',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          {item.includeInSchoolIncome ? '✓ សាលា' : 'វត្ត'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {includeTotal && (
              <tr className="official-total fin-inc-total">
                <td colSpan={3} style={{ ...totalCellStyle, textAlign: 'center' }}>
                  សរុប
                </td>
                <td
                  colSpan={2}
                  style={{
                    ...totalCellStyle,
                    textAlign: 'right',
                    paddingRight: 7,
                    whiteSpace: 'nowrap',
                    fontSize: getAdaptiveMoneyFontSize(financeModel.incomeTotalText, 10.6, 8.2)
                  }}
                >
                  <span className="fin-underline" style={{ display: 'inline-block', borderBottomWidth: 1, borderBottomStyle: 'solid', paddingBottom: 0.5 }}>
                    {financeModel.incomeTotalText}
                  </span>
                </td>
                <td
                  style={{
                    ...totalCellStyle,
                    textAlign: 'right',
                    paddingRight: 5,
                    fontSize: 12.4,
                    whiteSpace: 'nowrap'
                  }}
                >
                  {financeModel.incomeInKindSummary ? (
                    <span className="fin-underline" style={{ display: 'inline-block', borderBottomWidth: 1, borderBottomStyle: 'solid', paddingBottom: 0.5 }}>
                      {financeModel.incomeInKindSummary}
                    </span>
                  ) : (
                    ''
                  )}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </ReportEditableZone>
    );

    // 3. Expense Table (6 columns, joined directly beneath Income when on the same page!)
    const renderExpenseTable = (
      rowsSlice = expenseRows,
      { includeTitle = true, includeTotal = true, joinedDirectlyBelow = true, key = 'exp-tbl' } = {}
    ) => (
      <ReportEditableZone
        key={key}
        editMode={editMode}
        canEdit={canEdit}
        sectionId="finance_expense"
        label={AWARD_FINANCE_SECTION_LABELS.finance_expense}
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
            {includeTitle && (
              <tr className="fin-exp-banner">
                <td colSpan={6} style={bannerCellStyle}>
                  ចំណាយ
                </td>
              </tr>
            )}
            <tr className="fin-exp-header">
              <th style={thCellStyle}>ល.រ</th>
              <th style={thCellStyle}>បរិយាយឈ្មោះទំនិញ</th>
              <th style={thCellStyle}>ចំនួន</th>
              <th style={thCellStyle}>តម្លៃរាយ</th>
              <th style={thCellStyle}>តម្លៃសរុប</th>
              <th style={thCellStyle}>ផ្សេងៗ</th>
            </tr>
            {rowsSlice.map((item, idx) => {
              const descLen = String(item.desc || '').length;
              return (
                <tr key={item.id} className={`fin-exp-row${idx % 2 === 1 ? ' fin-row-alt' : ''}`}>
                  <td style={{ ...tdCellStyle, textAlign: 'center' }}>{item.noText}</td>
                  <td
                    style={{
                      ...tdCellStyle,
                      textAlign: 'left',
                      paddingLeft: 7,
                      fontSize: descLen > 34 ? 11.4 : descLen > 28 ? 12.1 : 12.8
                    }}
                  >
                    {item.desc}
                  </td>
                  <td
                    style={{
                      ...tdCellStyle,
                      textAlign: 'center',
                      whiteSpace: 'nowrap',
                      fontSize: String(item.qty || '').length > 10 ? 11.4 : 12.6
                    }}
                  >
                    {item.qty}
                  </td>
                  <td
                    className="fin-exp-amt"
                    style={{
                      ...tdCellStyle,
                      textAlign: 'right',
                      paddingRight: 6,
                      whiteSpace: 'nowrap',
                      fontSize: getAdaptiveMoneyFontSize(item.unitPriceText, 9.8, 7.8)
                    }}
                  >
                    {item.unitPriceText}
                  </td>
                  <td
                    className="fin-exp-amt"
                    style={{
                      ...tdCellStyle,
                      textAlign: 'right',
                      paddingRight: 7,
                      whiteSpace: 'nowrap',
                      fontSize: getAdaptiveMoneyFontSize(item.displayTotal, 10, 8)
                    }}
                  >
                    {item.displayTotal}
                  </td>
                  <td style={{ ...tdCellStyle, textAlign: 'center', fontSize: 12 }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4, flexWrap: 'wrap' }}>
                      {item.note ? <span>{item.note}</span> : null}
                      {canEdit && !item.isInKind && item.total > 0 && typeof onToggleSchoolExpense === 'function' && (
                        <button
                          type="button"
                          className="no-print"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleSchoolExpense(item.id);
                          }}
                          title={
                            item.includeInSchoolExpense
                              ? 'បានបញ្ចូលទៅក្នុងតារាងចំណាយប្រចាំខែរបស់សាលារួចហើយ (ចុចដើម្បីដកចេញ)'
                              : 'មិនមែនជាចំណាយរបស់សាលាទេ (ចុចដើម្បីបញ្ចូលទៅចំណាយប្រចាំខែសាលា)'
                          }
                          style={{
                            padding: '1.5px 6px',
                            borderRadius: 999,
                            border: item.includeInSchoolExpense ? '1px solid #16a34a' : '1px dashed #94a3b8',
                            background: item.includeInSchoolExpense ? '#dcfce7' : '#f8fafc',
                            color: item.includeInSchoolExpense ? '#15803d' : '#475569',
                            fontSize: 9.8,
                            fontWeight: 700,
                            lineHeight: 1.35,
                            cursor: 'pointer',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          {item.includeInSchoolExpense ? '✓ ចូលសាលា' : '+ ចូលសាលា'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {includeTotal && (
              <>
                <tr className="official-total fin-exp-total">
                  <td colSpan={4} style={{ ...totalCellStyle, textAlign: 'center' }}>
                    សរុប
                  </td>
                  <td
                    style={{
                      ...totalCellStyle,
                      textAlign: 'right',
                      paddingRight: 7,
                      whiteSpace: 'nowrap',
                      fontSize: getAdaptiveMoneyFontSize(financeModel.expenseTotalText, 10.6, 8.2)
                    }}
                  >
                    <span className="fin-underline" style={{ display: 'inline-block', borderBottomWidth: 1, borderBottomStyle: 'solid', paddingBottom: 0.5 }}>
                      {financeModel.expenseTotalText}
                    </span>
                  </td>
                  <td
                    style={{
                      ...totalCellStyle,
                      textAlign: 'right',
                      paddingRight: 5,
                      fontSize: 12.2,
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {financeModel.expenseInKindSummary ? (
                      <span className="fin-underline" style={{ display: 'inline-block', borderBottomWidth: 1, borderBottomStyle: 'solid', paddingBottom: 0.5 }}>
                        {financeModel.expenseInKindSummary}
                      </span>
                    ) : (
                      ''
                    )}
                  </td>
                </tr>
                {/* Ceremony Paper Balance Row (សមតុល្យ = ចំណូល − ចំណាយ, shows '-' in red if over budget) */}
                <tr className={`official-total fin-bal-row${financeModel.isDeficit ? ' fin-deficit-row' : ''}`}>
                  <td
                    colSpan={4}
                    style={{
                      ...totalCellStyle,
                      textAlign: 'center'
                    }}
                  >
                    សមតុល្យ
                  </td>
                  <td
                    style={{
                      ...totalCellStyle,
                      textAlign: 'right',
                      paddingRight: 7,
                      whiteSpace: 'nowrap',
                      fontSize: getAdaptiveMoneyFontSize(financeModel.balanceText, 10.6, 8.2)
                    }}
                  >
                    <span
                      className="fin-double-underline"
                      style={{
                        display: 'inline-block',
                        borderBottomWidth: 3,
                        borderBottomStyle: 'double',
                        paddingBottom: 0.5
                      }}
                    >
                      {financeModel.balanceText}
                    </span>
                  </td>
                  <td style={{ ...totalCellStyle, textAlign: 'center', fontSize: 11.5 }}>
                    {financeModel.isDeficit ? 'លើសខ្ទង់' : ''}
                  </td>
                </tr>
              </>
            )}
          </tbody>
        </table>
      </ReportEditableZone>
    );

    // 4. Signatures Block (Matches Doc 1: Right Reporter higher, Left Director slightly lower)
    const signaturesNode = (
      <ReportEditableZone
        editMode={editMode}
        canEdit={canEdit}
        sectionId="finance_signatures"
        label={AWARD_FINANCE_SECTION_LABELS.finance_signatures}
        activeSectionId={activeEditSection}
        onSelectSection={onSelectEditSection}
        isMobile={isMobile}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            marginTop: 12,
            color: '#000000',
            fontFamily: SIEMREAP_FONT,
            fontSize: 13.2,
            lineHeight: 1.66
          }}
        >
          {/* Left: Director */}
          <div style={{ width: '48%', textAlign: 'center', paddingTop: 28 }}>
            <div style={{ fontFamily: MOUL_FONT, fontSize: 12.2, marginBottom: 1 }}>
              {signatures.directorSeenLine}
            </div>
            <div style={{ whiteSpace: 'nowrap' }}>{signatures.directorLunarDate}</div>
            <div style={{ whiteSpace: 'nowrap' }}>{signatures.directorSolarDate}</div>
            <div style={{ fontFamily: MOUL_FONT, fontSize: 13.2, marginTop: 3 }}>
              {signatures.directorTitle}
            </div>
          </div>

          {/* Right: Reporter */}
          <div style={{ width: '48%', textAlign: 'center' }}>
            <div style={{ whiteSpace: 'nowrap' }}>{signatures.reporterLunarDate}</div>
            <div style={{ whiteSpace: 'nowrap' }}>{signatures.reporterSolarDate}</div>
            <div style={{ fontFamily: MOUL_FONT, fontSize: 13.2, marginTop: 3 }}>
              {signatures.reporterTitle}
            </div>
          </div>
        </div>
      </ReportEditableZone>
    );

    return {
      headerNode,
      renderIncomeTable,
      renderExpenseTable,
      signaturesNode,
      incomeRows,
      expenseRows
    };
  }, [
    financeModel,
    editMode,
    canEdit,
    activeEditSection,
    onSelectEditSection,
    onToggleSchoolIncome,
    onToggleSchoolExpense,
    isMobile,
    fontVersion
  ]);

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
      incomeH: readH('[data-probe="income"]', 260),
      expenseH: readH('[data-probe="expense"]', 415),
      sigH: readH('[data-probe="sigs"]', 145)
    };
    setMeasured((prev) =>
      prev &&
      prev.headerH === next.headerH &&
      prev.incomeH === next.incomeH &&
      prev.expenseH === next.expenseH &&
      prev.sigH === next.sigH
        ? prev
        : next
    );
  }, [sections, fontVersion]);

  // Fit 100% cleanly on 1 A4 page by default; automatically paginate cleanly to Page 2+ if user adds extra rows!
  const pages = useMemo(() => {
    if (!sections) return [];
    const m = measured || { headerH: 205, incomeH: 260, expenseH: 415, sigH: 145 };
    const totalH = m.headerH + m.incomeH + m.expenseH + m.sigH;

    if (totalH <= MAX_PAGE_CONTENT_PX) {
      return [
        [
          <div key="af-hdr">{sections.headerNode}</div>,
          <div key="af-inc">{sections.renderIncomeTable(sections.incomeRows, { includeTitle: true, includeTotal: true, key: 'inc-all' })}</div>,
          <div key="af-exp">
            {sections.renderExpenseTable(sections.expenseRows, {
              includeTitle: true,
              includeTotal: true,
              joinedDirectlyBelow: true,
              key: 'exp-all'
            })}
          </div>,
          <div key="af-sig">{sections.signaturesNode}</div>
        ]
      ];
    }

    // If Header + Income + Expense fit on Page 1 and only Signatures overflow, move Signatures cleanly to Page 2
    if (m.headerH + m.incomeH + m.expenseH <= MAX_PAGE_CONTENT_PX) {
      return [
        [
          <div key="af-hdr">{sections.headerNode}</div>,
          <div key="af-inc">{sections.renderIncomeTable(sections.incomeRows, { includeTitle: true, includeTotal: true, key: 'inc-all' })}</div>,
          <div key="af-exp">
            {sections.renderExpenseTable(sections.expenseRows, {
              includeTitle: true,
              includeTotal: true,
              joinedDirectlyBelow: true,
              key: 'exp-all'
            })}
          </div>
        ],
        [<div key="af-sig">{sections.signaturesNode}</div>]
      ];
    }

    // Otherwise split Expense cleanly across pages (Page 1: Header + Income + first chunk of Expense; Page 2: remaining Expense + Signatures)
    const expRowAvgH = sections.expenseRows.length > 0 ? Math.max(26, (m.expenseH - 84) / sections.expenseRows.length) : 28;
    const availForExpOnP1 = MAX_PAGE_CONTENT_PX - m.headerH - m.incomeH - 60;
    const expRowsOnP1 = Math.max(0, Math.floor(availForExpOnP1 / expRowAvgH));

    if (expRowsOnP1 >= 3 && expRowsOnP1 < sections.expenseRows.length) {
      return [
        [
          <div key="af-hdr">{sections.headerNode}</div>,
          <div key="af-inc">{sections.renderIncomeTable(sections.incomeRows, { includeTitle: true, includeTotal: true, key: 'inc-p1' })}</div>,
          <div key="af-exp-1">
            {sections.renderExpenseTable(sections.expenseRows.slice(0, expRowsOnP1), {
              includeTitle: true,
              includeTotal: false,
              joinedDirectlyBelow: true,
              key: 'exp-p1'
            })}
          </div>
        ],
        [
          <div key="af-exp-2">
            {sections.renderExpenseTable(sections.expenseRows.slice(expRowsOnP1), {
              includeTitle: false,
              includeTotal: true,
              joinedDirectlyBelow: false,
              key: 'exp-p2'
            })}
          </div>,
          <div key="af-sig">{sections.signaturesNode}</div>
        ]
      ];
    }

    // Fallback: Page 1 = Header + Income, Page 2 = Expense + Signatures
    return [
      [
        <div key="af-hdr">{sections.headerNode}</div>,
        <div key="af-inc">{sections.renderIncomeTable(sections.incomeRows, { includeTitle: true, includeTotal: true, key: 'inc-p1' })}</div>
      ],
      [
        <div key="af-exp">
          {sections.renderExpenseTable(sections.expenseRows, {
            includeTitle: true,
            includeTotal: true,
            joinedDirectlyBelow: false,
            key: 'exp-p2'
          })}
        </div>,
        <div key="af-sig">{sections.signaturesNode}</div>
      ]
    ];
  }, [sections, measured]);

  if (!financeModel || !sections) return null;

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
        <div data-probe="income">
          {sections.renderIncomeTable(sections.incomeRows, { includeTitle: true, includeTotal: true, key: 'probe-inc' })}
        </div>
        <div data-probe="expense">
          {sections.renderExpenseTable(sections.expenseRows, {
            includeTitle: true,
            includeTotal: true,
            joinedDirectlyBelow: true,
            key: 'probe-exp'
          })}
        </div>
        <div data-probe="sigs">{sections.signaturesNode}</div>
      </div>

      {/* Rendered Pure-White Discrete A4 Sheet(s) */}
      {pages.map((pageChildren, idx) => {
        const pageNum = idx + 1;
        const isLastPage = pageNum === pages.length;
        return (
          <div
            key={`award-finance-page-${pageNum}`}
            className={`admin-a4-page-sheet finance-color-sheet${isLastPage ? ' is-last-page' : ''}`}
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
                padding: '28px 32px 24px 32px',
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

export default OfficialAwardFinanceDocument;
