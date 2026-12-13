import React, { useState } from 'react';
import KhmerRoyalDivider from './KhmerRoyalDivider';
import { toKhmerDigits } from '../utils/khmerNumerals';
import { formatOfficialDocNo } from '../utils/fillableFieldHelpers';
import {
  InlineActionCol,
  InlineActionTh,
  InlineActionTd,
  InlineCellInput
} from './InlineTableEditKit';

const MOUL_FONT = "'Khmer OS Muol Light', 'Khmer OS Moul Light', 'Khmer OS Muol', 'Moul', serif";
const SIEMREAP_FONT = "'Khmer OS Siemreap', 'Siemreap', 'Battambang', sans-serif";

const MONTH_KH = ['១', '២', '៣', '៤', '៥', '៦', '៧', '៨', '៩', '១០', '១១', '១២'];

const thMain = {
  fontFamily: MOUL_FONT,
  fontWeight: 400,
  fontSize: 10.5,
  lineHeight: 1.48,
  textAlign: 'center',
  verticalAlign: 'middle',
  padding: '5px 3px',
  color: '#000000',
  background: '#ffffff'
};

const thMonth = {
  fontFamily: SIEMREAP_FONT,
  fontWeight: 700,
  fontSize: 10.2,
  lineHeight: 1.4,
  textAlign: 'center',
  verticalAlign: 'middle',
  padding: '3.5px 1px',
  color: '#000000',
  background: '#ffffff'
};

const tdBase = {
  fontFamily: SIEMREAP_FONT,
  fontWeight: 400,
  fontSize: 10.8,
  lineHeight: 1.46,
  verticalAlign: 'middle',
  padding: '3.5px 4px',
  color: '#000000',
  background: '#ffffff'
};

export default function AnnualActionPlanDocument({
  id,
  plan,
  activities = [],
  useKhmerNumerals = true,
  canEdit = false,
  onToggleMonth = null,
  onInlineSaveRow = null,
  onDeleteRow = null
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
      {/* Top-Centered Kingdom Letterhead (matching Doc 07 exact layout) */}
      <div style={{ textAlign: 'center', marginBottom: 6, lineHeight: 1.48 }}>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.5 }}>
          {plan.kingdom || 'ព្រះរាជាណាចក្រកម្ពុជា'}
        </div>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13 }}>
          {plan.motto || 'ជាតិ សាសនា ព្រះមហាក្សត្រ'}
        </div>
        <div style={{ marginTop: 2 }}>
          <KhmerRoyalDivider width={114} height={8} color="#000000" />
        </div>
      </div>

      {/* Main Centered Title */}
      <div
        style={{
          textAlign: 'center',
          fontFamily: MOUL_FONT,
          fontWeight: 400,
          fontSize: 13.5,
          lineHeight: 1.6,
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
          <col style={{ width: '3.6%' }} />
          <col style={{ width: '27.4%' }} />
          <col style={{ width: '16.5%' }} />
          <col style={{ width: '6.5%' }} />
          {MONTH_KH.map((m) => (
            <col key={m} style={{ width: '3.25%' }} />
          ))}
          <col style={{ width: '7%' }} />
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

            const renderTextCell = (field, text, align = 'left') => (
              <td
                onDoubleClick={() => startEdit(field)}
                title={canInline && !isEditing ? 'ចុចពីរដង ដើម្បីកែប្រែជួរនេះ' : undefined}
                style={{
                  ...tdBase,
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

            return (
              <tr key={row.id}>
                <td style={{ ...tdBase, textAlign: 'center' }}>{fmt(idx + 1)}</td>
                {renderTextCell('description', row.description, 'left')}
                {renderTextCell('owner', row.owner, 'center')}
                {renderTextCell('budget', fmt(row.budget), 'center')}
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
                      padding: '3px 1px',
                      fontWeight: 700,
                      fontSize: 11.2,
                      cursor: canEdit && onToggleMonth ? 'pointer' : 'default',
                      userSelect: 'none'
                    }}
                  >
                    {checked ? 'x' : ''}
                  </td>
                ))}
                {renderTextCell('note', row.note, 'center')}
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
        className="print-keep-together"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          marginTop: 18,
          padding: '0 24px',
          fontFamily: SIEMREAP_FONT,
          fontSize: 12.2,
          lineHeight: 1.68,
          color: '#000000'
        }}
      >
        {/* Left: Director Approval */}
        <div style={{ width: '40%', textAlign: 'center', position: 'relative' }}>
          <div>{formatOfficialDocNo(plan.leftRefLine, { prefix: 'លេខ ', suffix: ' ប.ព.ហ.ណ', fallbackDots: '...........................' })}</div>
          <div>{plan.leftApproveLine || 'បានឃើញនិងឯកភាព អនុម័ត'}</div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.8, marginTop: 2 }}>
            {plan.leftRole || 'ព្រះនាយកសាលា'}
          </div>
          {plan.showOfficialStamp ? (
            <div style={{ position: 'relative', height: 84, marginTop: 2 }}>
              <img
                src="/official-stamp.png"
                alt="ត្រាផ្លូវការ"
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: -6,
                  transform: 'translateX(-76%)',
                  width: 96,
                  height: 100,
                  objectFit: 'contain',
                  pointerEvents: 'none',
                  opacity: 0.92
                }}
              />
              <img
                src="/official-signature.png"
                alt="ហត្ថលេខា"
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: 18,
                  transform: 'translateX(-16%)',
                  width: 104,
                  height: 48,
                  objectFit: 'contain',
                  pointerEvents: 'none'
                }}
              />
            </div>
          ) : (
            <div style={{ height: 54 }} />
          )}
        </div>

        {/* Right: Planner Signature */}
        <div style={{ width: '44%', textAlign: 'center' }}>
          <div>{plan.rightLunar}</div>
          <div>{plan.rightSolar}</div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.6, marginTop: 2 }}>
            {plan.rightRoleLine1 || 'អ្នកធ្វើផែនការប្រចាំឆ្នាំ'}
          </div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.6 }}>
            {plan.rightRoleLine2 || 'រដ្ឋបាល និងហិរញ្ញវត្ថុ'}
          </div>
          <div style={{ height: 48 }} />
        </div>
      </div>
    </div>
  );
}
