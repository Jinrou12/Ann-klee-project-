import React from 'react';
import KhmerRoyalDivider from './KhmerRoyalDivider';
import { buildPaliExamModel } from '../utils/paliExamData';
import { EXAM_GENDERS, EXAM_MONTH_OPTIONS } from '../utils/examApplicationBuilder';
import {
  DOC_FONTS,
  DOC_TYPOGRAPHY,
  getSingleLineAutoFitStyle
} from '../utils/documentTypographyStandard';
import {
  InlineActionCol,
  InlineActionTh,
  InlineActionTd,
  InlineCellInput,
  InlineCellSelect
} from './InlineTableEditKit';

const SIEMREAP_FONT = DOC_FONTS.SIEMREAP;
const MOUL_FONT = DOC_FONTS.MOUL;

const thStyle = {
  fontFamily: MOUL_FONT,
  fontWeight: 400,
  fontSize: 12.4,
  lineHeight: 1.44,
  textAlign: 'center',
  verticalAlign: 'middle',
  padding: '4.5px 1.5px',
  color: '#000000',
  background: 'transparent',
  boxSizing: 'border-box'
};

const thSubStyle = {
  ...thStyle,
  fontFamily: MOUL_FONT,
  fontWeight: 400,
  fontSize: 11.6,
  lineHeight: 1.4,
  padding: '3.5px 1px',
  whiteSpace: 'nowrap'
};

const tdStyle = {
  fontFamily: SIEMREAP_FONT,
  fontWeight: 400,
  fontSize: 12.8,
  lineHeight: 1.44,
  padding: '4px 2px',
  height: DOC_TYPOGRAPHY.tableCompact.minRowHeightPx,
  color: '#000000',
  background: 'transparent',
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
      data-pdf-preserve-layout="true"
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
        <div style={{ width: '48%', textAlign: 'center', paddingTop: 14, lineHeight: DOC_TYPOGRAPHY.orgLeft.lineHeight }}>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, ...getSingleLineAutoFitStyle(header.ministry, { baseFontSize: DOC_TYPOGRAPHY.orgLeft.screenPx, maxChars: 34, minFontSize: 12.2 }) }}>
            {header.ministry}
          </div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, ...getSingleLineAutoFitStyle(header.department, { baseFontSize: DOC_TYPOGRAPHY.orgLeft.subLinePx, maxChars: 36, minFontSize: 12 }) }}>
            {header.department}
          </div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, ...getSingleLineAutoFitStyle(header.provinceLine, { baseFontSize: DOC_TYPOGRAPHY.orgLeft.subLinePx, maxChars: 36, minFontSize: 12 }) }}>
            {header.provinceLine}
          </div>
        </div>
        <div style={{ width: '48%', textAlign: 'center', lineHeight: DOC_TYPOGRAPHY.kingdom.lineHeight }}>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.kingdom.screenPx, whiteSpace: 'nowrap' }}>
            ព្រះរាជាណាចក្រកម្ពុជា
          </div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.motto.screenPx, whiteSpace: 'nowrap' }}>
            ជាតិ{'\u00A0\u00A0'}សាសនា{'\u00A0\u00A0'}ព្រះមហាក្សត្រ
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 2 }}>
            <KhmerRoyalDivider width={116} height={9} color="#000000" />
          </div>
        </div>
      </div>

      {/* Centered Document Title */}
      <div style={{ textAlign: 'center', marginBottom: 6, lineHeight: DOC_TYPOGRAPHY.titleMain.lineHeight, color: '#000000' }}>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.titleMain.screenPx }}>
          {header.docTitle}
        </div>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.titleSub.screenPx }}>
          {header.academicYearLine}
        </div>
      </div>

      <div
        style={{
          fontFamily: MOUL_FONT,
          fontWeight: 400,
          fontSize: DOC_TYPOGRAPHY.titleSchool.screenPx,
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
          <col style={{ width: '4.2%' }} />
          <col style={{ width: '16.2%' }} />
          <col style={{ width: '7.8%' }} />
          <col style={{ width: '4.2%' }} />
          <col style={{ width: '7.4%' }} />
          <col style={{ width: '7.8%' }} />
          <col style={{ width: '10.8%' }} />
          <col style={{ width: '10.8%' }} />
          <col style={{ width: '9.4%' }} />
          <col style={{ width: '14.8%' }} />
          <col style={{ width: '6.6%' }} />
          <InlineActionCol show={canInline} width={24} />
        </colgroup>
        <thead>
          <tr>
            <th rowSpan={2} style={thStyle}>ល.រ</th>
            <th rowSpan={2} style={thStyle}>គោត្តនាម-នាម</th>
            <th rowSpan={2} style={thStyle}>ភេទ</th>
            <th colSpan={3} style={thStyle}>ថ្ងៃខែឆ្នាំកំណើត</th>
            <th colSpan={3} style={thStyle}>ទីកន្លែងកំណើត</th>
            <th rowSpan={2} style={thStyle}>គ្រឹស្ថានសិក្សា</th>
            <th rowSpan={2} style={{ ...thStyle, whiteSpace: 'nowrap' }}>ផ្សេងៗ</th>
            <InlineActionTh show={canInline} rowSpan={2} width={24} />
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
              const renderCell = (field, text, align = 'center', kind = 'text', nowrap = false) => (
                <td
                  style={{
                    ...tdStyle,
                    textAlign: align,
                    padding: isEditing ? '2px 2px' : tdStyle.padding,
                    whiteSpace: !isEditing && nowrap ? 'nowrap' : 'normal'
                  }}
                >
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
                  <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{p.noText}</td>
                  {renderCell('name', p.name, 'left', 'text', false)}
                  {renderCell('gender', p.gender, 'center', 'gender', true)}
                  {renderCell('day', p.dayText, 'center', 'text', true)}
                  {renderCell('month', p.month, 'center', 'month', true)}
                  {renderCell('year', p.yearText, 'center', 'text', true)}
                  {renderCell('commune', p.commune, 'center', 'text', false)}
                  {renderCell('district', p.district, 'center', 'text', false)}
                  {renderCell('province', p.province, 'center', 'text', true)}
                  {renderCell('school', p.school, 'center', 'text', true)}
                  {renderCell('note', p.note || '', 'center', 'text', false)}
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
        <div style={{ width: '49%', textAlign: 'center', paddingTop: 12 }}>
          <div style={{ fontFamily: SIEMREAP_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.signatureDate.screenPx, whiteSpace: 'nowrap' }}>
            {signatures.approverSeenLine}
          </div>
          <div style={{ ...getSingleLineAutoFitStyle(signatures.approverLunarDate, { baseFontSize: 14, maxChars: 42, minFontSize: 12 }) }}>
            {signatures.approverLunarDate}
          </div>
          <div style={{ ...getSingleLineAutoFitStyle(signatures.approverSolarDate, { baseFontSize: 14, maxChars: 40, minFontSize: 12 }) }}>
            {signatures.approverSolarDate}
          </div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.signatureTitle.screenPx, marginTop: 4, whiteSpace: 'nowrap' }}>
            {signatures.approverTitle}
          </div>
        </div>
        <div style={{ width: '49%', textAlign: 'center' }}>
          <div style={{ ...getSingleLineAutoFitStyle(signatures.preparerLunarDate, { baseFontSize: 14, maxChars: 42, minFontSize: 12 }) }}>
            {signatures.preparerLunarDate}
          </div>
          <div style={{ ...getSingleLineAutoFitStyle(signatures.preparerSolarDate, { baseFontSize: 14, maxChars: 40, minFontSize: 12 }) }}>
            {signatures.preparerSolarDate}
          </div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.signatureTitle.screenPx, marginTop: 4, whiteSpace: 'nowrap' }}>
            {signatures.preparerTitle}
          </div>
        </div>
      </div>
    </div>
  );
}
