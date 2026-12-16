import React, { useState } from 'react';
import KhmerRoyalDivider from './KhmerRoyalDivider';
import DraggableOfficialStampBlock from './DraggableOfficialStampBlock';
import { toKhmerDigits } from '../utils/khmerNumerals';
import { formatOfficialDocNo, isBlankOrDotPlaceholder } from '../utils/fillableFieldHelpers';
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
  InlineCellInput
} from './InlineTableEditKit';

const MOUL_FONT = DOC_FONTS.MOUL;
const SIEMREAP_FONT = DOC_FONTS.SIEMREAP;

const MONTH_KH = ['១', '២', '៣', '៤', '៥', '៦', '៧', '៨', '៩', '១០', '១១', '១២'];

const thMain = {
  fontFamily: MOUL_FONT,
  fontWeight: 400,
  fontSize: DOC_TYPOGRAPHY.tableLandscapeCompact.headerPx,
  lineHeight: 1.44,
  textAlign: 'center',
  verticalAlign: 'middle',
  padding: '4.5px 2.5px',
  color: '#000000',
  background: 'transparent',
  whiteSpace: 'nowrap'
};

const thMonth = {
  fontFamily: SIEMREAP_FONT,
  fontWeight: 700,
  fontSize: 10.2,
  lineHeight: 1.38,
  textAlign: 'center',
  verticalAlign: 'middle',
  padding: '3px 1px',
  color: '#000000',
  background: 'transparent',
  whiteSpace: 'nowrap'
};

const tdBase = {
  fontFamily: SIEMREAP_FONT,
  fontWeight: 400,
  fontSize: DOC_TYPOGRAPHY.tableLandscapeCompact.cellPx,
  lineHeight: DOC_TYPOGRAPHY.tableLandscapeCompact.lineHeight,
  verticalAlign: 'middle',
  padding: DOC_TYPOGRAPHY.tableLandscapeCompact.padding,
  color: '#000000',
  background: 'transparent'
};

export default function AnnualActionPlanDocument({
  id,
  plan,
  activities = [],
  useKhmerNumerals = true,
  canEdit = false,
  onToggleMonth = null,
  onInlineSaveRow = null,
  onDeleteRow = null,
  onChangeStampOffsets = null
}) {
  const [editingRowId, setEditingRowId] = useState(null);
  const [rowDraft, setRowDraft] = useState(null);

  const fmt = (v) => (useKhmerNumerals ? toKhmerDigits(v) : String(v ?? ''));
  const canInline = Boolean(canEdit && onInlineSaveRow);
  const activeDraft =
    canInline && rowDraft && activities.some((r) => r.id === rowDraft.rowId) ? rowDraft : null;
  const activeEditingId = activeDraft ? editingRowId : null;

  const closeEdit = () => {
    setEditingRowId(null);
    setRowDraft(null);
  };

  const commitEdit = () => {
    if (!activeDraft || !onInlineSaveRow) return closeEdit();
    onInlineSaveRow(activeDraft.rowId, activeDraft.values);
    closeEdit();
  };

  return (
    <div
      id={id}
      className="printable-document printable-document-landscape"
      data-orientation="landscape"
      style={{ background: '#ffffff', color: '#000000' }}
    >
      {/* Top-Centered Kingdom Letterhead (App Standard Rule 22) */}
      <div style={{ textAlign: 'center', marginBottom: 6, lineHeight: DOC_TYPOGRAPHY.kingdom.lineHeight }}>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.kingdom.screenPx, whiteSpace: 'nowrap' }}>
          {plan.kingdom || 'ព្រះរាជាណាចក្រកម្ពុជា'}
        </div>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.motto.screenPx, whiteSpace: 'nowrap' }}>
          {plan.motto || 'ជាតិ សាសនា ព្រះមហាក្សត្រ'}
        </div>
        <div style={{ marginTop: 2 }}>
          <KhmerRoyalDivider width={116} height={8} color="#000000" />
        </div>
      </div>

      {/* Main Centered Title */}
      <div
        style={{
          textAlign: 'center',
          fontFamily: MOUL_FONT,
          fontWeight: 400,
          fontSize: DOC_TYPOGRAPHY.titleSub.screenPx,
          lineHeight: 1.58,
          marginBottom: 8
        }}
      >
        {plan.title}
      </div>

      {/* 17-Column Hairline Official Grid Table */}
      <table
        className={`official-grid official-grid-compact${canInline ? ' has-inline-action-col' : ''}`}
        style={{ width: '100%', tableLayout: 'fixed' }}
      >
        <colgroup>
          <col style={{ width: '3.2%' }} />
          <col style={{ width: '34.3%' }} />
          <col style={{ width: '20.5%' }} />
          <col style={{ width: '6%' }} />
          {MONTH_KH.map((m) => (
            <col key={m} style={{ width: '2.5%' }} />
          ))}
          <col style={{ width: '6%' }} />
          <InlineActionCol show={canInline} width={28} />
        </colgroup>
        <thead>
          <tr>
            <th rowSpan={2} style={thMain}>ល.រ</th>
            <th rowSpan={2} style={thMain}>បរិយាយ</th>
            <th rowSpan={2} style={thMain}>អ្នកទទួលខុសត្រូវ</th>
            <th rowSpan={2} style={thMain}>ថវិការ</th>
            <th colSpan={12} style={thMain}>ផែនការអនុវត្តរយៈពេល១ឆ្នាំ</th>
            <th rowSpan={2} style={thMain}>ផ្សេងៗ</th>
            <InlineActionTh show={canInline} rowSpan={2} width={28} />
          </tr>
          <tr>
            {MONTH_KH.map((m, idx) => (
              <th key={idx} className="official-subth" style={thMonth}>
                {useKhmerNumerals ? m : String(idx + 1)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {activities.map((row, idx) => {
            const isEditing = canInline && activeEditingId === row.id;
            const months = Array.isArray(row.months) && row.months.length === 12
              ? row.months
              : Array(12).fill(false);

            const startEdit = (focus = 'description') => {
              if (!canInline || isEditing) return;
              setEditingRowId(row.id);
              setRowDraft({
                rowId: row.id,
                focus,
                values: {
                  description: row.description || '',
                  owner: row.owner || '',
                  budget: row.budget || '',
                  note: row.note || ''
                }
              });
            };

            const setVal = (field, val) =>
              setRowDraft((prev) =>
                prev ? { ...prev, values: { ...prev.values, [field]: val } } : prev
              );

            const renderTextCell = (field, text, align = 'left', colPx = 180, allowWrapOverflow = false) => {
              const fit = !isEditing
                ? getLandscapeCellAutoFitStyle(text, { colPx, allowWrapOverflow })
                : undefined;
              return (
                <td
                  onDoubleClick={() => startEdit(field)}
                  title={canInline && !isEditing ? 'ចុចពីរដង ដើម្បីកែប្រែជួរនេះ' : undefined}
                  style={{
                    ...tdBase,
                    ...(fit || {}),
                    textAlign: align,
                    padding: isEditing ? '2px 2px' : tdBase.padding,
                    cursor: canInline && !isEditing ? 'pointer' : 'default'
                  }}
                >
                  {isEditing && activeDraft ? (
                    <InlineCellInput
                      compact
                      align={align}
                      value={activeDraft.values[field]}
                      onChange={(v) => setVal(field, v)}
                      onEnter={commitEdit}
                      onEscape={closeEdit}
                      autoFocus={activeDraft.focus === field}
                    />
                  ) : (
                    text
                  )}
                </td>
              );
            };

            return (
              <tr key={row.id}>
                <td style={{ ...tdBase, textAlign: 'center', whiteSpace: 'nowrap' }}>{fmt(idx + 1)}</td>
                {renderTextCell('description', row.description, 'left', 336, true)}
                {renderTextCell('owner', row.owner, 'center', 200, false)}
                {renderTextCell('budget', fmt(row.budget), 'center', 56, false)}
                {months.map((checked, mIdx) => (
                  <td
                    key={mIdx}
                    onClick={() => {
                      if (canEdit && onToggleMonth) onToggleMonth(row.id, mIdx);
                    }}
                    title={canEdit ? `ចុចដើម្បី បើក/បិទ ខែ ${MONTH_KH[mIdx]}` : undefined}
                    style={{
                      ...tdBase,
                      textAlign: 'center',
                      padding: '2.5px 1px',
                      fontWeight: 700,
                      fontSize: 10.6,
                      whiteSpace: 'nowrap',
                      cursor: canEdit && onToggleMonth ? 'pointer' : 'default',
                      userSelect: 'none'
                    }}
                  >
                    {checked ? 'x' : ''}
                  </td>
                ))}
                {renderTextCell('note', row.note, 'center', 56, false)}
                <InlineActionTd
                  show={canInline}
                  isEditing={isEditing}
                  onEdit={() => startEdit('description')}
                  onSave={commitEdit}
                  onCancel={closeEdit}
                  onDelete={onDeleteRow ? () => onDeleteRow(row) : null}
                />
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Dual Signatures matching Doc 07 P002 verbatim */}
      <div
        className="signature-block avoid-break print-keep-together"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          marginTop: 18,
          padding: '0 24px',
          fontFamily: SIEMREAP_FONT,
          fontSize: 13.8,
          lineHeight: 1.65,
          color: '#000000'
        }}
      >
        {/* Left: Director Approval */}
        <div style={{ width: '42%', textAlign: 'center', position: 'relative' }}>
          <div style={{ whiteSpace: 'nowrap', ...(isBlankOrDotPlaceholder(plan.leftRefLine) ? getDottedBlankStyle('meta') : {}) }}>{formatOfficialDocNo(plan.leftRefLine, { prefix: 'លេខ ', suffix: ' ប.ព.ហ.ណ', fallbackDots: '........................' })}</div>
          <div style={{ whiteSpace: 'nowrap' }}>{plan.leftApproveLine || 'បានឃើញនិងឯកភាព អនុម័ត'}</div>
          <DraggableOfficialStampBlock
            variant="action_plan"
            signerTitle={plan.leftRole || 'ព្រះនាយកសាលា'}
            titleFontSize={14.5}
            titleColor="#000000"
            signerName={plan.leftSignerName || ''}
            signerNameColor="#FF0000"
            signerNameFontSize={14.8}
            showStampAndSignature={Boolean(plan.showOfficialStamp)}
            offsets={plan.stampOffsets}
            canDrag={Boolean(canEdit && onChangeStampOffsets)}
            onChangeOffsets={onChangeStampOffsets}
          />
        </div>

        {/* Right: Planner Signature */}
        <div style={{ width: '46%', textAlign: 'center' }}>
          <div style={{ ...getSingleLineAutoFitStyle(plan.rightLunar, { baseFontSize: 14, maxChars: 48, minFontSize: 12 }) }}>{plan.rightLunar}</div>
          <div style={{ ...getSingleLineAutoFitStyle(plan.rightSolar, { baseFontSize: 14, maxChars: 46, minFontSize: 12 }) }}>{plan.rightSolar}</div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.2, marginTop: 2, whiteSpace: 'nowrap' }}>
            {plan.rightRoleLine1 || 'អ្នកធ្វើផែនការប្រចាំឆ្នាំ'}
          </div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.2, whiteSpace: 'nowrap' }}>
            {plan.rightRoleLine2 || 'រដ្ឋបាល និងហិរញ្ញវត្ថុ'}
          </div>
          <div style={{ height: 48 }} />
        </div>
      </div>
    </div>
  );
}
