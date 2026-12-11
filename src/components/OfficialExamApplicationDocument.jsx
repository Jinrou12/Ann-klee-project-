import React from 'react';
import { createPortal } from 'react-dom';
import KhmerRoyalDivider from './KhmerRoyalDivider';
import { PrintMarginFrame } from './A4SheetScaler';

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
  fontSize: 11.5,
  lineHeight: 1.45,
  textAlign: 'center',
  verticalAlign: 'middle',
  padding: '5px 3px',
  color: '#000000',
  background: '#ffffff',
  boxSizing: 'border-box'
};

const thSubStyle = {
  ...thStyle,
  fontFamily: SIEMREAP_FONT,
  fontWeight: 700,
  fontSize: 11.5,
  padding: '4px 3px'
};

const tdStyle = {
  fontFamily: SIEMREAP_FONT,
  fontWeight: 400,
  fontSize: 11.8,
  lineHeight: 1.42,
  verticalAlign: 'middle',
  padding: '3.5px 4px',
  color: '#000000',
  background: '#ffffff',
  boxSizing: 'border-box'
};

const tdPortraitStyle = {
  ...tdStyle,
  fontSize: 13,
  padding: '6px 7px'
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
      className="avoid-break"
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
  onClickFeeRow = null,
  onEditCandidateField = null,
  onEditMeta = null
}) {
  const [editingRowId, setEditingRowId] = React.useState(null);
  const inputRefs = React.useRef({});
  const [liveRow, setLiveRow] = React.useState(null);
  const closeLive = () => { setEditingRowId(null); setLiveRow(null); inputRefs.current = {}; };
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
  const deleteLive = () => {
    if (!liveRow || !onClickCandidateRow) return;
    onClickCandidateRow(liveRow.classKey, liveRow.rowRef);
    closeLive();
  };
  if (!examModel) return null;
  const isClassTab = activeSubTab === 'tri' || activeSubTab === 'tho' || activeSubTab === 'ek';
  const isLandscape = isClassTab;
  const { header, classes, summary, feeIncome, signatures } = examModel;

  const activeClass = isClassTab ? classes[activeSubTab] : null;

  return (
    <div
      id={id}
      className={`printable-document${isLandscape ? ' printable-document-landscape' : ''}`}
      data-orientation={isLandscape ? 'landscape' : 'portrait'}
      onDoubleClick={
        canEdit && onEditMeta
          ? (e) => { if (!e.target.closest('table')) onEditMeta(); }
          : undefined
      }
      style={{
        background: '#ffffff',
        color: '#000000',
        boxSizing: 'border-box'
      }}
    >
      <PrintMarginFrame isLandscape={isLandscape}>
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

            <table className="official-grid" style={{ width: '100%', tableLayout: 'fixed' }}>
              <colgroup>
                {CANDIDATE_COLS.map((c) => (
                  <col key={c.key} style={{ width: c.width }} />
                ))}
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
                </tr>
                <tr>
                  <th style={thSubStyle}>ថ្ងៃ</th>
                  <th style={thSubStyle}>ខែ</th>
                  <th style={thSubStyle}>ឆ្នាំ</th>
                  <th style={thSubStyle}>វត្ត</th>
                  <th style={thSubStyle}>ឃុំ/សង្កាត់</th>
                  <th style={thSubStyle}>ក្រុង/ស្រុក</th>
                  <th style={thSubStyle}>រាជធានី/ខេត្ត</th>
                </tr>
              </thead>
              <tbody>
                {activeClass.rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={13}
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
                    const inline = Boolean(canEdit && onEditCandidateField);
                    const isEditing = inline && editingRowId === row.id;
                    const interactive = Boolean(canEdit && editMode && onClickCandidateRow && !inline);
                    const focusField = (field) => {
                      requestAnimationFrame(() => {
                        const el = inputRefs.current[field];
                        if (el) { el.focus(); el.select(); }
                      });
                    };
                    const cell = (field, text, style) => (
                      <td
                        key={field}
                        onClick={isEditing ? () => { setLiveRow((p) => (p ? { ...p, focus: field } : p)); focusField(field); } : undefined}
                        style={
                          isEditing
                            ? { ...style, background: liveRow?.focus === field ? '#ffedd5' : '#fffbeb', outline: liveRow?.focus === field ? '2px solid #ea580c' : '1px solid #fdba74', outlineOffset: -1.5, cursor: 'text' }
                            : style
                        }
                      >
                        {isEditing && liveRow ? liveRow.values[field] : text}
                      </td>
                    );
                    return (
                      <tr
                        key={row.id}
                        onClick={interactive ? () => onClickCandidateRow(activeClass.key, row) : undefined}
                        onDoubleClick={
                          inline && !isEditing
                            ? (e) => {
                                if (editingRowId) return;
                                const td = e.target.closest ? e.target.closest('td') : null;
                                const idx = td ? Array.prototype.indexOf.call(td.parentNode.children, td) : 1;
                                const fields = ['no', 'name', 'gender', 'birthDay', 'birthMonth', 'birthYear', 'vassa', 'monkTitle', 'pagoda', 'commune', 'district', 'province', 'note'];
                                const focus = fields[idx] && fields[idx] !== 'no' ? fields[idx] : 'name';
                                const values = { name: row.name, gender: row.gender, birthDay: row.birthDayText, birthMonth: row.birthMonth, birthYear: row.birthYearText, vassa: row.vassaText, monkTitle: row.monkTitle, pagoda: row.pagoda, commune: row.commune, district: row.district, province: row.province, note: row.note };
                                setEditingRowId(row.id);
                                setLiveRow({ rowId: row.id, classKey: activeClass.key, no: row.noText, focus, orig: values, values: { ...values }, rowRef: row });
                                focusField(focus);
                              }
                            : undefined
                        }
                        title={inline && !isEditing ? 'ចុចពីរដងដើម្បីកែជួរនេះ' : undefined}
                        style={interactive || (inline && !isEditing) ? { cursor: 'pointer' } : undefined}
                      >
                        <td style={{ ...tdStyle, textAlign: 'center', ...(isEditing ? { background: '#fed7aa', outline: '2px solid #ea580c', outlineOffset: -1.5, fontWeight: 700 } : {}) }}>
                          {row.noText}
                        </td>
                        {cell('name', row.name, { ...tdStyle, textAlign: 'left', fontWeight: 400 })}
                        {cell('gender', row.gender, { ...tdStyle, textAlign: 'center' })}
                        {cell('birthDay', row.birthDayText, { ...tdStyle, textAlign: 'center' })}
                        {cell('birthMonth', row.birthMonth, { ...tdStyle, textAlign: 'center' })}
                        {cell('birthYear', row.birthYearText, { ...tdStyle, textAlign: 'center' })}
                        {cell('vassa', row.vassaText, { ...tdStyle, textAlign: 'center' })}
                        {cell('monkTitle', row.monkTitle, { ...tdStyle, textAlign: 'left' })}
                        {cell('pagoda', row.pagoda, { ...tdStyle, textAlign: 'center' })}
                        {cell('commune', row.commune, { ...tdStyle, textAlign: 'center' })}
                        {cell('district', row.district, { ...tdStyle, textAlign: 'center' })}
                        {cell('province', row.province, { ...tdStyle, textAlign: 'center' })}
                        {cell('note', row.note, { ...tdStyle, textAlign: 'center' })}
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

            <table className="official-grid" style={{ width: '100%', tableLayout: 'fixed' }}>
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
                  <th style={{ ...thSubStyle, fontSize: 12 }}>បព្វជិត</th>
                  <th style={{ ...thSubStyle, fontSize: 12 }}>ប្រុស</th>
                  <th style={{ ...thSubStyle, fontSize: 12 }}>ស្រី</th>
                  <th style={{ ...thSubStyle, fontSize: 12 }}>តាមថ្នាក់</th>
                  <th style={{ ...thSubStyle, fontSize: 12 }}>ទាំងអស់</th>
                </tr>
              </thead>
              <tbody>
                {summary.rows.map((row, idx) => (
                  <tr key={row.id}>
                    <td style={{ ...tdPortraitStyle, textAlign: 'center' }}>{row.noText}</td>
                    <td style={{ ...tdPortraitStyle, textAlign: 'left', fontWeight: 700 }}>{row.label}</td>
                    <td style={{ ...tdPortraitStyle, textAlign: 'center' }}>{row.monkText}</td>
                    <td style={{ ...tdPortraitStyle, textAlign: 'center' }}>{row.maleText}</td>
                    <td style={{ ...tdPortraitStyle, textAlign: 'center' }}>{row.femaleText}</td>
                    <td style={{ ...tdPortraitStyle, textAlign: 'center', fontWeight: 700 }}>{row.totalText}</td>
                    {idx === 0 && (
                      <td
                        rowSpan={summary.rows.length}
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
                  <td colSpan={2} style={{ ...tdBoldPortraitStyle, textAlign: 'center' }}>
                    សរុបរួម
                  </td>
                  <td style={{ ...tdBoldPortraitStyle, textAlign: 'center' }}>{summary.totals.monkText}</td>
                  <td style={{ ...tdBoldPortraitStyle, textAlign: 'center' }}>{summary.totals.maleText}</td>
                  <td style={{ ...tdBoldPortraitStyle, textAlign: 'center' }}>{summary.totals.femaleText}</td>
                  <td style={{ ...tdBoldPortraitStyle, textAlign: 'center' }}>{summary.totals.grandTotalText}</td>
                  <td style={{ ...tdBoldPortraitStyle, textAlign: 'center' }}>{summary.totals.grandTotalText}</td>
                  <td style={{ ...tdBoldPortraitStyle, textAlign: 'center' }} />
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

            <table className="official-grid" style={{ width: '100%', tableLayout: 'fixed' }}>
              <colgroup>
                {FEE_COLS.map((c) => (
                  <col key={c.key} style={{ width: c.width }} />
                ))}
              </colgroup>
              <thead>
                <tr>
                  <th style={{ ...thStyle, fontSize: 12.2, padding: '7px 4px' }}>ល.រ</th>
                  <th style={{ ...thStyle, fontSize: 12.2, padding: '7px 4px' }}>បរិយាយ</th>
                  <th style={{ ...thStyle, fontSize: 12.2, padding: '7px 4px' }}>ចំនួន</th>
                  <th style={{ ...thStyle, fontSize: 12.2, padding: '7px 4px' }}>តម្លៃរាយ</th>
                  <th style={{ ...thStyle, fontSize: 12.2, padding: '7px 4px' }}>តម្លៃសរុប</th>
                  <th style={{ ...thStyle, fontSize: 12.2, padding: '7px 4px' }}>ផ្សេងៗ</th>
                </tr>
              </thead>
              <tbody>
                {feeIncome.rows.map((row) => {
                  const interactive = Boolean(canEdit && editMode && onClickFeeRow);
                  return (
                    <tr
                      key={row.id}
                      onClick={interactive ? () => onClickFeeRow(row) : undefined}
                      title={interactive ? 'ចុចដើម្បីកែតម្លៃ ឬចំនួន' : undefined}
                      style={interactive ? { cursor: 'pointer' } : undefined}
                    >
                      <td style={{ ...tdPortraitStyle, textAlign: 'center' }}>{row.noText}</td>
                      <td style={{ ...tdPortraitStyle, textAlign: 'left' }}>{row.label}</td>
                      <td style={{ ...tdPortraitStyle, textAlign: 'center' }}>{row.countText}</td>
                      <td style={{ ...tdPortraitStyle, textAlign: 'right' }}>{row.unitPriceText}</td>
                      <td style={{ ...tdPortraitStyle, textAlign: 'right', fontWeight: 700 }}>
                        {row.totalAmountText}
                      </td>
                      <td style={{ ...tdPortraitStyle, textAlign: 'center' }}>{row.note}</td>
                    </tr>
                  );
                })}
                <tr>
                  <td colSpan={2} style={{ ...tdBoldPortraitStyle, textAlign: 'center' }}>
                    {feeIncome.dhammaSubtotal.label}
                  </td>
                  <td style={{ ...tdBoldPortraitStyle, textAlign: 'center' }}>
                    {feeIncome.dhammaSubtotal.countText}
                  </td>
                  <td style={{ ...tdBoldPortraitStyle, textAlign: 'right' }}>
                    {feeIncome.dhammaSubtotal.unitPriceText}
                  </td>
                  <td style={{ ...tdBoldPortraitStyle, textAlign: 'right' }}>
                    <span style={{ borderBottom: '1px solid #000000', paddingBottom: 1 }}>
                      {feeIncome.dhammaSubtotal.totalAmountText}
                    </span>
                  </td>
                  <td style={{ ...tdBoldPortraitStyle, textAlign: 'center' }} />
                </tr>
                <tr>
                  <td colSpan={2} style={{ ...tdBoldPortraitStyle, textAlign: 'center' }}>
                    {feeIncome.grandTotal.label}
                  </td>
                  <td style={{ ...tdBoldPortraitStyle, textAlign: 'center' }}>
                    {feeIncome.grandTotal.countText}
                  </td>
                  <td style={{ ...tdBoldPortraitStyle, textAlign: 'right' }}>
                    {feeIncome.grandTotal.unitPriceText}
                  </td>
                  <td style={{ ...tdBoldPortraitStyle, textAlign: 'right' }}>
                    <span style={{ borderBottom: '3px double #000000', paddingBottom: 1 }}>
                      {feeIncome.grandTotal.totalAmountText}
                    </span>
                  </td>
                  <td style={{ ...tdBoldPortraitStyle, textAlign: 'center' }} />
                </tr>
              </tbody>
            </table>

            <OfficialExamSignatures signatures={signatures} isLandscape={false} />
          </>
        )}
      </PrintMarginFrame>
      {liveRow && typeof document !== 'undefined' && createPortal(
        <div
          className="no-print exam-live-row-editor"
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); commitLive(); }
            else if (e.key === 'Escape') { e.preventDefault(); closeLive(); }
          }}
          style={{
            position: 'fixed', left: '50%', bottom: 10, transform: 'translateX(-50%)', zIndex: 1600,
            width: 'min(980px, 96vw)', borderRadius: 12, overflow: 'hidden',
            background: '#fff7ed', border: '1.5px solid #fb923c', boxShadow: '0 10px 28px rgba(124, 45, 18, 0.32)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '4px 10px', background: 'linear-gradient(135deg, #ea580c, #c2410c)', color: '#fff', fontSize: 12.5, fontWeight: 800 }}>
            <span>✏️ កែជួរទី {liveRow.no}</span>
            <span style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
              <span style={{ opacity: 0.85, fontWeight: 600, fontSize: 11 }}>Tab បន្ទាប់ • Enter រក្សាទុក • Esc បោះបង់</span>
              <button type="button" onClick={deleteLive} style={{ border: 'none', background: 'rgba(255,255,255,0.2)', color: '#fff', borderRadius: 6, padding: '2px 8px', fontFamily: 'inherit', fontSize: 11.5, fontWeight: 700, cursor: 'pointer' }}>🗑 លុប</button>
              <button type="button" onClick={closeLive} style={{ border: 'none', background: 'rgba(255,255,255,0.2)', color: '#fff', borderRadius: 6, padding: '2px 8px', fontFamily: 'inherit', fontSize: 11.5, fontWeight: 700, cursor: 'pointer' }}>បោះបង់</button>
              <button type="button" onClick={commitLive} style={{ border: 'none', background: '#ffffff', color: '#c2410c', borderRadius: 6, padding: '2px 10px', fontFamily: 'inherit', fontSize: 11.5, fontWeight: 800, cursor: 'pointer' }}>✓ រក្សាទុក</button>
            </span>
          </div>
          <div style={{ display: 'grid', gap: 5, padding: '6px 8px 7px', gridTemplateColumns: '2.2fr 0.8fr 0.6fr 0.9fr 0.9fr 0.65fr 1.4fr 1fr 1.1fr 1fr 1fr 1.1fr' }}>
            {[
              ['name', 'ឈ្មោះ'], ['gender', 'ភេទ'], ['birthDay', 'ថ្ងៃ'], ['birthMonth', 'ខែ'], ['birthYear', 'ឆ្នាំ'], ['vassa', 'វស្សា'],
              ['monkTitle', 'នាមបញ្ញត្តិ'], ['pagoda', 'វត្ត'], ['commune', 'ឃុំ'], ['district', 'ស្រុក'], ['province', 'ខេត្ត'], ['note', 'ផ្សេងៗ']
            ].map(([k, label]) => {
              const on = liveRow.focus === k;
              return (
                <label key={k} style={{ display: 'block', minWidth: 0 }}>
                  <div style={{ fontSize: 9.5, fontWeight: 800, color: on ? '#c2410c' : '#9a3412', lineHeight: 1.2 }}>{label}</div>
                  <input
                    ref={(el) => { if (el) inputRefs.current[k] = el; }}
                    type="text"
                    value={liveRow.values[k] ?? ''}
                    onFocus={() => setLiveRow((p) => (p ? { ...p, focus: k } : p))}
                    onChange={(e) => { const v = e.target.value; setLiveRow((p) => (p ? { ...p, values: { ...p.values, [k]: v } } : p)); }}
                    style={{
                      width: '100%', boxSizing: 'border-box', height: 30, padding: '0 7px', fontSize: 15, fontWeight: 700, fontFamily: 'inherit',
                      color: '#0f172a', background: '#ffffff', borderRadius: 7, outline: 'none',
                      border: on ? '2px solid #ea580c' : '1px solid #fdba74',
                      boxShadow: on ? '0 0 0 3px rgba(234, 88, 12, 0.2)' : 'none'
                    }}
                  />
                </label>
              );
            })}
          </div>
        </div>,
        document.body
      )}    </div>
  );
});

export default OfficialExamApplicationDocument;
