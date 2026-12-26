import React from 'react';
import KhmerRoyalDivider from './KhmerRoyalDivider';
import { EXAM_GENDERS, EXAM_MONTH_OPTIONS } from '../utils/examApplicationBuilder';
import {
  DOC_FONTS,
  DOC_TYPOGRAPHY,
  getSingleLineAutoFitStyle,
  getLandscapeCellAutoFitStyle,
  getDottedBlankStyle
} from '../utils/documentTypographyStandard';
import {
  InlineActionCol,
  InlineActionTh,
  InlineActionTd,
  InlineActionBlankTd,
  InlineCellInput,
  InlineCellSelect
} from './InlineTableEditKit';

const SIEMREAP_FONT = DOC_FONTS.SIEMREAP;
const MOUL_FONT = DOC_FONTS.MOUL;

const CANDIDATE_COLS = [
  { key: 'no', width: '3.6%' },
  { key: 'name', width: '13.8%' },
  { key: 'gender', width: '6.4%' },
  { key: 'day', width: '4.5%' },
  { key: 'month', width: '7.8%' },
  { key: 'year', width: '6.4%' },
  { key: 'vassa', width: '5.5%' },
  { key: 'monkTitle', width: '10.2%' },
  { key: 'pagoda', width: '9.3%' },
  { key: 'commune', width: '8.8%' },
  { key: 'district', width: '8.7%' },
  { key: 'province', width: '9.3%' },
  { key: 'note', width: '5.7%' }
];

const SUMMARY_COLS = [
  { key: 'no', width: '7%' },
  { key: 'classLabel', width: '19%' },
  { key: 'monk', width: '12%' },
  { key: 'male', width: '11%' },
  { key: 'female', width: '11%' },
  { key: 'classTotal', width: '13%' },
  { key: 'allTotal', width: '13%' },
  { key: 'note', width: '14%' }
];

const FEE_COLS = [
  { key: 'no', width: '8%' },
  { key: 'label', width: '32%' },
  { key: 'count', width: '12%' },
  { key: 'unitPrice', width: '16%' },
  { key: 'totalAmount', width: '19%' },
  { key: 'note', width: '13%' }
];

const thStyle = {
  fontFamily: MOUL_FONT,
  fontWeight: 400,
  fontSize: DOC_TYPOGRAPHY.tableCompact.headerPx,
  lineHeight: 1.5,
  textAlign: 'center',
  verticalAlign: 'middle',
  padding: '5.5px 3px',
  color: '#000000',
  background: 'transparent',
  boxSizing: 'border-box'
};

const thRosterStyle = {
  ...thStyle,
  fontFamily: MOUL_FONT,
  fontWeight: 400,
  fontSize: 11.4,
  lineHeight: 1.42,
  padding: '4px 1px',
  height: DOC_TYPOGRAPHY.tableCompact.minRowHeightPx
};

const thSubStyle = {
  ...thStyle,
  fontFamily: MOUL_FONT,
  fontWeight: 400,
  fontSize: 10.4,
  lineHeight: 1.38,
  padding: '3.5px 1px',
  whiteSpace: 'nowrap'
};

const thSummarySubStyle = {
  ...thStyle,
  fontFamily: MOUL_FONT,
  fontWeight: 400,
  fontSize: 13.4,
  lineHeight: 1.48,
  padding: '5.5px 4px'
};

const tdStyle = {
  fontFamily: SIEMREAP_FONT,
  fontWeight: 400,
  fontSize: 12.2,
  lineHeight: 1.44,
  verticalAlign: 'middle',
  padding: '3.5px 1.5px',
  height: DOC_TYPOGRAPHY.tableCompact.minRowHeightPx,
  color: '#000000',
  background: 'transparent',
  boxSizing: 'border-box'
};

const tdPortraitStyle = {
  ...tdStyle,
  fontSize: DOC_TYPOGRAPHY.tableStandard.cellPx,
  lineHeight: 1.5,
  padding: '6px 7px',
  height: DOC_TYPOGRAPHY.tableStandard.minRowHeightPx
};

const tdBoldPortraitStyle = {
  ...tdPortraitStyle,
  fontWeight: 700,
  fontSynthesis: 'weight'
};

function OfficialExamLetterhead({ header, isLandscape }) {
  const T = DOC_TYPOGRAPHY;
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: isLandscape ? 6 : 10,
        color: '#000000'
      }}
    >
      {/* Left: Ministry / Department / Province */}
      <div
        style={{
          width: isLandscape ? '42%' : '50%',
          textAlign: 'center',
          paddingTop: isLandscape ? 16 : 18,
          lineHeight: T.orgLeft.lineHeight
        }}
      >
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, ...getSingleLineAutoFitStyle(header.ministry, { baseFontSize: T.orgLeft.screenPx, maxChars: 34, minFontSize: 12.2 }) }}>
          {header.ministry}
        </div>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, ...getSingleLineAutoFitStyle(header.department, { baseFontSize: T.orgLeft.subLinePx, maxChars: 36, minFontSize: 12 }) }}>
          {header.department}
        </div>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, ...getSingleLineAutoFitStyle(header.provinceLine, { baseFontSize: T.orgLeft.subLinePx, maxChars: 36, minFontSize: 12 }) }}>
          {header.provinceLine}
        </div>
      </div>

      {/* Right: Kingdom & Motto + Tacteing 3 Royal Divider */}
      <div
        style={{
          width: isLandscape ? '38%' : '46%',
          textAlign: 'center',
          lineHeight: T.kingdom.lineHeight
        }}
      >
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.kingdom.screenPx, whiteSpace: 'nowrap' }}>
          ព្រះរាជាណាចក្រកម្ពុជា
        </div>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.motto.screenPx, whiteSpace: 'nowrap' }}>
          ជាតិ{'\u00A0\u00A0'}សាសនា{'\u00A0\u00A0'}ព្រះមហាក្សត្រ
        </div>
        <div style={{ marginTop: 2 }}>
          <KhmerRoyalDivider width={isLandscape ? 116 : 112} height={8} color="#000000" />
        </div>
      </div>
    </div>
  );
}

function OfficialExamSignatures({ signatures, isLandscape }) {
  const T = DOC_TYPOGRAPHY;
  const dateFit = (txt) =>
    getSingleLineAutoFitStyle(txt, {
      baseFontSize: isLandscape ? 14 : T.signatureDate.screenPx,
      maxChars: isLandscape ? 52 : 44,
      minFontSize: 12
    });
  return (
    <div
      className="signature-block avoid-break"
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginTop: isLandscape ? 16 : 22,
        color: '#000000',
        pageBreakInside: 'avoid',
        breakInside: 'avoid'
      }}
    >
      {/* Left: Approver (ព្រះគ្រូអនុគណក្រុងកំពង់ចាម) */}
      <div
        style={{
          width: '48%',
          textAlign: 'center',
          paddingTop: 14,
          lineHeight: T.signatureDate.lineHeight
        }}
      >
        <div style={{ fontFamily: SIEMREAP_FONT, fontWeight: 400, fontSize: isLandscape ? 14 : T.signatureDate.screenPx, whiteSpace: 'nowrap' }}>
          {signatures.approverSeenLine}
        </div>
        <div style={{ fontFamily: SIEMREAP_FONT, ...dateFit(signatures.approverLunarDate) }}>
          {signatures.approverLunarDate}
        </div>
        <div style={{ fontFamily: SIEMREAP_FONT, ...dateFit(signatures.approverSolarDate) }}>
          {signatures.approverSolarDate}
        </div>
        <div
          style={{
            fontFamily: MOUL_FONT,
            fontWeight: 400,
            fontSize: T.signatureTitle.screenPx,
            marginTop: 4,
            whiteSpace: 'nowrap'
          }}
        >
          {signatures.approverTitle}
        </div>
      </div>

      {/* Right: Preparer (អ្នកធ្វើតារាង) */}
      <div
        style={{
          width: '48%',
          textAlign: 'center',
          lineHeight: T.signatureDate.lineHeight
        }}
      >
        <div style={{ fontFamily: SIEMREAP_FONT, ...dateFit(signatures.preparerLunarDate) }}>
          {signatures.preparerLunarDate}
        </div>
        <div style={{ fontFamily: SIEMREAP_FONT, ...dateFit(signatures.preparerSolarDate) }}>
          {signatures.preparerSolarDate}
        </div>
        <div
          style={{
            fontFamily: MOUL_FONT,
            fontWeight: 400,
            fontSize: T.signatureTitle.screenPx,
            marginTop: 4,
            whiteSpace: 'nowrap'
          }}
        >
          {signatures.preparerTitle}
        </div>
      </div>
    </div>
  );
}

/**
 * OfficialExamApplicationDocument:
 * Authentic A4 sheets for ដាក់ពាក្យប្រឡង (ធម្មវិន័យ ថ្នាក់ត្រី-ទោ-ឯក):
 * - subTab 'tri' | 'tho' | 'ek' -> A4 Portrait (794px × 1123px), 13-column candidate roster
 * - subTab 'summary'            -> A4 Landscape (1123px × 794px), 8-column candidate summary
 * - subTab 'fee'                -> A4 Portrait (794px × 1123px), 6-column exam fee income report
 * Strictly preserves single-edge 0.55px hairlines & white-paper isolation (Screen === Print === PDF).
 */
const KHMER_DIGITS = '០១២៣៤៥៦៧៨៩';
const NUMERIC_FIELDS = new Set(['birthDay', 'birthYear', 'vassa']);

const OfficialExamApplicationDocument = React.memo(function OfficialExamApplicationDocument({
  id = 'printable-exam-application-document',
  examModel,
  activeSubTab = 'tri',
  canEdit = false,
  editMode = false,
  onClickCandidateRow = null,
  onDeleteCandidateRow = null,
  onClickFeeRow = null,
  onEditFeeRow = null,
  onDeleteFeeRow = null,
  onEditCandidateField = null,
  onEditMeta = null
}) {
  const [editingRowId, setEditingRowId] = React.useState(null);
  const [liveRow, setLiveRow] = React.useState(null);
  const [editingFeeId, setEditingFeeId] = React.useState(null);
  const [feeRowDraft, setFeeRowDraft] = React.useState(null);

  const closeLive = React.useCallback(() => {
    setEditingRowId(null);
    setLiveRow(null);
  }, []);

  const commitLive = () => {
    if (!liveRow || !onEditCandidateField) return closeLive();
    const patch = {};
    Object.keys(liveRow.values).forEach((field) => {
      const raw = String(liveRow.values[field] ?? '').replace(/\s+/g, ' ').trim();
      if (raw === String(liveRow.orig[field] ?? '').trim()) return;
      patch[field] = NUMERIC_FIELDS.has(field) ? raw.replace(/[០-៩]/g, (d) => String(KHMER_DIGITS.indexOf(d))) : raw;
    });
    if (Object.keys(patch).length > 0) onEditCandidateField(liveRow.classKey, liveRow.rowId, patch);
    closeLive();
  };

  const closeFeeEdit = React.useCallback(() => {
    setEditingFeeId(null);
    setFeeRowDraft(null);
  }, []);

  const commitFeeEdit = () => {
    if (!feeRowDraft || !onEditFeeRow) return closeFeeEdit();
    onEditFeeRow(feeRowDraft.rowId, {
      label: feeRowDraft.values.label,
      count: feeRowDraft.values.count,
      unitPrice: feeRowDraft.values.unitPrice,
      note: feeRowDraft.values.note,
      countEdited: String(feeRowDraft.values.count ?? '').trim() !== String(feeRowDraft.orig.count ?? '').trim()
    });
    closeFeeEdit();
  };

  const isClassTab = activeSubTab === 'tri' || activeSubTab === 'tho' || activeSubTab === 'ek';
  const activeClass = isClassTab && examModel ? examModel.classes[activeSubTab] : null;

  // Derive active inline editor directly during render so switching tabs, exporting PDF (canEdit=false),
  // or deleting the row immediately closes inline editing without cascading effect renders.
  const activeLiveRow =
    canEdit &&
    liveRow &&
    liveRow.classKey === activeSubTab &&
    activeClass?.rows?.some((r) => r.id === liveRow.rowId)
      ? liveRow
      : null;
  const activeEditingRowId = activeLiveRow ? editingRowId : null;

  const activeFeeDraft =
    canEdit &&
    activeSubTab === 'fee' &&
    feeRowDraft &&
    examModel?.feeIncome?.rows?.some((r) => r.id === feeRowDraft.rowId)
      ? feeRowDraft
      : null;
  const activeEditingFeeId = activeFeeDraft ? editingFeeId : null;

  if (!examModel) return null;
  const isLandscape = activeSubTab === 'summary';
  const { header, summary, feeIncome, signatures } = examModel;
  const canInlineCandidate = Boolean(canEdit && onEditCandidateField);
  const canInlineFee = Boolean(canEdit && onEditFeeRow);

  return (
    <div
      id={id}
      className={`printable-document${isLandscape ? ' printable-document-landscape' : ''}`}
      data-orientation={isLandscape ? 'landscape' : 'portrait'}
      data-pdf-preserve-layout="true"
      onDoubleClick={
        canEdit && onEditMeta
          ? (e) => { if (!e.target.closest('table.official-grid')) onEditMeta(); }
          : undefined
      }
      style={{
        background: '#ffffff',
        color: '#000000',
        boxSizing: 'border-box'
      }}
    >
      {/* Only Candidate Roster uses the 2-column Ministry letterhead; Summary has none & Fee Income has its own centered-Kingdom school letterhead */}
      {isClassTab && <OfficialExamLetterhead header={header} isLandscape={isLandscape} />}

        {/* ============================================================ */}
        {/* VIEW 1: CANDIDATE CLASS ROSTER (ថ្នាក់ត្រី / ថ្នាក់ទោ / ថ្នាក់ឯក)  */}
        {/* ============================================================ */}
        {isClassTab && activeClass && (
          <>
            <div style={{ textAlign: 'center', marginBottom: 6, color: '#000000' }}>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13.2, lineHeight: 1.55 }}>
                {header.docTitle}
              </div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.6, lineHeight: 1.5 }}>
                {header.academicYearLine}
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                alignItems: 'baseline',
                marginBottom: 5,
                padding: '0 2px',
                color: '#000000'
              }}
            >
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13 }}>
                {activeClass.label}
              </div>
            </div>

            <table
              className={`official-grid official-grid-compact${canInlineCandidate ? ' has-inline-action-col' : ''}`}
              style={{ width: '100%', tableLayout: 'fixed' }}
            >
              <colgroup>
                {CANDIDATE_COLS.map((c) => (
                  <col key={c.key} style={{ width: c.width }} />
                ))}
                <InlineActionCol show={canInlineCandidate} width={24} />
              </colgroup>
              <thead>
                <tr>
                  <th rowSpan={2} style={thRosterStyle}>ល.រ</th>
                  <th rowSpan={2} style={thRosterStyle}>គោត្តនាម-នាម</th>
                  <th rowSpan={2} style={thRosterStyle}>ភេទ</th>
                  <th colSpan={3} style={thRosterStyle}>ថ្ងៃខែឆ្នាំកំណើត</th>
                  <th rowSpan={2} style={{ ...thRosterStyle, whiteSpace: 'nowrap' }}>វស្សា</th>
                  <th rowSpan={2} style={thRosterStyle}>នាមបញ្ញត្តិ</th>
                  <th colSpan={4} style={thRosterStyle}>ទីតាំងសាលាស្ថិតនៅ</th>
                  <th rowSpan={2} style={{ ...thRosterStyle, whiteSpace: 'nowrap' }}>ផ្សេងៗ</th>
                  <InlineActionTh show={canInlineCandidate} rowSpan={2} width={24} />
                </tr>
                <tr>
                  <th className="official-subth" style={thSubStyle}>ថ្ងៃ</th>
                  <th className="official-subth" style={thSubStyle}>ខែ</th>
                  <th className="official-subth" style={thSubStyle}>ឆ្នាំ</th>
                  <th className="official-subth" style={thSubStyle}>វត្ត</th>
                  <th className="official-subth" style={thSubStyle}>ឃុំ/សង្កាត់</th>
                  <th className="official-subth" style={thSubStyle}>ក្រុង/ស្រុក</th>
                  <th className="official-subth" style={thSubStyle}>រាជធានី/ខេត្ត</th>
                </tr>
              </thead>
              <tbody>
                {activeClass.rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canInlineCandidate ? 14 : 13}
                      style={{
                        ...tdStyle,
                        textAlign: 'center',
                        padding: '18px 8px',
                        color: '#64748b'
                      }}
                    >
                      មិនទាន់មានទិន្នន័យបេក្ខជនសម្រាប់{activeClass.label}នៅឡើយទេ
                    </td>
                  </tr>
                ) : (
                  activeClass.rows.map((row) => {
                    const isEditing = canInlineCandidate && activeEditingRowId === row.id;
                    const interactive = Boolean(canEdit && editMode && onClickCandidateRow && !canInlineCandidate);
                    const startRowEdit = (focusField = 'name') => {
                      if (!canInlineCandidate || isEditing) return;
                      const values = {
                        name: row.name,
                        gender: row.gender,
                        birthDay: row.birthDayText,
                        birthMonth: row.birthMonth,
                        birthYear: row.birthYearText,
                        vassa: row.vassaText,
                        monkTitle: row.monkTitle,
                        pagoda: row.pagoda,
                        commune: row.commune,
                        district: row.district,
                        province: row.province,
                        note: row.note
                      };
                      setEditingRowId(row.id);
                      setLiveRow({
                        rowId: row.id,
                        classKey: activeClass.key,
                        no: row.noText,
                        focus: focusField,
                        orig: values,
                        values: { ...values },
                        rowRef: row
                      });
                    };
                    const setVal = (field, val) =>
                      setLiveRow((p) => (p ? { ...p, values: { ...p.values, [field]: val } } : p));
                    const renderEditableCell = (field, text, cellStyle, align = 'center', kind = 'text', colPx = 60) => {
                      const allowWrap =
                        field === 'name' ||
                        field === 'monkTitle' ||
                        field === 'pagoda' ||
                        field === 'commune' ||
                        field === 'district' ||
                        field === 'province' ||
                        field === 'note';
                      const fit = !isEditing
                        ? getLandscapeCellAutoFitStyle(text, {
                            colPx,
                            baseFontSize: 12.2,
                            minFontSize: 10.4,
                            allowWrapOverflow: allowWrap
                          })
                        : undefined;
                      return (
                      <td key={field} style={{ ...cellStyle, ...(fit || {}), padding: isEditing ? '2px 2px' : cellStyle.padding }}>
                        {isEditing && activeLiveRow ? (
                          kind === 'gender' ? (
                            <InlineCellSelect
                              compact
                              align="center"
                              value={activeLiveRow.values[field] ?? ''}
                              options={EXAM_GENDERS}
                              onChange={(v) => setVal(field, v)}
                              onEnter={commitLive}
                              onEscape={closeLive}
                              autoFocus={activeLiveRow.focus === field}
                            />
                          ) : kind === 'month' ? (
                            <InlineCellSelect
                              compact
                              align="center"
                              value={activeLiveRow.values[field] ?? ''}
                              options={EXAM_MONTH_OPTIONS}
                              includeEmptyOption
                              onChange={(v) => setVal(field, v)}
                              onEnter={commitLive}
                              onEscape={closeLive}
                              autoFocus={activeLiveRow.focus === field}
                            />
                          ) : (
                            <InlineCellInput
                              compact
                              align={align}
                              value={activeLiveRow.values[field] ?? ''}
                              onChange={(v) => setVal(field, v)}
                              onEnter={commitLive}
                              onEscape={closeLive}
                              autoFocus={activeLiveRow.focus === field}
                            />
                          )
                        ) : (
                          text
                        )}
                      </td>
                      );
                    };
                    return (
                      <tr
                        key={row.id}
                        onClick={interactive ? () => onClickCandidateRow(activeClass.key, row) : undefined}
                        onDoubleClick={
                          canInlineCandidate && !isEditing
                            ? (e) => {
                                const td = e.target.closest ? e.target.closest('td') : null;
                                const idx = td ? Array.prototype.indexOf.call(td.parentNode.children, td) : 1;
                                const fields = ['no', 'name', 'gender', 'birthDay', 'birthMonth', 'birthYear', 'vassa', 'monkTitle', 'pagoda', 'commune', 'district', 'province', 'note'];
                                const focus = fields[idx] && fields[idx] !== 'no' ? fields[idx] : 'name';
                                startRowEdit(focus);
                              }
                            : undefined
                        }
                        title={canInlineCandidate && !isEditing ? 'ចុចពីរដងដើម្បីកែជួរនេះ' : undefined}
                        style={interactive || (canInlineCandidate && !isEditing) ? { cursor: 'pointer' } : undefined}
                      >
                        <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{row.noText}</td>
                        {renderEditableCell('name', row.name, { ...tdStyle, textAlign: 'left', fontWeight: 400 }, 'left', 'text', 97)}
                        {renderEditableCell('gender', row.gender, { ...tdStyle, textAlign: 'center' }, 'center', 'gender', 45)}
                        {renderEditableCell('birthDay', row.birthDayText, { ...tdStyle, textAlign: 'center' }, 'center', 'text', 32)}
                        {renderEditableCell('birthMonth', row.birthMonth, { ...tdStyle, textAlign: 'center' }, 'center', 'month', 55)}
                        {renderEditableCell('birthYear', row.birthYearText, { ...tdStyle, textAlign: 'center' }, 'center', 'text', 45)}
                        {renderEditableCell('vassa', row.vassaText, { ...tdStyle, textAlign: 'center' }, 'center', 'text', 34)}
                        {renderEditableCell('monkTitle', row.monkTitle, { ...tdStyle, textAlign: 'left' }, 'left', 'text', 72)}
                        {renderEditableCell('pagoda', row.pagoda, { ...tdStyle, textAlign: 'center' }, 'center', 'text', 65)}
                        {renderEditableCell('commune', row.commune, { ...tdStyle, textAlign: 'center' }, 'center', 'text', 62)}
                        {renderEditableCell('district', row.district, { ...tdStyle, textAlign: 'center' }, 'center', 'text', 61)}
                        {renderEditableCell('province', row.province, { ...tdStyle, textAlign: 'center' }, 'center', 'text', 65)}
                        {renderEditableCell('note', row.note, { ...tdStyle, textAlign: 'center' }, 'center', 'text', 45)}
                        <InlineActionTd
                          show={canInlineCandidate}
                          isEditing={isEditing}
                          onDone={commitLive}
                          onDelete={onDeleteCandidateRow ? () => onDeleteCandidateRow(activeClass.key, row) : null}
                        />
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>

            <div
              className="avoid-break"
              style={{
                marginTop: 8,
                fontFamily: SIEMREAP_FONT,
                fontSize: 12,
                color: '#000000',
                display: 'flex',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 8
              }}
            >
              <div>
                សរុបបេក្ខជន{activeClass.label}៖{' '}
                <strong style={{ fontWeight: 700 }}>{activeClass.counts.totalText} អង្គ/នាក់</strong>{' '}
                (បព្វជិត <strong style={{ fontWeight: 700 }}>{activeClass.counts.monkText}</strong> អង្គ • ប្រុស{' '}
                <strong style={{ fontWeight: 700 }}>{activeClass.counts.maleText}</strong> នាក់ • ស្រី{' '}
                <strong style={{ fontWeight: 700 }}>{activeClass.counts.femaleText}</strong> នាក់)
              </div>
            </div>

            <OfficialExamSignatures signatures={signatures} isLandscape={false} />
          </>
        )}

        {/* ============================================================ */}
        {/* VIEW 2: SUMMARY TABLE (តារាងសង្ខេបបេក្ខជន ត្រី-ទោ-ឯក)          */}
        {/* Matches source Excel sheet 'តារាងសង្ខេប២០២៦' 1:1 (no extra letterhead/signatures) */}
        {/* ============================================================ */}
        {activeSubTab === 'summary' && (
          <>
            <div style={{ textAlign: 'center', marginBottom: 10, color: '#000000' }}>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 18, lineHeight: 1.6 }}>
                {header.summaryTitle}
              </div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 15.5, lineHeight: 1.5 }}>
                {header.academicYearLine}
              </div>
            </div>

            <div
              style={{
                fontFamily: MOUL_FONT,
                fontWeight: 400,
                fontSize: 14.5,
                marginBottom: 8,
                color: '#000000'
              }}
            >
              {header.districtLabel}
            </div>

            <table className="official-grid official-grid-compact" style={{ width: '100%', tableLayout: 'fixed' }}>
              <colgroup>
                {SUMMARY_COLS.map((c) => (
                  <col key={c.key} style={{ width: c.width }} />
                ))}
              </colgroup>
              <thead>
                <tr>
                  <th rowSpan={2} style={{ ...thStyle, fontSize: 14 }}>ល.រ</th>
                  <th rowSpan={2} style={{ ...thStyle, fontSize: 14 }}>ថ្នាក់</th>
                  <th colSpan={3} style={{ ...thStyle, fontSize: 14 }}>ភេទ</th>
                  <th colSpan={2} style={{ ...thStyle, fontSize: 14 }}>សរុប</th>
                  <th rowSpan={2} style={{ ...thStyle, fontSize: 14 }}>ផ្សេងៗ</th>
                </tr>
                <tr>
                  <th className="official-subth" style={thSummarySubStyle}>បព្វជិត</th>
                  <th className="official-subth" style={thSummarySubStyle}>ប្រុស</th>
                  <th className="official-subth" style={thSummarySubStyle}>ស្រី</th>
                  <th className="official-subth" style={thSummarySubStyle}>តាមថ្នាក់</th>
                  <th className="official-subth" style={thSummarySubStyle}>ទាំងអស់</th>
                </tr>
              </thead>
              <tbody>
                {summary.rows.map((row, idx) => (
                  <tr key={row.id}>
                    <td style={{ ...tdPortraitStyle, textAlign: 'center' }}>{row.noText}</td>
                    <td className="official-subtotal-bold" style={{ ...tdPortraitStyle, textAlign: 'left', fontWeight: 700, fontSynthesis: 'weight' }}>{row.label}</td>
                    <td style={{ ...tdPortraitStyle, textAlign: 'center' }}>{row.monkText}</td>
                    <td style={{ ...tdPortraitStyle, textAlign: 'center' }}>{row.maleText}</td>
                    <td style={{ ...tdPortraitStyle, textAlign: 'center' }}>{row.femaleText}</td>
                    <td className="official-subtotal-bold" style={{ ...tdPortraitStyle, textAlign: 'center', fontWeight: 700, fontSynthesis: 'weight' }}>{row.totalText}</td>
                    {idx === 0 && (
                      <td
                        rowSpan={summary.rows.length}
                        className="official-subtotal-bold"
                        style={{
                          ...tdBoldPortraitStyle,
                          textAlign: 'center',
                          fontSize: 16
                        }}
                      >
                        {summary.totals.grandTotalText}
                      </td>
                    )}
                    <td style={{ ...tdPortraitStyle, textAlign: 'center' }}>{row.note}</td>
                  </tr>
                ))}
                <tr>
                  <td colSpan={2} className="official-subtotal-bold" style={{ ...tdBoldPortraitStyle, textAlign: 'center', fontSize: 15.5 }}>
                    សរុប
                  </td>
                  <td className="official-subtotal-bold" style={{ ...tdBoldPortraitStyle, textAlign: 'center' }}>{summary.totals.monkText}</td>
                  <td className="official-subtotal-bold" style={{ ...tdBoldPortraitStyle, textAlign: 'center' }}>{summary.totals.maleText}</td>
                  <td className="official-subtotal-bold" style={{ ...tdBoldPortraitStyle, textAlign: 'center' }}>{summary.totals.femaleText}</td>
                  <td className="official-subtotal-bold" style={{ ...tdBoldPortraitStyle, textAlign: 'center' }}>{summary.totals.grandTotalText}</td>
                  <td className="official-subtotal-bold" style={{ ...tdBoldPortraitStyle, textAlign: 'center' }}>{summary.totals.grandTotalText}</td>
                  <td className="official-subtotal-bold" style={{ ...tdBoldPortraitStyle, textAlign: 'center' }} />
                </tr>
              </tbody>
            </table>
          </>
        )}

        {/* ============================================================ */}
        {/* VIEW 3: EXAM APPLICATION FEE INCOME TABLE (ចំណូលលក់ពាក្យប្រឡង) */}
        {/* Matches source Excel sheet 6 + drawing2.xml 1:1                */}
        {/* ============================================================ */}
        {activeSubTab === 'fee' && (
          <>
            {/* Top-Centered Kingdom + Left-Below School Header */}
            <div style={{ textAlign: 'center', lineHeight: 1.5, marginBottom: 4, color: '#000000' }}>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 16.5 }}>
                ព្រះរាជាណាចក្រកម្ពុជា
              </div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 15 }}>
                ជាតិ{'\u00A0\u00A0'}សាសនា{'\u00A0\u00A0'}ព្រះមហាក្សត្រ
              </div>
              <div style={{ marginTop: 2 }}>
                <KhmerRoyalDivider width={116} height={9} color="#000000" />
              </div>
            </div>

            <div style={{ width: '56%', textAlign: 'center', lineHeight: 1.55, marginBottom: 10, color: '#000000' }}>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13.5 }}>មន្ទីរធម្មការនិងសាសនា</div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13.5 }}>សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង</div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13.5 }}>{header.districtLabel}</div>
            </div>

            {/* Main Report Title from Source TextBox 9 */}
            <div style={{ textAlign: 'center', marginBottom: 12, color: '#000000', lineHeight: 1.62 }}>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 15.5 }}>
                តារាងរបាយការណ៍សង្ខេបស្ដីពី
              </div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.5 }}>
                ចំនួនសមណសិស្សដាក់ពាក្យប្រឡង (បាលីរង) និង (ធម្មវិន័យ ត្រី ទោ ឯក)
              </div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14 }}>
                {header.districtLabel}
              </div>
            </div>

            {/* Table Subtitle Row (R14) */}
            <div style={{ textAlign: 'center', marginBottom: 8, color: '#000000' }}>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.2, lineHeight: 1.55 }}>
                {feeIncome.title}
              </div>
            </div>

            <table
              className={`official-grid official-grid-compact${canInlineFee ? ' has-inline-action-col' : ''}`}
              style={{ width: '100%', tableLayout: 'fixed' }}
            >
              <colgroup>
                {FEE_COLS.map((c) => (
                  <col key={c.key} style={{ width: c.width }} />
                ))}
                <InlineActionCol show={canInlineFee} width={30} />
              </colgroup>
              <thead>
                <tr>
                  <th style={{ ...thStyle, fontSize: DOC_TYPOGRAPHY.tableStandard.headerPx, height: DOC_TYPOGRAPHY.tableStandard.minRowHeightPx, padding: '7px 4px' }}>ល.រ</th>
                  <th style={{ ...thStyle, fontSize: DOC_TYPOGRAPHY.tableStandard.headerPx, height: DOC_TYPOGRAPHY.tableStandard.minRowHeightPx, padding: '7px 4px' }}>បរិយាយ</th>
                  <th style={{ ...thStyle, fontSize: DOC_TYPOGRAPHY.tableStandard.headerPx, height: DOC_TYPOGRAPHY.tableStandard.minRowHeightPx, padding: '7px 4px' }}>ចំនួន</th>
                  <th style={{ ...thStyle, fontSize: DOC_TYPOGRAPHY.tableStandard.headerPx, height: DOC_TYPOGRAPHY.tableStandard.minRowHeightPx, padding: '7px 4px' }}>តម្លៃរាយ</th>
                  <th style={{ ...thStyle, fontSize: DOC_TYPOGRAPHY.tableStandard.headerPx, height: DOC_TYPOGRAPHY.tableStandard.minRowHeightPx, padding: '7px 4px' }}>តម្លៃសរុប</th>
                  <th style={{ ...thStyle, fontSize: DOC_TYPOGRAPHY.tableStandard.headerPx, height: DOC_TYPOGRAPHY.tableStandard.minRowHeightPx, padding: '7px 4px' }}>ផ្សេងៗ</th>
                  <InlineActionTh show={canInlineFee} width={30} />
                </tr>
              </thead>
              <tbody>
                {feeIncome.rows.map((row) => {
                  const isEditingFee = canInlineFee && activeEditingFeeId === row.id;
                  const interactive = Boolean(canEdit && editMode && onClickFeeRow && !canInlineFee);
                  const startFeeEdit = (focus = 'label') => {
                    if (!canInlineFee || isEditingFee) return;
                    const values = {
                      label: row.label || '',
                      count: String(row.count ?? 0),
                      unitPrice: String(row.unitPrice ?? 0),
                      note: row.note || ''
                    };
                    setEditingFeeId(row.id);
                    setFeeRowDraft({ rowId: row.id, focus, orig: values, values: { ...values } });
                  };
                  const setFeeVal = (field, val) =>
                    setFeeRowDraft((p) => (p ? { ...p, values: { ...p.values, [field]: val } } : p));
                  return (
                    <tr
                      key={row.id}
                      onClick={interactive ? () => onClickFeeRow(row) : undefined}
                      onDoubleClick={
                        canInlineFee && !isEditingFee
                          ? (e) => {
                              const td = e.target.closest ? e.target.closest('td') : null;
                              const idx = td ? Array.prototype.indexOf.call(td.parentNode.children, td) : 1;
                              const map = ['no', 'label', 'count', 'unitPrice', 'total', 'note'];
                              const focus = map[idx] && map[idx] !== 'no' && map[idx] !== 'total' ? map[idx] : 'label';
                              startFeeEdit(focus);
                            }
                          : canEdit && onClickFeeRow && !canInlineFee
                            ? () => onClickFeeRow(row)
                            : undefined
                      }
                      title={canInlineFee && !isEditingFee ? 'ចុចពីរដងដើម្បីកែជួរនេះ' : undefined}
                      style={canInlineFee && !isEditingFee ? { cursor: 'pointer' } : undefined}
                    >
                      <td style={{ ...tdPortraitStyle, textAlign: 'center' }}>{row.noText}</td>
                      <td style={{ ...tdPortraitStyle, textAlign: 'left', padding: isEditingFee ? '2px 3px' : tdPortraitStyle.padding }}>
                        {isEditingFee && activeFeeDraft ? (
                          <InlineCellInput
                            align="left"
                            value={activeFeeDraft.values.label}
                            onChange={(v) => setFeeVal('label', v)}
                            onEnter={commitFeeEdit}
                            onEscape={closeFeeEdit}
                            autoFocus={activeFeeDraft.focus === 'label'}
                          />
                        ) : (
                          row.label
                        )}
                      </td>
                      <td style={{ ...tdPortraitStyle, textAlign: 'center', padding: isEditingFee ? '2px 3px' : tdPortraitStyle.padding }}>
                        {isEditingFee && activeFeeDraft ? (
                          <InlineCellInput
                            align="center"
                            inputMode="numeric"
                            value={activeFeeDraft.values.count}
                            onChange={(v) => setFeeVal('count', v)}
                            onEnter={commitFeeEdit}
                            onEscape={closeFeeEdit}
                            autoFocus={activeFeeDraft.focus === 'count'}
                          />
                        ) : (
                          row.countText
                        )}
                      </td>
                      <td style={{ ...tdPortraitStyle, textAlign: 'right', padding: isEditingFee ? '2px 3px' : tdPortraitStyle.padding }}>
                        {isEditingFee && activeFeeDraft ? (
                          <InlineCellInput
                            align="right"
                            inputMode="numeric"
                            value={activeFeeDraft.values.unitPrice}
                            onChange={(v) => setFeeVal('unitPrice', v)}
                            onEnter={commitFeeEdit}
                            onEscape={closeFeeEdit}
                            autoFocus={activeFeeDraft.focus === 'unitPrice'}
                          />
                        ) : (
                          row.unitPriceText
                        )}
                      </td>
                      <td className="official-subtotal-bold" style={{ ...tdPortraitStyle, textAlign: 'right', fontWeight: 700 }}>
                        {row.totalAmountText}
                      </td>
                      <td style={{ ...tdPortraitStyle, textAlign: 'center', padding: isEditingFee ? '2px 3px' : tdPortraitStyle.padding }}>
                        {isEditingFee && activeFeeDraft ? (
                          <InlineCellInput
                            align="center"
                            value={activeFeeDraft.values.note}
                            onChange={(v) => setFeeVal('note', v)}
                            onEnter={commitFeeEdit}
                            onEscape={closeFeeEdit}
                            autoFocus={activeFeeDraft.focus === 'note'}
                          />
                        ) : (
                          row.note
                        )}
                      </td>
                      <InlineActionTd
                        show={canInlineFee}
                        isEditing={isEditingFee}
                        onDone={commitFeeEdit}
                        onDelete={!row.linkedClassKey && onDeleteFeeRow ? () => onDeleteFeeRow(row) : null}
                      />
                    </tr>
                  );
                })}
                <tr>
                  <td colSpan={2} className="official-subtotal-bold" style={{ ...tdBoldPortraitStyle, textAlign: 'center' }}>
                    {feeIncome.dhammaSubtotal.label}
                  </td>
                  <td className="official-subtotal-bold" style={{ ...tdBoldPortraitStyle, textAlign: 'center' }}>
                    {feeIncome.dhammaSubtotal.countText}
                  </td>
                  <td className="official-subtotal-bold" style={{ ...tdBoldPortraitStyle, textAlign: 'right' }}>
                    {feeIncome.dhammaSubtotal.unitPriceText}
                  </td>
                  <td className="official-subtotal-bold" style={{ ...tdBoldPortraitStyle, textAlign: 'right' }}>
                    <span style={{ borderBottom: '1px solid #000000', paddingBottom: 1 }}>
                      {feeIncome.dhammaSubtotal.totalAmountText}
                    </span>
                  </td>
                  <td className="official-subtotal-bold" style={{ ...tdBoldPortraitStyle, textAlign: 'center' }} />
                  <InlineActionBlankTd show={canInlineFee} />
                </tr>
                <tr>
                  <td colSpan={2} className="official-subtotal-bold" style={{ ...tdBoldPortraitStyle, textAlign: 'center' }}>
                    {feeIncome.grandTotal.label}
                  </td>
                  <td className="official-subtotal-bold" style={{ ...tdBoldPortraitStyle, textAlign: 'center' }}>
                    {feeIncome.grandTotal.countText}
                  </td>
                  <td className="official-subtotal-bold" style={{ ...tdBoldPortraitStyle, textAlign: 'right' }}>
                    {feeIncome.grandTotal.unitPriceText}
                  </td>
                  <td className="official-subtotal-bold" style={{ ...tdBoldPortraitStyle, textAlign: 'right' }}>
                    <span style={{ borderBottom: '3px double #000000', paddingBottom: 1 }}>
                      {feeIncome.grandTotal.totalAmountText}
                    </span>
                  </td>
                  <td className="official-subtotal-bold" style={{ ...tdBoldPortraitStyle, textAlign: 'center' }} />
                  <InlineActionBlankTd show={canInlineFee} />
                </tr>
              </tbody>
            </table>

            {/* Exact Fee Income Signatures from source drawing2.xml: អ្នកទទួល (left) & អ្នកប្រគល់ជូន (right, 22 Oct 2026) */}
            <div
              className="signature-block avoid-break"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                marginTop: 22,
                color: '#000000',
                lineHeight: 1.65,
                pageBreakInside: 'avoid',
                breakInside: 'avoid'
              }}
            >
              <div style={{ width: '48%', textAlign: 'center', paddingTop: 14 }}>
                <div style={{ ...getDottedBlankStyle('meta'), whiteSpace: 'nowrap' }}>
                  ថ្ងៃ................ ខែ........... ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០
                </div>
                <div style={{ ...getDottedBlankStyle('meta'), whiteSpace: 'nowrap' }}>
                  ថ្ងៃទី.......... ខែ.......... ឆ្នាំ២០២៦
                </div>
                <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.5, marginTop: 6 }}>
                  អ្នកទទួល
                </div>
              </div>
              <div style={{ width: '48%', textAlign: 'center' }}>
                <div style={{ fontFamily: SIEMREAP_FONT, fontSize: DOC_TYPOGRAPHY.dottedBlank.metaPx, whiteSpace: 'nowrap' }}>
                  ថ្ងៃព្រហស្បតិ៍ ១១កើត ខែអស្សុជ ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០
                </div>
                <div style={{ fontFamily: SIEMREAP_FONT, fontSize: DOC_TYPOGRAPHY.dottedBlank.metaPx, whiteSpace: 'nowrap' }}>
                  ធ្វើនៅ ថ្ងៃទី២២ ខែតុលា ឆ្នាំ២០២៦
                </div>
                <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.5, marginTop: 6 }}>
                  អ្នកប្រគល់ជូន
                </div>
              </div>
            </div>
          </>
        )}
    </div>
  );
});

export default OfficialExamApplicationDocument;
