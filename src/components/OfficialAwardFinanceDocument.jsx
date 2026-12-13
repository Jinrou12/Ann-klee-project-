import React, { useMemo, useRef, useState, useEffect, useLayoutEffect } from 'react';
import KhmerRoyalDivider from './KhmerRoyalDivider';
import ReportEditableZone from './ReportEditableZone';
import { AWARD_FINANCE_SECTION_LABELS } from '../utils/awardCeremonyBuilder';
import { getAdaptiveMoneyFontSize, parseKhmerNumber } from '../utils/khmerNumerals';
import { subscribeKhmerFontReady, getKhmerFontVersion } from '../utils/khmerJustifyEngine';
import {
  InlineActionCol,
  InlineActionTh,
  InlineActionTd,
  InlineActionBlankTd,
  InlineCellInput
} from './InlineTableEditKit';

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
  lineHeight: 1.46,
  verticalAlign: 'middle',
  padding: '3.5px 5px',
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
  onInlineSaveIncomeRow = null,
  onInlineDeleteIncomeRow = null,
  onInlineSaveExpenseRow = null,
  onInlineDeleteExpenseRow = null,
  isMobile = false
}) {
  const probeRef = useRef(null);
  const [measured, setMeasured] = useState(null);
  const [fontVersion, setFontVersion] = useState(() => getKhmerFontVersion());
  const [inlineEdit, setInlineEdit] = useState(null); // { table: 'income'|'expense', rowId, focus, isInKind, values }

  useEffect(() => subscribeKhmerFontReady(setFontVersion), []);

  const canInlineInc = Boolean(canEdit && !editMode && onInlineSaveIncomeRow);
  const canInlineExp = Boolean(canEdit && !editMode && onInlineSaveExpenseRow);
  const activeInline = canEdit && !editMode ? inlineEdit : null;

  const sections = useMemo(() => {
    if (!financeModel || fontVersion < 0) return null;
    const { header, incomeRows, expenseRows, signatures } = financeModel;

    const closeInline = () => setInlineEdit(null);
    const setInlineVal = (field, val) =>
      setInlineEdit((prev) => (prev ? { ...prev, values: { ...prev.values, [field]: val } } : prev));
    const commitInline = () => {
      if (!activeInline) return;
      if (activeInline.table === 'income' && onInlineSaveIncomeRow) {
        onInlineSaveIncomeRow(activeInline.rowId, {
          donor: String(activeInline.values.donor || '').trim(),
          amount: activeInline.isInKind ? 0 : Math.max(0, parseKhmerNumber(activeInline.values.amount)),
          inKindText: activeInline.isInKind ? String(activeInline.values.inKindText || '').trim() : '',
          note: String(activeInline.values.note || '').trim()
        });
      } else if (activeInline.table === 'expense' && onInlineSaveExpenseRow) {
        onInlineSaveExpenseRow(activeInline.rowId, {
          desc: String(activeInline.values.desc || '').trim(),
          qty: String(activeInline.values.qty || '').trim(),
          unitPrice: activeInline.isInKind ? 0 : Math.max(0, parseKhmerNumber(activeInline.values.unitPrice)),
          total: activeInline.isInKind ? 0 : Math.max(0, parseKhmerNumber(activeInline.values.total)),
          inKindText: activeInline.isInKind ? String(activeInline.values.inKindText || '').trim() : '',
          note: String(activeInline.values.note || '').trim()
        });
      }
      setInlineEdit(null);
    };

    const renderColgroup = (withActions = false) => (
      <colgroup>
        {FINANCE_COLS.map((c) => (
          <col key={c.key} style={{ width: c.width }} />
        ))}
        <InlineActionCol show={withActions} width={28} />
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
    const renderIncomeTable = (
      rowsSlice = incomeRows,
      { includeTitle = true, includeTotal = true, key = 'inc-tbl', forProbe = false } = {}
    ) => {
      const showActions = canInlineInc && !forProbe;
      return (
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
            className={`official-grid${showActions ? ' has-inline-action-col' : ''}`}
            style={{
              width: '100%',
              tableLayout: 'fixed',
              borderCollapse: 'separate',
              borderSpacing: 0,
              background: '#ffffff'
            }}
          >
            {renderColgroup(showActions)}
            <tbody>
              {includeTitle && (
                <tr className="fin-inc-banner">
                  <td colSpan={6} style={bannerCellStyle}>
                    ចំណូល
                  </td>
                  <InlineActionBlankTd show={showActions} />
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
                <InlineActionTh show={showActions} width={28} />
              </tr>
              {rowsSlice.map((item, idx) => {
                const donorLen = String(item.donor || '').length;
                const isEditingRow =
                  showActions && activeInline?.table === 'income' && activeInline?.rowId === item.id;
                return (
                  <tr
                    key={item.id}
                    className={`fin-inc-row${idx % 2 === 1 ? ' fin-row-alt' : ''}`}
                    onDoubleClick={
                      showActions && !isEditingRow
                        ? (e) => {
                            e.stopPropagation();
                            const td = e.target.closest ? e.target.closest('td') : null;
                            const colIdx = td ? Array.prototype.indexOf.call(td.parentNode.children, td) : 1;
                            const fields = ['no', 'donor', 'amount', 'note'];
                            const focus = fields[colIdx] && fields[colIdx] !== 'no' ? fields[colIdx] : 'donor';
                            setInlineEdit({
                              table: 'income',
                              rowId: item.id,
                              isInKind: Boolean(item.isInKind),
                              focus,
                              values: {
                                donor: item.donor || '',
                                amount: String(item.amount ?? 0),
                                inKindText: item.inKindText || '',
                                note: item.note || ''
                              }
                            });
                          }
                        : undefined
                    }
                    title={showActions && !isEditingRow ? 'ចុចពីរដងដើម្បីកែជួរនេះ' : undefined}
                    style={showActions && !isEditingRow ? { cursor: 'pointer' } : undefined}
                  >
                    <td style={{ ...tdCellStyle, textAlign: 'center' }}>{item.noText}</td>
                    <td
                      colSpan={2}
                      style={{
                        ...tdCellStyle,
                        textAlign: 'left',
                        padding: isEditingRow ? '2px 3px' : tdCellStyle.padding,
                        paddingLeft: isEditingRow ? 3 : 7,
                        fontSize: donorLen > 42 ? 11.4 : donorLen > 34 ? 12 : 12.8
                      }}
                    >
                      {isEditingRow ? (
                        <InlineCellInput compact align="left" value={activeInline.values.donor} onChange={(v) => setInlineVal('donor', v)} onEnter={commitInline} onEscape={closeInline} autoFocus={activeInline.focus === 'donor'} />
                      ) : item.donor}
                    </td>
                    <td
                      colSpan={2}
                      className="fin-inc-amt"
                      style={{
                        ...tdCellStyle,
                        textAlign: 'right',
                        padding: isEditingRow ? '2px 3px' : tdCellStyle.padding,
                        paddingRight: isEditingRow ? 3 : 7,
                        whiteSpace: 'nowrap',
                        fontSize: getAdaptiveMoneyFontSize(item.displayAmount, 10, 8)
                      }}
                    >
                      {isEditingRow ? (
                        activeInline.isInKind ? (
                          <InlineCellInput compact align="right" value={activeInline.values.inKindText} onChange={(v) => setInlineVal('inKindText', v)} onEnter={commitInline} onEscape={closeInline} autoFocus={activeInline.focus === 'amount'} />
                        ) : (
                          <InlineCellInput compact align="right" inputMode="decimal" value={activeInline.values.amount} onChange={(v) => setInlineVal('amount', v)} onEnter={commitInline} onEscape={closeInline} autoFocus={activeInline.focus === 'amount'} />
                        )
                      ) : item.displayAmount}
                    </td>
                    <td style={{ ...tdCellStyle, textAlign: 'center', fontSize: 12.2, padding: isEditingRow ? '2px 3px' : tdCellStyle.padding }}>
                      {isEditingRow ? (
                        <InlineCellInput compact align="center" value={activeInline.values.note} onChange={(v) => setInlineVal('note', v)} onEnter={commitInline} onEscape={closeInline} autoFocus={activeInline.focus === 'note'} />
                      ) : (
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
                      )}
                    </td>
                    <InlineActionTd
                      show={showActions}
                      isEditing={isEditingRow}
                      onDone={commitInline}
                      onDelete={onInlineDeleteIncomeRow ? () => onInlineDeleteIncomeRow(item) : null}
                    />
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
                  <InlineActionBlankTd show={showActions} />
                </tr>
              )}
            </tbody>
          </table>
        </ReportEditableZone>
      );
    };

    // 3. Expense Table (6 columns, joined directly beneath Income when on the same page!)
    const renderExpenseTable = (
      rowsSlice = expenseRows,
      { includeTitle = true, includeTotal = true, joinedDirectlyBelow = true, key = 'exp-tbl', forProbe = false } = {}
    ) => {
      const showActions = canInlineExp && !forProbe;
      return (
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
            className={`official-grid${joinedDirectlyBelow ? ' official-grid-joined-below' : ''}${showActions ? ' has-inline-action-col' : ''}`}
            style={{
              width: '100%',
              tableLayout: 'fixed',
              borderCollapse: 'separate',
              borderSpacing: 0,
              background: '#ffffff'
            }}
          >
            {renderColgroup(showActions)}
            <tbody>
              {includeTitle && (
                <tr className="fin-exp-banner">
                  <td colSpan={6} style={bannerCellStyle}>
                    ចំណាយ
                  </td>
                  <InlineActionBlankTd show={showActions} />
                </tr>
              )}
              <tr className="fin-exp-header">
                <th style={thCellStyle}>ល.រ</th>
                <th style={thCellStyle}>បរិយាយឈ្មោះទំនិញ</th>
                <th style={thCellStyle}>ចំនួន</th>
                <th style={thCellStyle}>តម្លៃរាយ</th>
                <th style={thCellStyle}>តម្លៃសរុប</th>
                <th style={thCellStyle}>ផ្សេងៗ</th>
                <InlineActionTh show={showActions} width={28} />
              </tr>
              {rowsSlice.map((item, idx) => {
                const descLen = String(item.desc || '').length;
                const isEditingRow =
                  showActions && activeInline?.table === 'expense' && activeInline?.rowId === item.id;
                return (
                  <tr
                    key={item.id}
                    className={`fin-exp-row${idx % 2 === 1 ? ' fin-row-alt' : ''}`}
                    onDoubleClick={
                      showActions && !isEditingRow
                        ? (e) => {
                            e.stopPropagation();
                            const td = e.target.closest ? e.target.closest('td') : null;
                            const colIdx = td ? Array.prototype.indexOf.call(td.parentNode.children, td) : 1;
                            const fields = ['no', 'desc', 'qty', 'unitPrice', 'total', 'note'];
                            const focus = fields[colIdx] && fields[colIdx] !== 'no' ? fields[colIdx] : 'desc';
                            setInlineEdit({
                              table: 'expense',
                              rowId: item.id,
                              isInKind: Boolean(item.isInKind),
                              focus,
                              values: {
                                desc: item.desc || '',
                                qty: item.qty || '',
                                unitPrice: String(item.unitPrice ?? 0),
                                total: String(item.total ?? 0),
                                inKindText: item.inKindText || '',
                                note: item.note || ''
                              }
                            });
                          }
                        : undefined
                    }
                    title={showActions && !isEditingRow ? 'ចុចពីរដងដើម្បីកែជួរនេះ' : undefined}
                    style={showActions && !isEditingRow ? { cursor: 'pointer' } : undefined}
                  >
                    <td style={{ ...tdCellStyle, textAlign: 'center' }}>{item.noText}</td>
                    <td
                      style={{
                        ...tdCellStyle,
                        textAlign: 'left',
                        padding: isEditingRow ? '2px 3px' : tdCellStyle.padding,
                        paddingLeft: isEditingRow ? 3 : 7,
                        fontSize: descLen > 34 ? 11.4 : descLen > 28 ? 12.1 : 12.8
                      }}
                    >
                      {isEditingRow ? (
                        <InlineCellInput compact align="left" value={activeInline.values.desc} onChange={(v) => setInlineVal('desc', v)} onEnter={commitInline} onEscape={closeInline} autoFocus={activeInline.focus === 'desc'} />
                      ) : item.desc}
                    </td>
                    <td
                      style={{
                        ...tdCellStyle,
                        textAlign: 'center',
                        whiteSpace: 'nowrap',
                        padding: isEditingRow ? '2px 3px' : tdCellStyle.padding,
                        fontSize: String(item.qty || '').length > 10 ? 11.4 : 12.6
                      }}
                    >
                      {isEditingRow ? (
                        <InlineCellInput compact align="center" value={activeInline.values.qty} onChange={(v) => setInlineVal('qty', v)} onEnter={commitInline} onEscape={closeInline} autoFocus={activeInline.focus === 'qty'} />
                      ) : item.qty}
                    </td>
                    <td
                      className="fin-exp-amt"
                      style={{
                        ...tdCellStyle,
                        textAlign: 'right',
                        padding: isEditingRow ? '2px 3px' : tdCellStyle.padding,
                        paddingRight: isEditingRow ? 3 : 6,
                        whiteSpace: 'nowrap',
                        fontSize: getAdaptiveMoneyFontSize(item.unitPriceText, 9.8, 7.8)
                      }}
                    >
                      {isEditingRow && !activeInline.isInKind ? (
                        <InlineCellInput compact align="right" inputMode="decimal" value={activeInline.values.unitPrice} onChange={(v) => setInlineVal('unitPrice', v)} onEnter={commitInline} onEscape={closeInline} autoFocus={activeInline.focus === 'unitPrice'} />
                      ) : item.unitPriceText}
                    </td>
                    <td
                      className="fin-exp-amt"
                      style={{
                        ...tdCellStyle,
                        textAlign: 'right',
                        padding: isEditingRow ? '2px 3px' : tdCellStyle.padding,
                        paddingRight: isEditingRow ? 3 : 7,
                        whiteSpace: 'nowrap',
                        fontSize: getAdaptiveMoneyFontSize(item.displayTotal, 10, 8)
                      }}
                    >
                      {isEditingRow ? (
                        activeInline.isInKind ? (
                          <InlineCellInput compact align="right" value={activeInline.values.inKindText} onChange={(v) => setInlineVal('inKindText', v)} onEnter={commitInline} onEscape={closeInline} autoFocus={activeInline.focus === 'total'} />
                        ) : (
                          <InlineCellInput compact align="right" inputMode="decimal" value={activeInline.values.total} onChange={(v) => setInlineVal('total', v)} onEnter={commitInline} onEscape={closeInline} autoFocus={activeInline.focus === 'total'} />
                        )
                      ) : item.displayTotal}
                    </td>
                    <td style={{ ...tdCellStyle, textAlign: 'center', fontSize: 12, padding: isEditingRow ? '2px 3px' : tdCellStyle.padding }}>
                      {isEditingRow ? (
                        <InlineCellInput compact align="center" value={activeInline.values.note} onChange={(v) => setInlineVal('note', v)} onEnter={commitInline} onEscape={closeInline} autoFocus={activeInline.focus === 'note'} />
                      ) : (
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
                      )}
                    </td>
                    <InlineActionTd
                      show={showActions}
                      isEditing={isEditingRow}
                      onDone={commitInline}
                      onDelete={onInlineDeleteExpenseRow ? () => onInlineDeleteExpenseRow(item) : null}
                    />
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
                    <InlineActionBlankTd show={showActions} />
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
                    <InlineActionBlankTd show={showActions} />
                  </tr>
                </>
              )}
            </tbody>
          </table>
        </ReportEditableZone>
      );
    };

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
    fontVersion,
    canInlineInc,
    canInlineExp,
    activeInline,
    onInlineSaveIncomeRow,
    onInlineDeleteIncomeRow,
    onInlineSaveExpenseRow,
    onInlineDeleteExpenseRow
  ]);

  useLayoutEffect(() => {
    const root = probeRef.current;
    if (!root || !sections) return;
    const readElH = (el, fallback = 0) => {
      if (!el) return fallback;
      const h = el.offsetHeight || el.getBoundingClientRect().height;
      return h > 0 ? Math.ceil(h) : fallback;
    };
    const readH = (sel, fallback) => readElH(root.querySelector(sel), fallback);
    const readRowsH = (scopeSel, rowSel, fallbackRowH = 28) => {
      const scope = root.querySelector(scopeSel);
      if (!scope) return [];
      return Array.from(scope.querySelectorAll(rowSel)).map((tr) => readElH(tr, fallbackRowH));
    };
    const readSumH = (scopeSel, rowSel, fallback = 0) => {
      const scope = root.querySelector(scopeSel);
      if (!scope) return fallback;
      const list = Array.from(scope.querySelectorAll(rowSel));
      if (list.length === 0) return fallback;
      return list.reduce((sum, tr) => sum + readElH(tr, 28), 0);
    };

    const next = {
      headerH: readH('[data-probe="header"]', 205),
      incomeH: readH('[data-probe="income"]', 260),
      incomeBannerH: readH('[data-probe="income"] tr.fin-inc-banner', 32),
      incomeHeaderH: readH('[data-probe="income"] tr.fin-inc-header', 32),
      incomeRowHeights: readRowsH('[data-probe="income"]', 'tr.fin-inc-row', 28),
      incomeFooterH: readSumH('[data-probe="income"]', 'tr.official-total', 34),
      expenseH: readH('[data-probe="expense"]', 415),
      expenseBannerH: readH('[data-probe="expense"] tr.fin-exp-banner', 32),
      expenseHeaderH: readH('[data-probe="expense"] tr.fin-exp-header', 32),
      expenseRowHeights: readRowsH('[data-probe="expense"]', 'tr.fin-exp-row', 28),
      expenseFooterH: readSumH('[data-probe="expense"]', 'tr.official-total', 68),
      sigH: readH('[data-probe="sigs"]', 145)
    };
    const sameHeights = (a = [], b = []) => a.length === b.length && a.every((v, i) => v === b[i]);
    setMeasured((prev) =>
      prev &&
      prev.headerH === next.headerH &&
      prev.incomeH === next.incomeH &&
      prev.incomeBannerH === next.incomeBannerH &&
      prev.incomeHeaderH === next.incomeHeaderH &&
      prev.incomeFooterH === next.incomeFooterH &&
      prev.expenseH === next.expenseH &&
      prev.expenseBannerH === next.expenseBannerH &&
      prev.expenseHeaderH === next.expenseHeaderH &&
      prev.expenseFooterH === next.expenseFooterH &&
      prev.sigH === next.sigH &&
      sameHeights(prev.incomeRowHeights, next.incomeRowHeights) &&
      sameHeights(prev.expenseRowHeights, next.expenseRowHeights)
        ? prev
        : next
    );
  }, [sections, fontVersion]);

  // Fit 100% cleanly on 1 A4 page by default; dynamically paginate to N pages if Income, Expense, or Signatures overflow
  const pages = useMemo(() => {
    if (!sections) return [];
    const m = measured || {
      headerH: 205,
      incomeH: 260,
      incomeBannerH: 32,
      incomeHeaderH: 32,
      incomeRowHeights: sections.incomeRows.map(() => 28),
      incomeFooterH: 34,
      expenseH: 415,
      expenseBannerH: 32,
      expenseHeaderH: 32,
      expenseRowHeights: sections.expenseRows.map(() => 28),
      expenseFooterH: 68,
      sigH: 145
    };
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

    const builtPages = [];
    let curPage = [<div key="af-hdr">{sections.headerNode}</div>];
    let curH = m.headerH;
    let lastBlockType = 'header';
    const flushPage = () => {
      if (curPage.length > 0) {
        builtPages.push(curPage);
        curPage = [];
        curH = 0;
        lastBlockType = null;
      }
    };

    const paginateTable = ({
      kind,
      rows,
      rowHeights,
      bannerH,
      headerH,
      footerH,
      renderFn
    }) => {
      const safeRowH = (idx) => Math.max(24, Number(rowHeights?.[idx]) || 28);
      if (rows.length === 0) {
        const emptyH = bannerH + headerH + footerH + 4;
        if (curPage.length > 0 && curH + emptyH > MAX_PAGE_CONTENT_PX) {
          flushPage();
        }
        const joined = kind === 'exp' && lastBlockType === 'inc';
        curPage.push(
          <div key={`af-${kind}-empty`}>
            {renderFn([], { includeTitle: true, includeTotal: true, joinedDirectlyBelow: joined, key: `${kind}-empty` })}
          </div>
        );
        curH += emptyH;
        lastBlockType = kind;
        return;
      }

      let cursor = 0;
      let chunkIdx = 0;
      while (cursor < rows.length) {
        const isFirstChunk = chunkIdx === 0;
        const overhead = (isFirstChunk ? bannerH : 0) + headerH + 4;
        const firstRowH = safeRowH(cursor);
        const minNeeded =
          cursor === rows.length - 1 ? overhead + firstRowH + footerH : overhead + firstRowH;

        if (curPage.length > 0 && curH + minNeeded > MAX_PAGE_CONTENT_PX) {
          flushPage();
        }

        const joined = kind === 'exp' && isFirstChunk && lastBlockType === 'inc';
        let end = cursor;
        let used = overhead;
        while (end < rows.length) {
          const rh = safeRowH(end);
          if (end > cursor && curH + used + rh > MAX_PAGE_CONTENT_PX) {
            break;
          }
          used += rh;
          end += 1;
        }

        // Keep total/balance footer attached to the final rows instead of overflowing the sheet
        let includeTotal = false;
        if (end === rows.length) {
          if (curH + used + footerH <= MAX_PAGE_CONTENT_PX) {
            includeTotal = true;
            used += footerH;
          } else if (end - cursor > 1) {
            // Pull back 1 row so the final row travels together with the Total/Balance rows onto the next page
            end -= 1;
            used -= safeRowH(end);
          } else {
            // Single massive row + footer on a fresh page: attach footer only if this page already started empty
            if (curPage.length === 0) {
              includeTotal = true;
              used += footerH;
            }
          }
        }

        const slice = rows.slice(cursor, end);
        curPage.push(
          <div key={`af-${kind}-${chunkIdx}`}>
            {renderFn(slice, {
              includeTitle: isFirstChunk,
              includeTotal,
              joinedDirectlyBelow: joined,
              key: `${kind}-p${chunkIdx + 1}`
            })}
          </div>
        );
        curH += used;
        lastBlockType = kind;
        cursor = end;
        chunkIdx += 1;

        if (cursor === rows.length && !includeTotal) {
          flushPage();
          curPage.push(
            <div key={`af-${kind}-footer`}>
              {renderFn([], {
                includeTitle: false,
                includeTotal: true,
                joinedDirectlyBelow: false,
                key: `${kind}-footer`
              })}
            </div>
          );
          curH += headerH + footerH + 4;
          lastBlockType = kind;
        }
      }
    };

    paginateTable({
      kind: 'inc',
      rows: sections.incomeRows,
      rowHeights: m.incomeRowHeights,
      bannerH: m.incomeBannerH,
      headerH: m.incomeHeaderH,
      footerH: m.incomeFooterH,
      renderFn: sections.renderIncomeTable
    });

    paginateTable({
      kind: 'exp',
      rows: sections.expenseRows,
      rowHeights: m.expenseRowHeights,
      bannerH: m.expenseBannerH,
      headerH: m.expenseHeaderH,
      footerH: m.expenseFooterH,
      renderFn: sections.renderExpenseTable
    });

    if (curPage.length > 0 && curH + m.sigH > MAX_PAGE_CONTENT_PX) {
      flushPage();
    }
    curPage.push(<div key="af-sig">{sections.signaturesNode}</div>);
    flushPage();

    return builtPages;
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
          {sections.renderIncomeTable(sections.incomeRows, { includeTitle: true, includeTotal: true, key: 'probe-inc', forProbe: true })}
        </div>
        <div data-probe="expense">
          {sections.renderExpenseTable(sections.expenseRows, {
            includeTitle: true,
            includeTotal: true,
            joinedDirectlyBelow: true,
            key: 'probe-exp',
            forProbe: true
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
