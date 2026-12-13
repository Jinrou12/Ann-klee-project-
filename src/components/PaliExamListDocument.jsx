import React from 'react';
import KhmerRoyalDivider from './KhmerRoyalDivider';
import { buildPaliExamModel } from '../utils/paliExamData';
import { EXAM_GENDERS, EXAM_MONTH_OPTIONS } from '../utils/examApplicationBuilder';
import {
  InlineActionCol,
  InlineActionTh,
  InlineActionTd,
  InlineCellInput,
  InlineCellSelect
} from './InlineTableEditKit';

const SIEMREAP_FONT = "'Khmer OS Siemreap', 'Siemreap', 'Battambang', sans-serif";
const MOUL_FONT = "'Khmer OS Muol Light', 'Khmer OS Moul Light', 'Khmer OS Muol', 'Moul', serif";

const thStyle = {
  fontFamily: MOUL_FONT,
  fontWeight: 400,
  fontSize: 11.4,
  lineHeight: 1.5,
  textAlign: 'center',
  verticalAlign: 'middle',
  padding: '5px 2.5px',
  color: '#000000',
  background: '#ffffff',
  boxSizing: 'border-box'
};

const thSubStyle = {
  ...thStyle,
  fontFamily: MOUL_FONT,
  fontWeight: 400,
  fontSize: 10.8,
  lineHeight: 1.48,
  padding: '4.5px 2px'
};

const tdStyle = {
  fontFamily: SIEMREAP_FONT,
  fontWeight: 400,
  fontSize: 12.2,
  lineHeight: 1.52,
  padding: '4.5px 3px',
  color: '#000000',
  verticalAlign: 'middle',
  boxSizing: 'border-box'
};

/**
 * Authentic A4 Portrait Printable Document: បញ្ជីឈ្មោះបេក្ខសមណៈ-បេក្ខជនប្រឡងបាលីរង
 * Uses .printable-document (no nested PrintMarginFrame, no conflicting .admin-a4-page-sheet)
 * so PC Print, Mobile Print, PDF Export, and A4SheetScaler margins work 1:1.
 */
export default function PaliExamListDocument({
  id = 'printable-pali-exam-list',
  paliModel,
  canEdit = false,
  onEditRow = null,
  onEditPaliRowField = null,
  onDeleteRow = null,
  onEditMeta = null
}) {
  const model = paliModel || buildPaliExamModel();
  const { header, signatures, rows } = model;
  const [editingRowId, setEditingRowId] = React.useState(null);
  const [rowDraft, setRowDraft] = React.useState(null);

  const canInline = Boolean(canEdit && onEditPaliRowField);
  const activeDraft =
    canInline && rowDraft && rows.some((r) => r.id === rowDraft.rowId) ? rowDraft : null;
  const activeEditingId = activeDraft ? editingRowId : null;

  const closeEdit = () => {
    setEditingRowId(null);
    setRowDraft(null);
  };

  const commitEdit = () => {
    if (!activeDraft || !onEditPaliRowField) return closeEdit();
    onEditPaliRowField(activeDraft.rowId, activeDraft.values);
    closeEdit();
  };

  return (
    <div
      id={id}
      className="printable-document"
      data-orientation="portrait"
      onDoubleClick={
        canEdit && onEditMeta
          ? (e) => {
              if (!e.target.closest('table.official-grid')) onEditMeta();
            }
          : undefined
      }
      style={{
        background: '#ffffff',
        color: '#000000',
        fontFamily: SIEMREAP_FONT,
        fontSynthesis: 'weight style',
        boxSizing: 'border-box'
      }}
    >
      {/* Official Two-Column Letterhead matching OfficialExamApplicationDocument */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          marginBottom: 8,
          color: '#000000'
        }}
      >
        <div style={{ width: '44%', textAlign: 'center', paddingTop: 14, lineHeight: 1.55 }}>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14 }}>
            {header.ministry}
          </div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14 }}>
            {header.department}
          </div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14 }}>
            {header.provinceLine}
          </div>
        </div>
        <div style={{ width: '50%', textAlign: 'center', lineHeight: 1.5 }}>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 15.5 }}>
            ព្រះរាជាណាចក្រកម្ពុជា
          </div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14 }}>
            ជាតិ{'\u00A0\u00A0'}សាសនា{'\u00A0\u00A0'}ព្រះមហាក្សត្រ
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 2 }}>
            <KhmerRoyalDivider width={116} height={9} color="#000000" />
          </div>
        </div>
      </div>

      {/* Centered Document Title */}
      <div style={{ textAlign: 'center', marginBottom: 6, lineHeight: 1.55, color: '#000000' }}>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 15 }}>
          {header.docTitle}
        </div>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.5 }}>
          {header.academicYearLine}
        </div>
      </div>

      <div
        style={{
          fontFamily: MOUL_FONT,
          fontWeight: 400,
          fontSize: 14,
          marginBottom: 5,
          color: '#000000'
        }}
      >
        {header.districtLabel}
      </div>

      <table
        className={`official-grid official-grid-compact${canInline ? ' has-inline-action-col' : ''}`}
        style={{ width: '100%', tableLayout: 'fixed' }}
      >
        <colgroup>
          <col style={{ width: '4.5%' }} />
          <col style={{ width: '15.5%' }} />
          <col style={{ width: '7.2%' }} />
          <col style={{ width: '4.3%' }} />
          <col style={{ width: '7.5%' }} />
          <col style={{ width: '6%' }} />
          <col style={{ width: '10.5%' }} />
          <col style={{ width: '10.5%' }} />
          <col style={{ width: '9.5%' }} />
          <col style={{ width: '16%' }} />
          <col style={{ width: '8.5%' }} />
          <InlineActionCol show={canInline} width={30} />
        </colgroup>
        <thead>
          <tr>
            <th rowSpan={2} style={thStyle}>ល.រ</th>
            <th rowSpan={2} style={thStyle}>គោត្តនាម-នាម</th>
            <th rowSpan={2} style={thStyle}>ភេទ</th>
            <th colSpan={3} style={thStyle}>ថ្ងៃខែឆ្នាំកំណើត</th>
            <th colSpan={3} style={thStyle}>ទីកន្លែងកំណើត</th>
            <th rowSpan={2} style={thStyle}>គ្រឹស្ថានសិក្សា</th>
            <th rowSpan={2} style={thStyle}>ផ្សេងៗ</th>
            <InlineActionTh show={canInline} rowSpan={2} width={30} />
          </tr>
          <tr>
            <th className="official-subth" style={thSubStyle}>ថ្ងៃ</th>
            <th className="official-subth" style={thSubStyle}>ខែ</th>
            <th className="official-subth" style={thSubStyle}>ឆ្នាំ</th>
            <th className="official-subth" style={thSubStyle}>ឃុំ/សង្កាត់</th>
            <th className="official-subth" style={thSubStyle}>ស្រុក/ក្រុង</th>
            <th className="official-subth" style={thSubStyle}>ខេត្ត</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={canInline ? 12 : 11} style={{ ...tdStyle, textAlign: 'center', padding: '16px 8px', color: '#64748b' }}>
                មិនទាន់មានទិន្នន័យបេក្ខជនប្រឡងសាលាបាលីរងសម្រាប់ឆ្នាំនេះនៅឡើយទេ
              </td>
            </tr>
          ) : (
            rows.map((p) => {
              const isEditing = canInline && activeEditingId === p.id;
              const startEdit = (focus = 'name') => {
                if (!canInline || isEditing) return;
                setEditingRowId(p.id);
                setRowDraft({
                  rowId: p.id,
                  focus,
                  values: {
                    name: p.name || '',
                    gender: p.gender || 'បព្វជិត',
                    day: p.day || '',
                    month: p.month || '',
                    year: p.year || '',
                    commune: p.commune || '',
                    district: p.district || '',
                    province: p.province || '',
                    school: p.school || '',
                    note: p.note || ''
                  }
                });
              };
              const setVal = (field, val) =>
                setRowDraft((prev) => (prev ? { ...prev, values: { ...prev.values, [field]: val } } : prev));
              const renderCell = (field, text, align = 'center', kind = 'text') => (
                <td style={{ ...tdStyle, textAlign: align, padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                  {isEditing && activeDraft ? (
                    kind === 'gender' ? (
                      <InlineCellSelect
                        compact
                        align="center"
                        value={activeDraft.values[field]}
                        options={EXAM_GENDERS}
                        onChange={(v) => setVal(field, v)}
                        onEnter={commitEdit}
                        onEscape={closeEdit}
                        autoFocus={activeDraft.focus === field}
                      />
                    ) : kind === 'month' ? (
                      <InlineCellSelect
                        compact
                        align="center"
                        value={activeDraft.values[field]}
                        options={EXAM_MONTH_OPTIONS}
                        includeEmptyOption
                        onChange={(v) => setVal(field, v)}
                        onEnter={commitEdit}
                        onEscape={closeEdit}
                        autoFocus={activeDraft.focus === field}
                      />
                    ) : (
                      <InlineCellInput
                        compact
                        align={align}
                        value={activeDraft.values[field]}
                        onChange={(v) => setVal(field, v)}
                        onEnter={commitEdit}
                        onEscape={closeEdit}
                        autoFocus={activeDraft.focus === field}
                      />
                    )
                  ) : (
                    text
                  )}
                </td>
              );
              return (
                <tr
                  key={p.id}
                  onDoubleClick={
                    canInline && !isEditing
                      ? (e) => {
                          const td = e.target.closest ? e.target.closest('td') : null;
                          const idx = td ? Array.prototype.indexOf.call(td.parentNode.children, td) : 1;
                          const fields = ['no', 'name', 'gender', 'day', 'month', 'year', 'commune', 'district', 'province', 'school', 'note'];
                          const focus = fields[idx] && fields[idx] !== 'no' ? fields[idx] : 'name';
                          startEdit(focus);
                        }
                      : canEdit && onEditRow && !canInline
                        ? () => onEditRow(p)
                        : undefined
                  }
                  title={canInline && !isEditing ? 'ចុចពីរដងដើម្បីកែបេក្ខជននេះ' : undefined}
                  style={canInline && !isEditing ? { cursor: 'pointer' } : undefined}
                >
                  <td style={{ ...tdStyle, textAlign: 'center' }}>{p.noText}</td>
                  {renderCell('name', p.name, 'left')}
                  {renderCell('gender', p.gender, 'center', 'gender')}
                  {renderCell('day', p.dayText, 'center')}
                  {renderCell('month', p.month, 'center', 'month')}
                  {renderCell('year', p.yearText, 'center')}
                  {renderCell('commune', p.commune, 'center')}
                  {renderCell('district', p.district, 'center')}
                  {renderCell('province', p.province, 'center')}
                  {renderCell('school', p.school, 'center')}
                  {renderCell('note', p.note || '', 'center')}
                  <InlineActionTd
                    show={canInline}
                    isEditing={isEditing}
                    onDone={commitEdit}
                    onDelete={onDeleteRow ? () => onDeleteRow(p) : null}
                  />
                </tr>
              );
            })
          )}
        </tbody>
      </table>

      <div
        className="signature-block avoid-break"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          marginTop: 18,
          fontSize: 12,
          lineHeight: 1.65,
          color: '#000000',
          pageBreakInside: 'avoid',
          breakInside: 'avoid'
        }}
      >
        <div style={{ width: '48%', textAlign: 'center', paddingTop: 16 }}>
          <div style={{ fontFamily: SIEMREAP_FONT, fontWeight: 400, fontSize: 14 }}>
            {signatures.approverSeenLine}
          </div>
          <div style={{ fontSize: 14 }}>{signatures.approverLunarDate}</div>
          <div style={{ fontSize: 14 }}>{signatures.approverSolarDate}</div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.5, marginTop: 4 }}>
            {signatures.approverTitle}
          </div>
        </div>
        <div style={{ width: '46%', textAlign: 'center' }}>
          <div style={{ fontSize: 14 }}>{signatures.preparerLunarDate}</div>
          <div style={{ fontSize: 14 }}>{signatures.preparerSolarDate}</div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.5, marginTop: 4 }}>
            {signatures.preparerTitle}
          </div>
        </div>
      </div>
    </div>
  );
}
