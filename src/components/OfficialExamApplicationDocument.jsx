import React from 'react';
import KhmerRoyalDivider from './KhmerRoyalDivider';
import { EXAM_GENDERS, EXAM_MONTH_OPTIONS } from '../utils/examApplicationBuilder';
import {
  InlineActionCol,
  InlineActionTh,
  InlineActionTd,
  InlineActionBlankTd,
  InlineCellInput,
  InlineCellSelect
} from './InlineTableEditKit';

const SIEMREAP_FONT = "'Khmer OS Siemreap', 'Siemreap', 'Battambang', sans-serif";
const MOUL_FONT = "'Khmer OS Muol Light', 'Khmer OS Moul Light', 'Khmer OS Muol', 'Moul', serif";

const CANDIDATE_COLS = [
  { key: 'no', width: '3.8%' },
  { key: 'name', width: '16.2%' },
  { key: 'gender', width: '6.4%' },
  { key: 'day', width: '3.6%' },
  { key: 'month', width: '6.8%' },
  { key: 'year', width: '5.2%' },
  { key: 'vassa', width: '4.2%' },
  { key: 'monkTitle', width: '12.6%' },
  { key: 'pagoda', width: '9.2%' },
  { key: 'commune', width: '8.6%' },
  { key: 'district', width: '8.2%' },
  { key: 'province', width: '8.4%' },
  { key: 'note', width: '6.8%' }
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
  fontSize: 10.8,
  lineHeight: 1.52,
  textAlign: 'center',
  verticalAlign: 'middle',
  padding: '5.5px 3px',
  color: '#000000',
  background: '#ffffff',
  boxSizing: 'border-box'
};

const thSubStyle = {
  ...thStyle,
  fontFamily: SIEMREAP_FONT,
  fontWeight: 700,
  fontSize: 10.5,
  lineHeight: 1.48,
  padding: '4.5px 2.5px'
};

const tdStyle = {
  fontFamily: SIEMREAP_FONT,
  fontWeight: 400,
  fontSize: 11.2,
  lineHeight: 1.52,
  verticalAlign: 'middle',
  padding: '4.5px 4px',
  color: '#000000',
  background: '#ffffff',
  boxSizing: 'border-box'
};

const tdPortraitStyle = {
  ...tdStyle,
  fontSize: 12.6,
  lineHeight: 1.55,
  padding: '6.5px 7px'
};

const tdBoldPortraitStyle = {
  ...tdPortraitStyle,
  fontWeight: 700
};

function OfficialExamLetterhead({ header, isLandscape }) {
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
          width: isLandscape ? '38%' : '46%',
          textAlign: 'center',
          paddingTop: isLandscape ? 16 : 20,
          lineHeight: 1.55
        }}
      >
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: isLandscape ? 13 : 12.8 }}>
          {header.ministry}
        </div>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: isLandscape ? 12.6 : 12.4 }}>
          {header.department}
        </div>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: isLandscape ? 12.4 : 12.2 }}>
          {header.provinceLine}
        </div>
      </div>

      {/* Right: Kingdom & Motto + Tacteing 3 Royal Divider */}
      <div
        style={{
          width: isLandscape ? '38%' : '46%',
          textAlign: 'center',
          lineHeight: 1.5
        }}
      >
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: isLandscape ? 14.5 : 14.2 }}>
          ព្រះរាជាណាចក្រកម្ពុជា
        </div>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: isLandscape ? 13.5 : 13.2 }}>
          ជាតិ{'\u00A0\u00A0'}សាសនា{'\u00A0\u00A0'}ព្រះមហាក្សត្រ
        </div>
        <div style={{ marginTop: 2 }}>
          <KhmerRoyalDivider width={isLandscape ? 116 : 108} height={8} color="#000000" />
        </div>
      </div>
    </div>
  );
}

function OfficialExamSignatures({ signatures, isLandscape }) {
  return (
    <div
      className="signature-block avoid-break"
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginTop: isLandscape ? 16 : 24,
        color: '#000000',
        pageBreakInside: 'avoid',
        breakInside: 'avoid'
      }}
    >
      {/* Left: Approver (ព្រះគ្រូអនុគណក្រុងកំពង់ចាម) */}
      <div
        style={{
          width: '46%',
          textAlign: 'center',
          paddingTop: 18,
          lineHeight: 1.65
        }}
      >
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: isLandscape ? 12 : 12.5 }}>
          {signatures.approverSeenLine}
        </div>
        <div style={{ fontFamily: SIEMREAP_FONT, fontSize: isLandscape ? 11.8 : 12.2 }}>
          {signatures.approverLunarDate}
        </div>
        <div style={{ fontFamily: SIEMREAP_FONT, fontSize: isLandscape ? 11.8 : 12.2 }}>
          {signatures.approverSolarDate}
        </div>
        <div
          style={{
            fontFamily: MOUL_FONT,
            fontWeight: 400,
            fontSize: isLandscape ? 12.2 : 12.8,
            marginTop: 4
          }}
        >
          {signatures.approverTitle}
        </div>
      </div>

      {/* Right: Preparer (អ្នកធ្វើតារាង) */}
      <div
        style={{
          width: '46%',
          textAlign: 'center',
          lineHeight: 1.65
        }}
      >
        <div style={{ fontFamily: SIEMREAP_FONT, fontSize: isLandscape ? 11.8 : 12.2 }}>
          {signatures.preparerLunarDate}
        </div>
        <div style={{ fontFamily: SIEMREAP_FONT, fontSize: isLandscape ? 11.8 : 12.2 }}>
          {signatures.preparerSolarDate}
        </div>
        <div
          style={{
            fontFamily: MOUL_FONT,
            fontWeight: 400,
            fontSize: isLandscape ? 12.2 : 12.8,
            marginTop: 4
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
 * - subTab 'tri' | 'tho' | 'ek' -> A4 Landscape (1123px × 794px), 13-column candidate roster
 * - subTab 'summary'            -> A4 Portrait  (794px × 1123px), 8-column candidate summary
 * - subTab 'fee'                -> A4 Portrait  (794px × 1123px), 6-column exam fee income report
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
  const isLandscape = isClassTab;
  const { header, summary, feeIncome, signatures } = examModel;
  const canInlineCandidate = Boolean(canEdit && onEditCandidateField);
  const canInlineFee = Boolean(canEdit && onEditFeeRow);

  return (
    <div
      id={id}
      className={`printable-document${isLandscape ? ' printable-document-landscape' : ''}`}
      data-orientation={isLandscape ? 'landscape' : 'portrait'}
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
      <OfficialExamLetterhead header={header} isLandscape={isLandscape} />

        {/* ============================================================ */}
        {/* VIEW 1: CANDIDATE CLASS ROSTER (ថ្នាក់ត្រី / ថ្នាក់ទោ / ថ្នាក់ឯក)  */}
        {/* ============================================================ */}
        {isClassTab && activeClass && (
          <>
            <div style={{ textAlign: 'center', marginBottom: 6, color: '#000000' }}>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13.8, lineHeight: 1.55 }}>
                {header.docTitle}
              </div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.6, lineHeight: 1.5 }}>
                {header.academicYearLine}
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'baseline',
                marginBottom: 5,
                padding: '0 2px',
                color: '#000000'
              }}
            >
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.5 }}>
                {header.districtLabel}
              </div>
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
                <InlineActionCol show={canInlineCandidate} width={30} />
              </colgroup>
              <thead>
                <tr>
                  <th rowSpan={2} style={thStyle}>ល.រ</th>
                  <th rowSpan={2} style={thStyle}>គោត្តនាម-នាម</th>
                  <th rowSpan={2} style={thStyle}>ភេទ</th>
                  <th colSpan={3} style={thStyle}>ថ្ងៃខែឆ្នាំកំណើត</th>
                  <th rowSpan={2} style={thStyle}>វស្សា</th>
                  <th rowSpan={2} style={thStyle}>នាមបញ្ញត្តិ</th>
                  <th colSpan={4} style={thStyle}>ទីតាំងសាលាស្ថិតនៅ</th>
                  <th rowSpan={2} style={thStyle}>ផ្សេងៗ</th>
                  <InlineActionTh show={canInlineCandidate} rowSpan={2} width={30} />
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
                    const renderEditableCell = (field, text, cellStyle, align = 'center', kind = 'text') => (
                      <td key={field} style={{ ...cellStyle, padding: isEditing ? '2px 2px' : cellStyle.padding }}>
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
                        <td style={{ ...tdStyle, textAlign: 'center' }}>{row.noText}</td>
                        {renderEditableCell('name', row.name, { ...tdStyle, textAlign: 'left', fontWeight: 400 }, 'left')}
                        {renderEditableCell('gender', row.gender, { ...tdStyle, textAlign: 'center' }, 'center', 'gender')}
                        {renderEditableCell('birthDay', row.birthDayText, { ...tdStyle, textAlign: 'center' }, 'center')}
                        {renderEditableCell('birthMonth', row.birthMonth, { ...tdStyle, textAlign: 'center' }, 'center', 'month')}
                        {renderEditableCell('birthYear', row.birthYearText, { ...tdStyle, textAlign: 'center' }, 'center')}
                        {renderEditableCell('vassa', row.vassaText, { ...tdStyle, textAlign: 'center' }, 'center')}
                        {renderEditableCell('monkTitle', row.monkTitle, { ...tdStyle, textAlign: 'left' }, 'left')}
                        {renderEditableCell('pagoda', row.pagoda, { ...tdStyle, textAlign: 'center' }, 'center')}
                        {renderEditableCell('commune', row.commune, { ...tdStyle, textAlign: 'center' }, 'center')}
                        {renderEditableCell('district', row.district, { ...tdStyle, textAlign: 'center' }, 'center')}
                        {renderEditableCell('province', row.province, { ...tdStyle, textAlign: 'center' }, 'center')}
                        {renderEditableCell('note', row.note, { ...tdStyle, textAlign: 'center' }, 'center')}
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

            <OfficialExamSignatures signatures={signatures} isLandscape />
          </>
        )}

        {/* ============================================================ */}
        {/* VIEW 2: SUMMARY TABLE (តារាងសង្ខេបបេក្ខជន ត្រី-ទោ-ឯក)          */}
        {/* ============================================================ */}
        {activeSubTab === 'summary' && (
          <>
            <div style={{ textAlign: 'center', marginBottom: 10, color: '#000000' }}>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13.8, lineHeight: 1.6 }}>
                {header.summaryTitle}
              </div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.6, lineHeight: 1.5 }}>
                {header.academicYearLine}
              </div>
            </div>

            <div
              style={{
                fontFamily: MOUL_FONT,
                fontWeight: 400,
                fontSize: 12.5,
                marginBottom: 6,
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
                  <th rowSpan={2} style={{ ...thStyle, fontSize: 12 }}>ល.រ</th>
                  <th rowSpan={2} style={{ ...thStyle, fontSize: 12 }}>ថ្នាក់</th>
                  <th colSpan={3} style={{ ...thStyle, fontSize: 12 }}>ភេទ</th>
                  <th colSpan={2} style={{ ...thStyle, fontSize: 12 }}>សរុប</th>
                  <th rowSpan={2} style={{ ...thStyle, fontSize: 12 }}>ផ្សេងៗ</th>
                </tr>
                <tr>
                  <th className="official-subth" style={{ ...thSubStyle, fontSize: 12 }}>បព្វជិត</th>
                  <th className="official-subth" style={{ ...thSubStyle, fontSize: 12 }}>ប្រុស</th>
                  <th className="official-subth" style={{ ...thSubStyle, fontSize: 12 }}>ស្រី</th>
                  <th className="official-subth" style={{ ...thSubStyle, fontSize: 12 }}>តាមថ្នាក់</th>
                  <th className="official-subth" style={{ ...thSubStyle, fontSize: 12 }}>ទាំងអស់</th>
                </tr>
              </thead>
              <tbody>
                {summary.rows.map((row, idx) => (
                  <tr key={row.id}>
                    <td style={{ ...tdPortraitStyle, textAlign: 'center' }}>{row.noText}</td>
                    <td className="official-subtotal-bold" style={{ ...tdPortraitStyle, textAlign: 'left', fontWeight: 700 }}>{row.label}</td>
                    <td style={{ ...tdPortraitStyle, textAlign: 'center' }}>{row.monkText}</td>
                    <td style={{ ...tdPortraitStyle, textAlign: 'center' }}>{row.maleText}</td>
                    <td style={{ ...tdPortraitStyle, textAlign: 'center' }}>{row.femaleText}</td>
                    <td className="official-subtotal-bold" style={{ ...tdPortraitStyle, textAlign: 'center', fontWeight: 700 }}>{row.totalText}</td>
                    {idx === 0 && (
                      <td
                        rowSpan={summary.rows.length}
                        className="official-subtotal-bold"
                        style={{
                          ...tdBoldPortraitStyle,
                          textAlign: 'center',
                          fontSize: 14.5
                        }}
                      >
                        {summary.totals.grandTotalText}
                      </td>
                    )}
                    <td style={{ ...tdPortraitStyle, textAlign: 'center' }}>{row.note}</td>
                  </tr>
                ))}
                <tr>
                  <td colSpan={2} className="official-subtotal-bold" style={{ ...tdBoldPortraitStyle, textAlign: 'center' }}>
                    សរុបរួម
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

            <OfficialExamSignatures signatures={signatures} isLandscape={false} />
          </>
        )}

        {/* ============================================================ */}
        {/* VIEW 3: EXAM APPLICATION FEE INCOME TABLE (ចំណូលលក់ពាក្យប្រឡង) */}
        {/* ============================================================ */}
        {activeSubTab === 'fee' && (
          <>
            <div style={{ textAlign: 'center', marginBottom: 12, color: '#000000' }}>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13.5, lineHeight: 1.65 }}>
                {feeIncome.title}
              </div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.5, lineHeight: 1.5 }}>
                {header.academicYearLine}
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
                  <th style={{ ...thStyle, fontSize: 12, padding: '7px 4px' }}>ល.រ</th>
                  <th style={{ ...thStyle, fontSize: 12, padding: '7px 4px' }}>បរិយាយ</th>
                  <th style={{ ...thStyle, fontSize: 12, padding: '7px 4px' }}>ចំនួន</th>
                  <th style={{ ...thStyle, fontSize: 12, padding: '7px 4px' }}>តម្លៃរាយ</th>
                  <th style={{ ...thStyle, fontSize: 12, padding: '7px 4px' }}>តម្លៃសរុប</th>
                  <th style={{ ...thStyle, fontSize: 12, padding: '7px 4px' }}>ផ្សេងៗ</th>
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

            <OfficialExamSignatures signatures={signatures} isLandscape={false} />
          </>
        )}
    </div>
  );
});

export default OfficialExamApplicationDocument;
