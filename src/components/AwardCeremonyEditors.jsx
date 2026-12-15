import React from 'react';
import { cleanDocNoInput, cleanFillableInput } from '../utils/fillableFieldHelpers';
import { Plus, Trash2, RefreshCw } from 'lucide-react';
import CurrencyToggle from './CurrencyToggle';
import { extractQtyNumeric } from '../utils/awardCeremonyBuilder';
import { parseKhmerNumber, toKhmerDigits, CURRENCY_KHR } from '../utils/khmerNumerals';

const inputStyle = {
  width: '100%',
  padding: '7px 9px',
  borderRadius: 7,
  border: '1px solid #cbd5e1',
  fontSize: 13,
  fontFamily: "'Khmer OS Siemreap', 'Battambang', sans-serif",
  color: '#0f172a',
  background: '#ffffff',
  boxSizing: 'border-box'
};

const labelStyle = {
  display: 'block',
  fontSize: 12,
  fontWeight: 700,
  color: '#334155',
  marginBottom: 4
};

const cardBoxStyle = {
  background: '#f8fafc',
  border: '1px solid #e2e8f0',
  borderRadius: 10,
  padding: 10,
  display: 'flex',
  flexDirection: 'column',
  gap: 8
};

const addBtnStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 5,
  padding: '6px 10px',
  borderRadius: 7,
  border: '1px dashed #b45309',
  background: '#fffbeb',
  color: '#92400e',
  fontSize: 12,
  fontWeight: 700,
  cursor: 'pointer'
};

const syncBtnStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 5,
  padding: '6px 10px',
  borderRadius: 7,
  border: '1px solid #93c5fd',
  background: '#eff6ff',
  color: '#1d4ed8',
  fontSize: 12,
  fontWeight: 700,
  cursor: 'pointer'
};

const delBtnStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '4px 6px',
  borderRadius: 6,
  border: '1px solid #fecaca',
  background: '#fef2f2',
  color: '#dc2626',
  cursor: 'pointer',
  flexShrink: 0
};

function makeId(prefix = 'row') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

// ============================================================================
// 1. AWARD REPORT SECTION EDITOR (Tab 2: [របាយការណ៍])
// ============================================================================
export function AwardReportEditorContent({ sectionId, draft, setDraft, reportModel }) {
  if (!draft) return null;

  if (sectionId === 'report_header') {
    const h = draft.header || {};
    const setH = (field, val) => setDraft((prev) => ({ ...prev, header: { ...prev.header, [field]: val } }));
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
        <div>
          <label style={labelStyle}>បន្ទាត់ទី ១ ខាងឆ្វេង (មន្ទីរធម្មការ...)</label>
          <input type="text" value={h.ministry || ''} onChange={(e) => setH('ministry', e.target.value)} style={inputStyle} />
        </div>
        <div>
          <label style={labelStyle}>បន្ទាត់ទី ២ ខាងឆ្វេង (ឈ្មោះសាលា...)</label>
          <input type="text" value={h.school || ''} onChange={(e) => setH('school', e.target.value)} style={inputStyle} />
        </div>
        <div>
          <label style={labelStyle}>បន្ទាត់ទី ៣ ខាងឆ្វេង (ក្រុង/ទីតាំង)</label>
          <input type="text" value={h.location || ''} onChange={(e) => setH('location', e.target.value)} style={inputStyle} />
        </div>
        <div>
          <label style={labelStyle}>លេខលិខិត</label>
          <input type="text" placeholder="ឧ. ០១៦/២៦ (ទុកទទេ = ចេញចំណុច....)" value={cleanDocNoInput(h.docNo)} onChange={(e) => setH('docNo', e.target.value)} style={inputStyle} />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <div>
            <label style={labelStyle}>ចំណងជើងបន្ទាត់ទី ១</label>
            <input type="text" value={h.titleLine1 || ''} onChange={(e) => setH('titleLine1', e.target.value)} style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>ចំណងជើងបន្ទាត់ទី ២</label>
            <input type="text" value={h.titleLine2 || ''} onChange={(e) => setH('titleLine2', e.target.value)} style={inputStyle} />
          </div>
        </div>
        <div>
          <label style={labelStyle}>ចំណងជើងលម្អិត</label>
          <textarea
            rows={4}
            value={h.titleLine3 || ''}
            onChange={(e) => setH('titleLine3', e.target.value)}
            style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.6 }}
          />
        </div>
      </div>
    );
  }

  if (sectionId === 'report_staff') {
    const groups = draft.staffGroups || [];

    const updateGroupTitle = (gIdx, val) => {
      setDraft((prev) => ({
        ...prev,
        staffGroups: prev.staffGroups.map((g, idx) => (idx === gIdx ? { ...g, title: val } : g))
      }));
    };

    const updateStaffRow = (gIdx, rIdx, field, val) => {
      setDraft((prev) => ({
        ...prev,
        staffGroups: prev.staffGroups.map((g, gi) =>
          gi === gIdx
            ? {
                ...g,
                rows: g.rows.map((r, ri) => (ri === rIdx ? { ...r, [field]: val } : r))
              }
            : g
        )
      }));
    };

    const addStaffRow = (gIdx) => {
      setDraft((prev) => ({
        ...prev,
        staffGroups: prev.staffGroups.map((g, gi) =>
          gi === gIdx
            ? {
                ...g,
                rows: [
                  ...g.rows,
                  {
                    id: makeId('st'),
                    name: '',
                    role: g.rows[0]?.role || '',
                    items: g.rows[0]?.items || 'ចីវរ១លៀង',
                    amount: g.rows[0]?.amount ?? 300000,
                    currency: CURRENCY_KHR,
                    note: ''
                  }
                ]
              }
            : g
        )
      }));
    };

    const removeStaffRow = (gIdx, rIdx) => {
      setDraft((prev) => ({
        ...prev,
        staffGroups: prev.staffGroups.map((g, gi) =>
          gi === gIdx ? { ...g, rows: g.rows.filter((_, ri) => ri !== rIdx) } : g
        )
      }));
    };

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {/* Live Auto-Sum Banner */}
        {reportModel && (
          <div
            style={{
              background: '#fffbeb',
              border: '1px solid #fcd34d',
              borderRadius: 9,
              padding: '8px 10px',
              fontSize: 12,
              color: '#78350f',
              lineHeight: 1.55
            }}
          >
            <div style={{ fontWeight: 800 }}>
              បូកសរុបស្វ័យប្រវត្តិ៖ {reportModel.staffTotalLabel} • {reportModel.staffMoneyTotalText}
            </div>
            <div>{(reportModel.staffSummaryLines || []).join(' | ')}</div>
          </div>
        )}

        {groups.map((grp, gIdx) => (
          <div key={grp.id || gIdx} style={cardBoxStyle}>
            <div>
              <label style={labelStyle}>ចំណងជើងក្រុមទី {toKhmerDigits(gIdx + 1)}</label>
              <input
                type="text"
                value={grp.title || ''}
                onChange={(e) => updateGroupTitle(gIdx, e.target.value)}
                style={{ ...inputStyle, fontWeight: 700 }}
              />
            </div>

            {(grp.rows || []).map((row, rIdx) => (
              <div
                key={row.id || rIdx}
                style={{
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: 8,
                  padding: 8,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <span style={{ fontSize: 11.5, fontWeight: 800, color: '#64748b' }}>
                    #{toKhmerDigits(rIdx + 1)}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeStaffRow(gIdx, rIdx)}
                    style={delBtnStyle}
                    title="លុបជួរនេះ"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 1fr', gap: 6 }}>
                  <input
                    type="text"
                    placeholder="គោត្តនាម.នាម"
                    value={row.name || ''}
                    onChange={(e) => updateStaffRow(gIdx, rIdx, 'name', e.target.value)}
                    style={inputStyle}
                  />
                  <input
                    type="text"
                    placeholder="តួនាទី"
                    value={row.role || ''}
                    onChange={(e) => updateStaffRow(gIdx, rIdx, 'role', e.target.value)}
                    style={inputStyle}
                  />
                </div>

                <input
                  type="text"
                  placeholder="ទេយ្យវត្ថុ (ឧ. ចីវរ១លៀង ឬ អង្ករ១បេ, មី១កេស)"
                  value={row.items || ''}
                  onChange={(e) => updateStaffRow(gIdx, rIdx, 'items', e.target.value)}
                  style={inputStyle}
                />

                <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 0.9fr', gap: 6, alignItems: 'center' }}>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="ចំនួនបច្ច័យ"
                    value={row.amount ?? ''}
                    onChange={(e) => updateStaffRow(gIdx, rIdx, 'amount', e.target.value)}
                    style={{ ...inputStyle, textAlign: 'right' }}
                  />
                  <CurrencyToggle
                    value={row.currency || CURRENCY_KHR}
                    onChange={(cur) => updateStaffRow(gIdx, rIdx, 'currency', cur)}
                  />
                  <input
                    type="text"
                    placeholder="ផ្សេងៗ"
                    value={row.note || ''}
                    onChange={(e) => updateStaffRow(gIdx, rIdx, 'note', e.target.value)}
                    style={inputStyle}
                  />
                </div>
              </div>
            ))}

            <button type="button" onClick={() => addStaffRow(gIdx)} style={addBtnStyle}>
              <Plus size={14} />
              <span>បន្ថែមឈ្មោះក្នុងក្រុមនេះ</span>
            </button>
          </div>
        ))}
      </div>
    );
  }

  if (sectionId === 'report_winners') {
    const winners = draft.winnerRows || [];
    const updateWinner = (idx, field, val) => {
      setDraft((prev) => ({
        ...prev,
        winnerRows: prev.winnerRows.map((w, i) => (i === idx ? { ...w, [field]: val } : w))
      }));
    };
    const addWinner = () => {
      setDraft((prev) => ({
        ...prev,
        winnerRows: [
          ...prev.winnerRows,
          {
            id: makeId('win'),
            label: `សិស្សជ័យលាភីលេខ${toKhmerDigits(prev.winnerRows.length + 1)}`,
            count: 4,
            unit: 'អង្គ',
            items: 'បណ្ណសរសើរ១, ចីវរ១លៀង, សៀវភៅ៥ក្បាល, ប៊ិក៥ដើម',
            amountPerStudent: 20000,
            currency: CURRENCY_KHR,
            note: ''
          }
        ]
      }));
    };
    const removeWinner = (idx) => {
      setDraft((prev) => ({
        ...prev,
        winnerRows: prev.winnerRows.filter((_, i) => i !== idx)
      }));
    };

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
        {reportModel && (
          <div
            style={{
              background: '#fffbeb',
              border: '1px solid #fcd34d',
              borderRadius: 9,
              padding: '8px 10px',
              fontSize: 12,
              color: '#78350f',
              lineHeight: 1.55
            }}
          >
            <div style={{ fontWeight: 800 }}>
              បូកសរុបស្វ័យប្រវត្តិ៖ {reportModel.winnersTotalLabel} • {reportModel.winnersMoneyTotalText}
            </div>
            <div>{(reportModel.winnerSummaryLines || []).join(' | ')}</div>
          </div>
        )}

        <div>
          <label style={labelStyle}>ចំណងជើងតារាងសិស្សជ័យលាភី (ទុកទទេដើម្បីបូកចំនួនស្វ័យប្រវត្តិ)</label>
          <input
            type="text"
            placeholder="សមណៈសិស្សជាប់ជ័យលាភីពីលេខ១ដល់លេខ៥ មានចំនួន ..."
            value={draft.winnersSectionTitle || ''}
            onChange={(e) => setDraft((prev) => ({ ...prev, winnersSectionTitle: e.target.value }))}
            style={inputStyle}
          />
        </div>

        {winners.map((w, idx) => (
          <div key={w.id || idx} style={cardBoxStyle}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <span style={{ fontSize: 12, fontWeight: 800, color: '#92400e' }}>
                ចំណាត់ថ្នាក់ #{toKhmerDigits(idx + 1)}
              </span>
              <button type="button" onClick={() => removeWinner(idx)} style={delBtnStyle} title="លុបជួរនេះ">
                <Trash2 size={13} />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 0.7fr 0.6fr', gap: 6 }}>
              <input
                type="text"
                placeholder="ឈ្មោះចំណាត់ថ្នាក់"
                value={w.label || ''}
                onChange={(e) => updateWinner(idx, 'label', e.target.value)}
                style={inputStyle}
              />
              <input
                type="text"
                inputMode="numeric"
                placeholder="ចំនួន"
                value={w.count ?? ''}
                onChange={(e) => updateWinner(idx, 'count', e.target.value)}
                style={{ ...inputStyle, textAlign: 'center' }}
              />
              <input
                type="text"
                placeholder="ឯកតា"
                value={w.unit || 'អង្គ'}
                onChange={(e) => updateWinner(idx, 'unit', e.target.value)}
                style={{ ...inputStyle, textAlign: 'center' }}
              />
            </div>

            <div>
              <label style={{ ...labelStyle, fontSize: 11.5 }}>ទេយ្យវត្ថុក្នុង ១ អង្គ (ខណ្ឌដោយក្បៀស `,`)</label>
              <textarea
                rows={2}
                value={w.items || ''}
                onChange={(e) => updateWinner(idx, 'items', e.target.value)}
                style={{ ...inputStyle, resize: 'vertical' }}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 0.85fr', gap: 6, alignItems: 'center' }}>
              <input
                type="text"
                inputMode="decimal"
                placeholder="បច្ច័យក្នុង ១ អង្គ"
                value={w.amountPerStudent ?? ''}
                onChange={(e) => updateWinner(idx, 'amountPerStudent', e.target.value)}
                style={{ ...inputStyle, textAlign: 'right' }}
              />
              <CurrencyToggle
                value={w.currency || CURRENCY_KHR}
                onChange={(cur) => updateWinner(idx, 'currency', cur)}
              />
              <input
                type="text"
                placeholder="ផ្សេងៗ"
                value={w.note || ''}
                onChange={(e) => updateWinner(idx, 'note', e.target.value)}
                style={inputStyle}
              />
            </div>
          </div>
        ))}

        <button type="button" onClick={addWinner} style={addBtnStyle}>
          <Plus size={14} />
          <span>បន្ថែមចំណាត់ថ្នាក់ជ័យលាភី</span>
        </button>
      </div>
    );
  }

  if (sectionId === 'report_non_winners') {
    const nw = draft.nonWinners || {};
    const setNw = (field, val) => setDraft((prev) => ({ ...prev, nonWinners: { ...prev.nonWinners, [field]: val } }));
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
        {reportModel?.nonWinners && (
          <div
            style={{
              background: '#fffbeb',
              border: '1px solid #fcd34d',
              borderRadius: 9,
              padding: '8px 10px',
              fontSize: 12,
              color: '#78350f',
              lineHeight: 1.55
            }}
          >
            <div style={{ fontWeight: 800 }}>{reportModel.nonWinners.summaryLabel}</div>
            <div>បូកសរុបស្វ័យប្រវត្តិ៖ {reportModel.nonWinners.summaryItemsText}</div>
          </div>
        )}
        <div>
          <label style={labelStyle}>ចំណងជើងផ្នែក (ទុកទទេដើម្បីបូកចំនួនស្វ័យប្រវត្តិ)</label>
          <input
            type="text"
            placeholder="សមណសិស្សមិនជាប់ជ័យលាភីចំនួន ៦០ អង្គ"
            value={nw.sectionTitle || ''}
            onChange={(e) => setNw('sectionTitle', e.target.value)}
            style={inputStyle}
          />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <div>
            <label style={labelStyle}>ចំនួនសមណសិស្សសរុប</label>
            <input
              type="text"
              inputMode="numeric"
              value={nw.count ?? ''}
              onChange={(e) => setNw('count', e.target.value)}
              style={{ ...inputStyle, textAlign: 'center', fontWeight: 700 }}
            />
          </div>
          <div>
            <label style={labelStyle}>ឯកតាសរុប</label>
            <input
              type="text"
              value={nw.totalUnit || 'អង្គ/នាក់'}
              onChange={(e) => setNw('totalUnit', e.target.value)}
              style={inputStyle}
            />
          </div>
        </div>
        <div>
          <label style={labelStyle}>អត្ថបទជួរទី ១</label>
          <input
            type="text"
            value={nw.rowLabel || ''}
            onChange={(e) => setNw('rowLabel', e.target.value)}
            style={inputStyle}
          />
        </div>
        <div>
          <label style={labelStyle}>ទេយ្យវត្ថុក្នុង ១ អង្គ (គុណស្វ័យប្រវត្តិ × ចំនួនសិស្ស)</label>
          <input
            type="text"
            value={nw.itemsPerStudent || ''}
            onChange={(e) => setNw('itemsPerStudent', e.target.value)}
            style={inputStyle}
          />
        </div>
        <div>
          <label style={labelStyle}>ផ្សេងៗ</label>
          <input type="text" value={nw.note || ''} onChange={(e) => setNw('note', e.target.value)} style={inputStyle} />
        </div>
      </div>
    );
  }

  if (sectionId === 'report_signatures') {
    const s = draft.signatures || {};
    const setS = (field, val) => setDraft((prev) => ({ ...prev, signatures: { ...prev.signatures, [field]: val } }));
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
        <div style={cardBoxStyle}>
          <div style={{ fontSize: 12.5, fontWeight: 800, color: '#0f172a' }}>ផ្នែកខាងស្ដាំ (អ្នកធ្វើរបាយការណ៍)</div>
          <div>
            <label style={labelStyle}>កាលបរិច្ឆេទចន្ទគតិ</label>
            <input type="text" value={s.reporterLunarDate || ''} onChange={(e) => setS('reporterLunarDate', e.target.value)} style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>ទីកន្លែង & កាលបរិច្ឆេទសុរិយគតិ</label>
            <input type="text" value={s.reporterSolarDate || ''} onChange={(e) => setS('reporterSolarDate', e.target.value)} style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>តួនាទីហត្ថលេខាខាងស្ដាំ</label>
            <input type="text" value={s.reporterTitle || ''} onChange={(e) => setS('reporterTitle', e.target.value)} style={inputStyle} />
          </div>
        </div>

        <div style={cardBoxStyle}>
          <div style={{ fontSize: 12.5, fontWeight: 800, color: '#0f172a' }}>ផ្នែកខាងឆ្វេង (ព្រះនាយក)</div>
          <div>
            <label style={labelStyle}>ឃ្លាបានឃើញ</label>
            <input type="text" value={s.directorSeenLine || ''} onChange={(e) => setS('directorSeenLine', e.target.value)} style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>កាលបរិច្ឆេទចន្ទគតិ</label>
            <input type="text" placeholder="ទុកទទេ = ចេញបន្ទាត់ចំណុចស្វ័យប្រវត្តិ" value={cleanFillableInput(s.directorLunarDate)} onChange={(e) => setS('directorLunarDate', e.target.value)} style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>កាលបរិច្ឆេទសុរិយគតិ</label>
            <input type="text" placeholder="ទុកទទេ = ចេញបន្ទាត់ចំណុចស្វ័យប្រវត្តិ" value={cleanFillableInput(s.directorSolarDate)} onChange={(e) => setS('directorSolarDate', e.target.value)} style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>តួនាទីហត្ថលេខាខាងឆ្វេង</label>
            <input type="text" value={s.directorTitle || ''} onChange={(e) => setS('directorTitle', e.target.value)} style={inputStyle} />
          </div>
        </div>
      </div>
    );
  }

  return null;
}

// ============================================================================
// 2. AWARD FINANCE SECTION EDITOR (Tab 3: [ចំណូលចំណាយចែកបណ្ណសរសើរ])
// ============================================================================
export function AwardFinanceEditorContent({ sectionId, draft, setDraft, financeModel, awardReportModel }) {
  if (!draft) return null;

  const syncFromReport = () => {
    if (!awardReportModel) return;
    const staffKhr = Number(awardReportModel.staffMoneyTotals?.KHR) || 0;
    const winKhr = Number(awardReportModel.winnersMoneyTotals?.KHR) || 0;
    const staffCnt = awardReportModel.totalStaffCount || 0;
    const staffUnit = awardReportModel.staffUnitAmount || 0;
    const winCnt = awardReportModel.totalWinnersCount || 0;
    const robesCnt = awardReportModel.winnerRobesCount || 0;
    const fmt = (n) => (awardReportModel.useKhmerNumerals ? toKhmerDigits(n) : String(n));

    setDraft((prev) => {
      const nextIncome = (prev.income || []).map((row) => {
        if (/បច្ច័យទទួលបានពីវត្ត/.test(row.donor || '') && staffKhr > 0) {
          return { ...row, amount: staffKhr, currency: CURRENCY_KHR };
        }
        if (/វត្តឧបត្ថម្ភ\s*ចីវរ/.test(row.donor || '') && robesCnt > 0) {
          return { ...row, inKindText: `${fmt(robesCnt)}លៀង`, inKindSummaryLabel: `ចីវរ${fmt(robesCnt)}លៀង` };
        }
        if (/សិស្សជ័យលាភី/.test(row.donor || '') && winKhr > 0) {
          return {
            ...row,
            donor: `វត្តឧបត្ថម្ភសិស្សជ័យលាភី ${fmt(winCnt)}អង្គ (លេខ១ដល់លេខ៥)`,
            amount: winKhr,
            currency: CURRENCY_KHR
          };
        }
        return row;
      });

      const nextExpense = (prev.expense || []).map((row) => {
        if (/គណៈគ្រប់គ្រង|គ្រូបង្រៀន/.test(row.desc || '') && staffKhr > 0) {
          return {
            ...row,
            qty: `${fmt(staffCnt)}អង្គ/នាក់`,
            unitPrice: staffUnit > 0 ? staffUnit : 0,
            total: staffKhr,
            currency: CURRENCY_KHR
          };
        }
        if (/ប្រគេនសិស្សជ័យលាភី/.test(row.desc || '') && winKhr > 0) {
          return { ...row, qty: `${fmt(winCnt)}អង្គ`, total: winKhr, currency: CURRENCY_KHR };
        }
        if (/ចីវរចែក/.test(row.desc || '') && robesCnt > 0) {
          return { ...row, qty: `${fmt(robesCnt)}លៀង`, inKindText: `${fmt(robesCnt)}លៀង`, total: 0 };
        }
        return row;
      });

      return { ...prev, income: nextIncome, expense: nextExpense };
    });
  };

  if (sectionId === 'finance_header') {
    const h = draft.header || {};
    const setH = (field, val) => setDraft((prev) => ({ ...prev, header: { ...prev.header, [field]: val } }));
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
        <div>
          <label style={labelStyle}>មន្ទីរធម្មការ និងសាសនា (ខាងឆ្វេង)</label>
          <input type="text" value={h.ministry || ''} onChange={(e) => setH('ministry', e.target.value)} style={inputStyle} />
        </div>
        <div>
          <label style={labelStyle}>ឈ្មោះសាលា (ខាងឆ្វេង)</label>
          <input type="text" value={h.school || ''} onChange={(e) => setH('school', e.target.value)} style={inputStyle} />
        </div>
        <div>
          <label style={labelStyle}>ទីតាំង / ក្រុង (ខាងឆ្វេង)</label>
          <input type="text" value={h.location || ''} onChange={(e) => setH('location', e.target.value)} style={inputStyle} />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <div>
            <label style={labelStyle}>ចំណងជើងបន្ទាត់ទី ១</label>
            <input type="text" value={h.titleLine1 || ''} onChange={(e) => setH('titleLine1', e.target.value)} style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>ចំណងជើងបន្ទាត់ទី ២</label>
            <input type="text" value={h.titleLine2 || ''} onChange={(e) => setH('titleLine2', e.target.value)} style={inputStyle} />
          </div>
        </div>
        <div>
          <label style={labelStyle}>ចំណងជើងបន្ទាត់ទី ៣</label>
          <textarea
            rows={3}
            value={h.titleLine3 || ''}
            onChange={(e) => setH('titleLine3', e.target.value)}
            style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.55 }}
          />
        </div>
      </div>
    );
  }

  if (sectionId === 'finance_income') {
    const income = draft.income || [];
    const updateRow = (idx, patch) => {
      setDraft((prev) => ({
        ...prev,
        income: prev.income.map((r, i) => (i === idx ? { ...r, ...patch } : r))
      }));
    };
    const addRow = () => {
      setDraft((prev) => ({
        ...prev,
        income: [
          ...prev.income,
          {
            id: makeId('af-inc'),
            donor: '',
            amount: 0,
            currency: CURRENCY_KHR,
            inKindText: '',
            inKindSummaryLabel: '',
            note: '',
            includeInSchoolIncome: true
          }
        ]
      }));
    };
    const removeRow = (idx) => {
      setDraft((prev) => ({
        ...prev,
        income: prev.income.filter((_, i) => i !== idx)
      }));
    };

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
        {financeModel && (
          <div
            style={{
              background: '#f0fdf4',
              border: '1px solid #86efac',
              borderRadius: 9,
              padding: '8px 10px',
              fontSize: 12,
              color: '#166534',
              display: 'flex',
              flexDirection: 'column',
              gap: 4
            }}
          >
            <div style={{ fontWeight: 800 }}>
              សរុបចំណូលក្រដាសនេះ៖ {financeModel.incomeTotalText}
              {financeModel.incomeInKindSummary ? ` • ${financeModel.incomeInKindSummary}` : ''}
            </div>
            <div style={{ fontSize: 11.5, color: '#15803d', fontWeight: 700 }}>
              រត់ Auto ចូលចំណូលប្រចាំខែសាលា៖ {financeModel.schoolIncomeTotalText}
            </div>
            {awardReportModel && (
              <button type="button" onClick={syncFromReport} style={syncBtnStyle}>
                <RefreshCw size={12} />
                <span>ទាញតួលេខបច្ច័យ & ចីវរ ពី «របាយការណ៍»</span>
              </button>
            )}
          </div>
        )}

        {income.map((row, idx) => {
          const isInKind = Boolean(String(row.inKindText || '').trim()) && parseKhmerNumber(row.amount) === 0;
          return (
            <div key={row.id || idx} style={cardBoxStyle}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <span style={{ fontSize: 12, fontWeight: 800, color: '#15803d' }}>
                  ចំណូល #{toKhmerDigits(idx + 1)}
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <button
                    type="button"
                    onClick={() =>
                      updateRow(
                        idx,
                        isInKind
                          ? { inKindText: '', inKindSummaryLabel: '', amount: 0 }
                          : { amount: 0, inKindText: '១លៀង', inKindSummaryLabel: '' }
                      )
                    }
                    style={{
                      padding: '3px 7px',
                      borderRadius: 6,
                      border: '1px solid #cbd5e1',
                      background: isInKind ? '#fef3c7' : '#ffffff',
                      color: isInKind ? '#92400e' : '#334155',
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    {isInKind ? 'វត្ថុឧបត្ថម្ភ' : 'ថវិកា (៛/$)'}
                  </button>
                  <button type="button" onClick={() => removeRow(idx)} style={delBtnStyle} title="លុបជួរនេះ">
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              <input
                type="text"
                placeholder="នាមសប្បុរសជនចូលរួម"
                value={row.donor || ''}
                onChange={(e) => updateRow(idx, { donor: e.target.value })}
                style={inputStyle}
              />

              {isInKind ? (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <input
                    type="text"
                    placeholder="បរិមាណវត្ថុ (ឧ. ២០លៀង)"
                    value={row.inKindText || ''}
                    onChange={(e) => updateRow(idx, { inKindText: e.target.value })}
                    style={inputStyle}
                  />
                  <input
                    type="text"
                    placeholder="ឈ្មោះសរុប (ឧ. ចីវរ២០លៀង)"
                    value={row.inKindSummaryLabel || ''}
                    onChange={(e) => updateRow(idx, { inKindSummaryLabel: e.target.value })}
                    style={inputStyle}
                  />
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 0.9fr', gap: 6, alignItems: 'center' }}>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="ចំនួនថវិកា"
                    value={row.amount ?? ''}
                    onChange={(e) => updateRow(idx, { amount: e.target.value })}
                    style={{ ...inputStyle, textAlign: 'right' }}
                  />
                  <CurrencyToggle
                    value={row.currency || CURRENCY_KHR}
                    onChange={(cur) => updateRow(idx, { currency: cur })}
                  />
                  <input
                    type="text"
                    placeholder="ផ្សេងៗ (ឧ. តាមកុង)"
                    value={row.note || ''}
                    onChange={(e) => updateRow(idx, { note: e.target.value })}
                    style={inputStyle}
                  />
                </div>
              )}

              {!isInKind && (
                <button
                  type="button"
                  onClick={() => updateRow(idx, { includeInSchoolIncome: row.includeInSchoolIncome === false })}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 5,
                    padding: '5px 8px',
                    borderRadius: 7,
                    border: row.includeInSchoolIncome !== false ? '1px solid #86efac' : '1px solid #cbd5e1',
                    background: row.includeInSchoolIncome !== false ? '#f0fdf4' : '#f1f5f9',
                    color: row.includeInSchoolIncome !== false ? '#15803d' : '#475569',
                    fontSize: 11.5,
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  <span>
                    {row.includeInSchoolIncome !== false
                      ? '✓ បូក Auto ចូលចំណូលប្រចាំខែសាលា'
                      : '✕ មិនចូលចំណូលសាលា (ថវិកាវត្ត)'}
                  </span>
                </button>
              )}
            </div>
          );
        })}

        <button type="button" onClick={addRow} style={addBtnStyle}>
          <Plus size={14} />
          <span>បន្ថែមជួរចំណូលថ្មី</span>
        </button>
      </div>
    );
  }

  if (sectionId === 'finance_expense') {
    const expense = draft.expense || [];
    const updateRow = (idx, patch, autoMultiply = false) => {
      setDraft((prev) => ({
        ...prev,
        expense: prev.expense.map((r, i) => {
          if (i !== idx) return r;
          const next = { ...r, ...patch };
          if (autoMultiply && !String(next.inKindText || '').trim()) {
            const qNum = extractQtyNumeric(next.qty);
            const uPrice = parseKhmerNumber(next.unitPrice);
            if (qNum > 0 && uPrice > 0) {
              next.total = Math.round(qNum * uPrice * 100) / 100;
            }
          }
          return next;
        })
      }));
    };
    const addRow = () => {
      setDraft((prev) => ({
        ...prev,
        expense: [
          ...prev.expense,
          {
            id: makeId('af-exp'),
            desc: '',
            qty: '',
            unitPrice: 0,
            total: 0,
            currency: CURRENCY_KHR,
            inKindText: '',
            note: '',
            includeInSchoolExpense: false
          }
        ]
      }));
    };
    const removeRow = (idx) => {
      setDraft((prev) => ({
        ...prev,
        expense: prev.expense.filter((_, i) => i !== idx)
      }));
    };

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
        {financeModel && (
          <div
            style={{
              background: financeModel.isDeficit ? '#fef2f2' : '#fffbeb',
              border: `1px solid ${financeModel.isDeficit ? '#fca5a5' : '#fcd34d'}`,
              borderRadius: 9,
              padding: '8px 10px',
              fontSize: 12,
              color: financeModel.isDeficit ? '#991b1b' : '#78350f',
              display: 'flex',
              flexDirection: 'column',
              gap: 4
            }}
          >
            <div style={{ fontWeight: 800 }}>
              សរុបចំណាយក្រដាសនេះ៖ {financeModel.expenseTotalText}
              {financeModel.expenseInKindSummary ? ` • ${financeModel.expenseInKindSummary}` : ''}
            </div>
            <div>
              ចំណូល៖ {financeModel.incomeTotalText} | សមតុល្យ៖ {financeModel.balanceText}
              {financeModel.isDeficit ? ' (លើសខ្ទង់)' : ''}
            </div>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: '#166534' }}>
              បានជ្រើសចូលចំណាយសាលា ({toKhmerDigits(financeModel.schoolExpenseRows?.length || 0)} មុខ)៖{' '}
              {financeModel.schoolExpenseTotalText}
            </div>
            {awardReportModel && (
              <button type="button" onClick={syncFromReport} style={syncBtnStyle}>
                <RefreshCw size={12} />
                <span>ទាញតួលេខឧបត្ថម្ភគ្រូ-សិស្ស ពី «របាយការណ៍»</span>
              </button>
            )}
          </div>
        )}

        {expense.map((row, idx) => {
          const isInKind = Boolean(String(row.inKindText || '').trim()) && parseKhmerNumber(row.total) === 0;
          return (
            <div key={row.id || idx} style={cardBoxStyle}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <span style={{ fontSize: 12, fontWeight: 800, color: '#b45309' }}>
                  ចំណាយ #{toKhmerDigits(idx + 1)}
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <button
                    type="button"
                    onClick={() =>
                      updateRow(
                        idx,
                        isInKind
                          ? { inKindText: '', total: 0 }
                          : { unitPrice: 0, total: 0, inKindText: row.qty || '២០លៀង' }
                      )
                    }
                    style={{
                      padding: '3px 7px',
                      borderRadius: 6,
                      border: '1px solid #cbd5e1',
                      background: isInKind ? '#fef3c7' : '#ffffff',
                      color: isInKind ? '#92400e' : '#334155',
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    {isInKind ? 'វត្ថុចែក' : 'ថវិកា (៛/$)'}
                  </button>
                  <button type="button" onClick={() => removeRow(idx)} style={delBtnStyle} title="លុបជួរនេះ">
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1.55fr 0.85fr', gap: 6 }}>
                <input
                  type="text"
                  placeholder="បរិយាយឈ្មោះទំនិញ"
                  value={row.desc || ''}
                  onChange={(e) => updateRow(idx, { desc: e.target.value })}
                  style={inputStyle}
                />
                <input
                  type="text"
                  placeholder="ចំនួន (ឧ. ២០ស៊ុម)"
                  value={row.qty || ''}
                  onChange={(e) => updateRow(idx, { qty: e.target.value }, true)}
                  style={{ ...inputStyle, textAlign: 'center' }}
                />
              </div>

              {isInKind ? (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <input
                    type="text"
                    placeholder="ចំនួនវត្ថុសរុប (ឧ. ២០លៀង)"
                    value={row.inKindText || ''}
                    onChange={(e) => updateRow(idx, { inKindText: e.target.value })}
                    style={inputStyle}
                  />
                  <input
                    type="text"
                    placeholder="ផ្សេងៗ"
                    value={row.note || ''}
                    onChange={(e) => updateRow(idx, { note: e.target.value })}
                    style={inputStyle}
                  />
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 6, alignItems: 'center' }}>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="តម្លៃរាយ"
                    value={row.unitPrice || ''}
                    onChange={(e) => updateRow(idx, { unitPrice: e.target.value }, true)}
                    style={{ ...inputStyle, textAlign: 'right' }}
                  />
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="តម្លៃសរុប"
                    value={row.total ?? ''}
                    onChange={(e) => updateRow(idx, { total: e.target.value }, false)}
                    style={{ ...inputStyle, textAlign: 'right', fontWeight: 700 }}
                  />
                  <CurrencyToggle
                    value={row.currency || CURRENCY_KHR}
                    onChange={(cur) => updateRow(idx, { currency: cur })}
                  />
                </div>
              )}

              {!isInKind && (
                <>
                  <input
                    type="text"
                    placeholder="ផ្សេងៗ (ស្រេចចិត្ត)"
                    value={row.note || ''}
                    onChange={(e) => updateRow(idx, { note: e.target.value })}
                    style={inputStyle}
                  />
                  <button
                    type="button"
                    onClick={() => updateRow(idx, { includeInSchoolExpense: !row.includeInSchoolExpense })}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                      padding: '6px 9px',
                      borderRadius: 7,
                      border: row.includeInSchoolExpense ? '1px solid #16a34a' : '1px solid #f59e0b',
                      background: row.includeInSchoolExpense ? '#dcfce7' : '#fffbeb',
                      color: row.includeInSchoolExpense ? '#166534' : '#92400e',
                      fontSize: 11.5,
                      fontWeight: 800,
                      cursor: 'pointer'
                    }}
                  >
                    <span>
                      {row.includeInSchoolExpense
                        ? '✓ បានបញ្ចូលទៅចំណាយសាលាប្រចាំខែ (ចុចដកចេញ)'
                        : '+ ចុចបញ្ចូលទៅចំណាយសាលាប្រចាំខែ (មិនទាន់ដកលុយសាលា)'}
                    </span>
                  </button>
                </>
              )}
            </div>
          );
        })}

        <button type="button" onClick={addRow} style={addBtnStyle}>
          <Plus size={14} />
          <span>បន្ថែមជួរចំណាយថ្មី</span>
        </button>
      </div>
    );
  }

  if (sectionId === 'finance_signatures') {
    const s = draft.signatures || {};
    const setS = (field, val) => setDraft((prev) => ({ ...prev, signatures: { ...prev.signatures, [field]: val } }));
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
        <div style={cardBoxStyle}>
          <div style={{ fontSize: 12.5, fontWeight: 800, color: '#0f172a' }}>ផ្នែកខាងស្ដាំ (អ្នកធ្វើរបាយការណ៍)</div>
          <div>
            <label style={labelStyle}>កាលបរិច្ឆេទចន្ទគតិ</label>
            <input type="text" value={s.reporterLunarDate || ''} onChange={(e) => setS('reporterLunarDate', e.target.value)} style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>ទីកន្លែង & កាលបរិច្ឆេទសុរិយគតិ</label>
            <input type="text" value={s.reporterSolarDate || ''} onChange={(e) => setS('reporterSolarDate', e.target.value)} style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>តួនាទីហត្ថលេខាខាងស្ដាំ</label>
            <input type="text" value={s.reporterTitle || ''} onChange={(e) => setS('reporterTitle', e.target.value)} style={inputStyle} />
          </div>
        </div>

        <div style={cardBoxStyle}>
          <div style={{ fontSize: 12.5, fontWeight: 800, color: '#0f172a' }}>ផ្នែកខាងឆ្វេង (ព្រះនាយក)</div>
          <div>
            <label style={labelStyle}>ឃ្លាបានឃើញ</label>
            <input type="text" value={s.directorSeenLine || ''} onChange={(e) => setS('directorSeenLine', e.target.value)} style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>កាលបរិច្ឆេទចន្ទគតិ</label>
            <input type="text" placeholder="ទុកទទេ = ចេញបន្ទាត់ចំណុចស្វ័យប្រវត្តិ" value={cleanFillableInput(s.directorLunarDate)} onChange={(e) => setS('directorLunarDate', e.target.value)} style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>កាលបរិច្ឆេទសុរិយគតិ</label>
            <input type="text" placeholder="ទុកទទេ = ចេញបន្ទាត់ចំណុចស្វ័យប្រវត្តិ" value={cleanFillableInput(s.directorSolarDate)} onChange={(e) => setS('directorSolarDate', e.target.value)} style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>តួនាទីហត្ថលេខាខាងឆ្វេង</label>
            <input type="text" value={s.directorTitle || ''} onChange={(e) => setS('directorTitle', e.target.value)} style={inputStyle} />
          </div>
        </div>
      </div>
    );
  }

  return null;
}
