import React from 'react';
import { Edit3, Trash2, Search, Plus, Users, Coins, CheckCircle2 } from 'lucide-react';
import { EXAM_GENDERS } from '../utils/examApplicationBuilder';

const GENDER_BADGE_STYLES = {
  'បព្វជិត': { bg: '#fef3c7', border: '#fcd34d', color: '#92400e' },
  'ប្រុស': { bg: '#dbeafe', border: '#93c5fd', color: '#1e40af' },
  'ស្រី': { bg: '#fce7f3', border: '#f9a8d4', color: '#9d174d' }
};

export default function ExamApplicationMobileCards({
  examModel,
  activeSubTab = 'tri',
  searchQuery = '',
  onChangeSearch,
  genderFilter = 'all',
  onChangeGenderFilter,
  canEdit = false,
  onAddCandidate,
  onEditCandidate,
  onDeleteCandidate,
  onEditFeeTable
}) {
  if (!examModel) return null;

  const isClassTab = activeSubTab === 'tri' || activeSubTab === 'tho' || activeSubTab === 'ek';
  const activeClass = isClassTab ? examModel.classes[activeSubTab] : null;
  const { summary, feeIncome } = examModel;

  const q = String(searchQuery || '').trim().toLowerCase();
  const filteredRows = isClassTab
    ? (activeClass?.rows || []).filter((r) => {
        if (genderFilter !== 'all' && r.gender !== genderFilter) return false;
        if (!q) return true;
        return (
          String(r.name || '').toLowerCase().includes(q) ||
          String(r.monkTitle || '').toLowerCase().includes(q) ||
          String(r.pagoda || '').toLowerCase().includes(q) ||
          String(r.commune || '').toLowerCase().includes(q) ||
          String(r.note || '').toLowerCase().includes(q)
        );
      })
    : [];

  return (
    <div className="no-print" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* ============================================================ */}
      {/* CLASS ROSTER MOBILE CARDS (ថ្នាក់ត្រី / ថ្នាក់ទោ / ថ្នាក់ឯក)      */}
      {/* ============================================================ */}
      {isClassTab && activeClass && (
        <>
          {/* Compact 4-pill KPI strip */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
            <div style={{ background: '#eef2ff', border: '1px solid #c7d2fe', borderRadius: 10, padding: '7px 6px', textAlign: 'center' }}>
              <div style={{ fontSize: 10.5, fontWeight: 700, color: '#4338ca' }}>សរុប</div>
              <div style={{ fontSize: 15, fontWeight: 800, color: '#312e81' }}>{activeClass.counts.totalText}</div>
            </div>
            <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 10, padding: '7px 6px', textAlign: 'center' }}>
              <div style={{ fontSize: 10.5, fontWeight: 700, color: '#92400e' }}>បព្វជិត</div>
              <div style={{ fontSize: 15, fontWeight: 800, color: '#78350f' }}>{activeClass.counts.monkText}</div>
            </div>
            <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 10, padding: '7px 6px', textAlign: 'center' }}>
              <div style={{ fontSize: 10.5, fontWeight: 700, color: '#1d4ed8' }}>ប្រុស</div>
              <div style={{ fontSize: 15, fontWeight: 800, color: '#1e3a8a' }}>{activeClass.counts.maleText}</div>
            </div>
            <div style={{ background: '#fdf2f8', border: '1px solid #fbcfe8', borderRadius: 10, padding: '7px 6px', textAlign: 'center' }}>
              <div style={{ fontSize: 10.5, fontWeight: 700, color: '#be185d' }}>ស្រី</div>
              <div style={{ fontSize: 15, fontWeight: 800, color: '#831843' }}>{activeClass.counts.femaleText}</div>
            </div>
          </div>

          {/* Search & Gender Filter */}
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: 12,
              padding: '9px 10px',
              display: 'flex',
              flexDirection: 'column',
              gap: 8
            }}
          >
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search size={15} color="#64748b" style={{ position: 'absolute', left: 10, pointerEvents: 'none' }} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onChangeSearch && onChangeSearch(e.target.value)}
                placeholder={`ស្វែងរកឈ្មោះ នាមបញ្ញត្តិ ឬវត្ត ក្នុង${activeClass.label}...`}
                style={{
                  width: '100%',
                  height: 36,
                  padding: '0 10px 0 32px',
                  borderRadius: 9,
                  border: '1px solid #cbd5e1',
                  fontSize: 13,
                  fontFamily: 'inherit',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              {[{ id: 'all', label: 'ទាំងអស់' }, ...EXAM_GENDERS.map((g) => ({ id: g, label: g }))].map((opt) => {
                const active = genderFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeGenderFilter && onChangeGenderFilter(opt.id)}
                    style={{
                      padding: '4px 10px',
                      borderRadius: 999,
                      border: `1px solid ${active ? '#4f46e5' : '#cbd5e1'}`,
                      background: active ? '#4f46e5' : '#f8fafc',
                      color: active ? '#ffffff' : '#334155',
                      fontSize: 11.8,
                      fontWeight: 700,
                      fontFamily: 'inherit',
                      cursor: 'pointer'
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}

              {canEdit && onAddCandidate && (
                <button
                  type="button"
                  onClick={() => onAddCandidate(activeClass.key)}
                  style={{
                    marginLeft: 'auto',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '5px 10px',
                    borderRadius: 999,
                    border: 'none',
                    background: '#4f46e5',
                    color: '#ffffff',
                    fontSize: 11.8,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  <Plus size={13} />
                  <span>បន្ថែម</span>
                </button>
              )}
            </div>
          </div>

          {/* Candidate Cards List */}
          {filteredRows.length === 0 ? (
            <div
              style={{
                background: '#ffffff',
                border: '1px dashed #cbd5e1',
                borderRadius: 12,
                padding: '24px 14px',
                textAlign: 'center',
                color: '#64748b',
                fontSize: 13
              }}
            >
              រកមិនឃើញបេក្ខជនដែលត្រូវនឹងលក្ខខណ្ឌស្វែងរកទេ
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {filteredRows.map((row) => {
                const badge = GENDER_BADGE_STYLES[row.gender] || GENDER_BADGE_STYLES['ប្រុស'];
                const dobStr = [row.birthDayText, row.birthMonth, row.birthYearText].filter(Boolean).join(' ');
                const locStr = [row.pagoda ? `វត្ត${row.pagoda}` : '', row.commune, row.district]
                  .filter(Boolean)
                  .join(' • ');
                return (
                  <div
                    key={row.id}
                    style={{
                      background: '#ffffff',
                      border: '1px solid #e2e8f0',
                      borderRadius: 12,
                      padding: '10px 11px',
                      boxShadow: '0 1px 4px rgba(15, 23, 42, 0.04)'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              minWidth: 22,
                              height: 22,
                              padding: '0 5px',
                              borderRadius: 6,
                              background: '#eef2ff',
                              color: '#3730a3',
                              fontSize: 11.5,
                              fontWeight: 800
                            }}
                          >
                            {row.noText}
                          </span>
                          <span style={{ fontSize: 14, fontWeight: 800, color: '#0f172a' }}>{row.name}</span>
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 700,
                              padding: '1px 7px',
                              borderRadius: 999,
                              background: badge.bg,
                              border: `1px solid ${badge.border}`,
                              color: badge.color
                            }}
                          >
                            {row.gender}
                          </span>
                        </div>

                        <div style={{ fontSize: 12, color: '#475569', marginTop: 4, lineHeight: 1.55 }}>
                          {dobStr && <span>កើត៖ {dobStr}</span>}
                          {row.vassaText && <span> • វស្សា៖ {row.vassaText}</span>}
                          {row.monkTitle && <span> • នាមបញ្ញត្តិ៖ <strong>{row.monkTitle}</strong></span>}
                        </div>
                        {locStr && (
                          <div style={{ fontSize: 11.8, color: '#64748b', marginTop: 2 }}>
                            {locStr}
                            {row.note ? ` • ${row.note}` : ''}
                          </div>
                        )}
                      </div>

                      {canEdit && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                          <button
                            type="button"
                            onClick={() => onEditCandidate && onEditCandidate(activeClass.key, row)}
                            aria-label="កែប្រែបេក្ខជន"
                            style={{
                              width: 30,
                              height: 30,
                              borderRadius: 8,
                              border: '1px solid #cbd5e1',
                              background: '#f8fafc',
                              color: '#334155',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer'
                            }}
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteCandidate && onDeleteCandidate(activeClass.key, row)}
                            aria-label="លុបបេក្ខជន"
                            style={{
                              width: 30,
                              height: 30,
                              borderRadius: 8,
                              border: '1px solid #fecaca',
                              background: '#fef2f2',
                              color: '#dc2626',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer'
                            }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* ============================================================ */}
      {/* SUMMARY MOBILE CARDS (តារាងសង្ខេបបេក្ខជន)                     */}
      {/* ============================================================ */}
      {activeSubTab === 'summary' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div
            style={{
              background: 'linear-gradient(135deg, #4f46e5 0%, #3730a3 100%)',
              color: '#ffffff',
              borderRadius: 14,
              padding: '14px 15px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}
          >
            <div>
              <div style={{ fontSize: 12, opacity: 0.9, fontWeight: 700 }}>បេក្ខជនប្រឡងធម្មវិន័យសរុប</div>
              <div style={{ fontSize: 22, fontWeight: 800, marginTop: 2 }}>
                {summary.totals.grandTotalText} អង្គ/នាក់
              </div>
              <div style={{ fontSize: 11.8, opacity: 0.92, marginTop: 3 }}>
                បព្វជិត {summary.totals.monkText} • ប្រុស {summary.totals.maleText} • ស្រី {summary.totals.femaleText}
              </div>
            </div>
            <Users size={34} style={{ opacity: 0.85 }} />
          </div>

          {summary.rows.map((row) => (
            <div
              key={row.id}
              style={{
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: 12,
                padding: '11px 12px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: 14.5, fontWeight: 800, color: '#0f172a' }}>
                  {row.noText}. {row.label}
                </span>
                <span
                  style={{
                    fontSize: 13.5,
                    fontWeight: 800,
                    color: '#3730a3',
                    background: '#eef2ff',
                    padding: '3px 10px',
                    borderRadius: 999
                  }}
                >
                  សរុប {row.totalText}
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, textAlign: 'center' }}>
                <div style={{ background: '#fffbeb', borderRadius: 8, padding: '5px 4px' }}>
                  <div style={{ fontSize: 11, color: '#92400e', fontWeight: 700 }}>បព្វជិត</div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: '#78350f' }}>{row.monkText}</div>
                </div>
                <div style={{ background: '#eff6ff', borderRadius: 8, padding: '5px 4px' }}>
                  <div style={{ fontSize: 11, color: '#1d4ed8', fontWeight: 700 }}>ប្រុស</div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: '#1e3a8a' }}>{row.maleText}</div>
                </div>
                <div style={{ background: '#fdf2f8', borderRadius: 8, padding: '5px 4px' }}>
                  <div style={{ fontSize: 11, color: '#be185d', fontWeight: 700 }}>ស្រី</div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: '#831843' }}>{row.femaleText}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ============================================================ */}
      {/* FEE INCOME MOBILE CARDS (ចំណូលពីការលក់ពាក្យប្រឡង)             */}
      {/* ============================================================ */}
      {activeSubTab === 'fee' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div
            style={{
              background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
              color: '#ffffff',
              borderRadius: 14,
              padding: '14px 15px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}
          >
            <div>
              <div style={{ fontSize: 12, opacity: 0.9, fontWeight: 700 }}>ចំណូលសរុបលក់ពាក្យប្រឡង</div>
              <div style={{ fontSize: 22, fontWeight: 800, marginTop: 2 }}>
                {feeIncome.grandTotal.totalAmountText}
              </div>
              <div style={{ fontSize: 11.8, opacity: 0.92, marginTop: 3 }}>
                សរុប {feeIncome.grandTotal.countText} ច្បាប់ (ធម្មវិន័យ ៣ ថ្នាក់៖ {feeIncome.dhammaSubtotal.countText})
              </div>
            </div>
            <Coins size={34} style={{ opacity: 0.85 }} />
          </div>

          <div
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: 12,
              padding: '10px 11px',
              display: 'flex',
              flexDirection: 'column',
              gap: 8
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 13.5, fontWeight: 800, color: '#0f172a' }}>លម្អិតចំណូលតាមថ្នាក់</span>
              {canEdit && onEditFeeTable && (
                <button
                  type="button"
                  onClick={onEditFeeTable}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '4px 10px',
                    borderRadius: 8,
                    border: '1px solid #c7d2fe',
                    background: '#eef2ff',
                    color: '#3730a3',
                    fontSize: 12,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  <Edit3 size={13} />
                  <span>កែតារាងចំណូល</span>
                </button>
              )}
            </div>

            {feeIncome.rows.map((row) => (
              <div
                key={row.id}
                style={{
                  border: '1px solid #e2e8f0',
                  borderRadius: 10,
                  padding: '8px 10px',
                  background: '#f8fafc',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8
                }}
              >
                <div>
                  <div style={{ fontSize: 13.5, fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 5 }}>
                    <span>{row.noText}. {row.label}</span>
                    {row.syncWithClassCount && (
                      <span
                        title="ភ្ជាប់ចំនួនស្វ័យប្រវត្តិពីបញ្ជីបេក្ខជន"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 2,
                          fontSize: 10,
                          fontWeight: 700,
                          color: '#059669',
                          background: '#ecfdf5',
                          border: '1px solid #a7f3d0',
                          borderRadius: 999,
                          padding: '1px 6px'
                        }}
                      >
                        <CheckCircle2 size={10} /> Auto
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                    {row.countText} × {row.unitPriceText}
                    {row.note ? ` • ${row.note}` : ''}
                  </div>
                </div>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#047857', whiteSpace: 'nowrap' }}>
                  {row.totalAmountText}
                </div>
              </div>
            ))}

            <div
              style={{
                borderTop: '1.5px solid #cbd5e1',
                paddingTop: 8,
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
                fontSize: 12.8
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#334155', fontWeight: 700 }}>
                <span>{feeIncome.dhammaSubtotal.label} ({feeIncome.dhammaSubtotal.countText})</span>
                <span>{feeIncome.dhammaSubtotal.totalAmountText}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#065f46', fontWeight: 800, fontSize: 13.8 }}>
                <span>{feeIncome.grandTotal.label} ({feeIncome.grandTotal.countText})</span>
                <span>{feeIncome.grandTotal.totalAmountText}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
