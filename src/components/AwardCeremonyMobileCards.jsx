import React from 'react';
import ReportEditableZone from './ReportEditableZone';
import KhmerRoyalDivider from './KhmerRoyalDivider';
import {
  AWARD_REPORT_SECTION_LABELS,
  AWARD_FINANCE_SECTION_LABELS
} from '../utils/awardCeremonyBuilder';

const MOUL_FONT = "'Khmer OS Muol Light', 'Moul', serif";

const cardStyle = {
  background: '#ffffff',
  border: '1px solid #e2e8f0',
  borderRadius: 14,
  padding: '13px 13px',
  boxShadow: '0 2px 6px rgba(15, 23, 42, 0.04)'
};

// ============================================================================
// MOBILE CARD VIEW — TAB 2: [របាយការណ៍]
// ============================================================================
export function AwardReportMobileCards({
  reportModel,
  canEdit = true,
  isEditing = false,
  activeEditSection = null,
  onSelectEditSection
}) {
  if (!reportModel) return null;
  const { header, staffGroups, winnerRows, nonWinners, signatures } = reportModel;

  return (
    <div className="admin-mobile-cards-list no-print" style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
      {/* KPI Summary Strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, 1fr)',
          gap: 8
        }}
      >
        <div
          style={{
            background: '#fffbeb',
            border: '1px solid #fcd34d',
            borderRadius: 12,
            padding: '10px 10px'
          }}
        >
          <div style={{ fontSize: 11, color: '#92400e', fontWeight: 700 }}>គណៈគ្រប់គ្រង & គ្រូ</div>
          <div style={{ fontSize: 14, fontWeight: 800, color: '#78350f', marginTop: 2 }}>
            {reportModel.staffMoneyTotalText}
          </div>
          <div style={{ fontSize: 11, color: '#b45309', marginTop: 1 }}>{reportModel.staffTotalLabel}</div>
        </div>
        <div
          style={{
            background: '#f0fdf4',
            border: '1px solid #86efac',
            borderRadius: 12,
            padding: '10px 10px'
          }}
        >
          <div style={{ fontSize: 11, color: '#166534', fontWeight: 700 }}>សមណសិស្សជ័យលាភី</div>
          <div style={{ fontSize: 14, fontWeight: 800, color: '#14532d', marginTop: 2 }}>
            {reportModel.winnersMoneyTotalText}
          </div>
          <div style={{ fontSize: 11, color: '#15803d', marginTop: 1 }}>{reportModel.winnersTotalLabel}</div>
        </div>
      </div>

      {/* Card 1: Header & Title (No Logo) */}
      <div style={cardStyle}>
        <ReportEditableZone
          editMode={canEdit && isEditing}
          canEdit={canEdit}
          sectionId="report_header"
          label={AWARD_REPORT_SECTION_LABELS.report_header}
          activeSectionId={activeEditSection}
          onSelectSection={onSelectEditSection}
          isMobile
        >
          <div style={{ textAlign: 'center', lineHeight: 1.55 }}>
            <div style={{ fontFamily: MOUL_FONT, fontSize: 12.5, color: '#0f172a' }}>ព្រះរាជាណាចក្រកម្ពុជា</div>
            <div style={{ fontFamily: MOUL_FONT, fontSize: 11.2, color: '#0f172a' }}>ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
            <KhmerRoyalDivider width={86} height={6} color="#0f172a" />
            <div style={{ fontFamily: MOUL_FONT, fontSize: 11.5, color: '#334155', marginTop: 6 }}>
              {header.ministry}
            </div>
            <div style={{ fontFamily: MOUL_FONT, fontSize: 11.5, color: '#334155' }}>{header.school}</div>
            {header.location ? (
              <div style={{ fontFamily: MOUL_FONT, fontSize: 11.5, color: '#334155' }}>{header.location}</div>
            ) : null}
            <div style={{ fontSize: 11.5, color: '#64748b', marginBottom: 8 }}>{header.docNo}</div>
            <div style={{ fontFamily: MOUL_FONT, fontSize: 14, color: '#0f172a' }}>{header.titleLine1}</div>
            <div style={{ fontFamily: MOUL_FONT, fontSize: 13, color: '#0f172a' }}>{header.titleLine2}</div>
            <div style={{ fontFamily: MOUL_FONT, fontSize: 11.5, color: '#1e293b', lineHeight: 1.65, marginTop: 2 }}>
              {header.titleLine3}
            </div>
          </div>
        </ReportEditableZone>
      </div>

      {/* Card 2: Staff & Teachers */}
      <div style={cardStyle}>
        <ReportEditableZone
          editMode={canEdit && isEditing}
          canEdit={canEdit}
          sectionId="report_staff"
          label={AWARD_REPORT_SECTION_LABELS.report_staff}
          activeSectionId={activeEditSection}
          onSelectSection={onSelectEditSection}
          isMobile
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {staffGroups.map((grp) => (
              <div key={grp.id}>
                <div
                  style={{
                    fontFamily: MOUL_FONT,
                    fontSize: 12,
                    color: '#92400e',
                    background: '#fffbeb',
                    border: '1px solid #fde68a',
                    borderRadius: 8,
                    padding: '5px 8px',
                    textAlign: 'center',
                    marginBottom: 6
                  }}
                >
                  {grp.title}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {grp.rows.map((r) => (
                    <div
                      key={r.id}
                      style={{
                        border: '1px solid #e2e8f0',
                        borderRadius: 9,
                        padding: '7px 9px',
                        background: '#f8fafc'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 6 }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
                          {r.noText}. {r.name}
                        </div>
                        <div style={{ fontSize: 13, fontWeight: 800, color: '#b45309', whiteSpace: 'nowrap' }}>
                          {r.amountText}
                        </div>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, fontSize: 12, color: '#475569', marginTop: 2 }}>
                        <span>{r.role}</span>
                        <span>{r.items}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}

            {/* Staff Summary */}
            <div
              style={{
                borderTop: '1.5px solid #cbd5e1',
                paddingTop: 8,
                display: 'flex',
                flexDirection: 'column',
                gap: 3
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 13, color: '#0f172a' }}>
                <span>{reportModel.staffTotalLabel}</span>
                <span>{reportModel.staffMoneyTotalText}</span>
              </div>
              <div style={{ fontSize: 12, color: '#334155', lineHeight: 1.5 }}>
                {(reportModel.staffSummaryLines || []).join(' • ')}
              </div>
            </div>
          </div>
        </ReportEditableZone>
      </div>

      {/* Card 3: Winners (Ranks 1-5) */}
      <div style={cardStyle}>
        <ReportEditableZone
          editMode={canEdit && isEditing}
          canEdit={canEdit}
          sectionId="report_winners"
          label={AWARD_REPORT_SECTION_LABELS.report_winners}
          activeSectionId={activeEditSection}
          onSelectSection={onSelectEditSection}
          isMobile
        >
          <div
            style={{
              fontFamily: MOUL_FONT,
              fontSize: 12,
              color: '#166534',
              background: '#f0fdf4',
              border: '1px solid #bbf7d0',
              borderRadius: 8,
              padding: '6px 8px',
              textAlign: 'center',
              marginBottom: 8
            }}
          >
            {reportModel.winnersSectionTitle}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {winnerRows.map((w) => (
              <div
                key={w.id}
                style={{
                  border: '1px solid #e2e8f0',
                  borderRadius: 9,
                  padding: '8px 9px',
                  background: '#f8fafc'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 6 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
                    {w.noText}. {w.label} <span style={{ color: '#64748b', fontWeight: 600 }}>{w.countDisplay}</span>
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 800, color: '#15803d', whiteSpace: 'nowrap' }}>
                    {w.amountPerStudentText}
                  </div>
                </div>
                <div style={{ fontSize: 12, color: '#475569', marginTop: 3, lineHeight: 1.5 }}>{w.items}</div>
              </div>
            ))}
          </div>
          <div style={{ borderTop: '1.5px solid #cbd5e1', marginTop: 9, paddingTop: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 13, color: '#0f172a' }}>
              <span>{reportModel.winnersTotalLabel}</span>
              <span>{reportModel.winnersMoneyTotalText}</span>
            </div>
            <div style={{ fontSize: 12, color: '#334155', marginTop: 4, lineHeight: 1.6 }}>
              {(reportModel.winnerSummaryLines || []).join(' • ')}
            </div>
          </div>
        </ReportEditableZone>
      </div>

      {/* Card 4: Non-Winners */}
      <div style={cardStyle}>
        <ReportEditableZone
          editMode={canEdit && isEditing}
          canEdit={canEdit}
          sectionId="report_non_winners"
          label={AWARD_REPORT_SECTION_LABELS.report_non_winners}
          activeSectionId={activeEditSection}
          onSelectSection={onSelectEditSection}
          isMobile
        >
          <div style={{ fontFamily: MOUL_FONT, fontSize: 12, color: '#1e293b', textAlign: 'center', marginBottom: 6 }}>
            {nonWinners.sectionTitle}
          </div>
          <div style={{ fontSize: 12.5, color: '#334155', lineHeight: 1.6 }}>
            <div>• {nonWinners.rowLabel}៖ <strong>{nonWinners.itemsPerStudent}</strong></div>
            <div style={{ marginTop: 4, fontWeight: 800, color: '#0f172a' }}>
              {nonWinners.summaryLabel} → {nonWinners.summaryItemsText}
            </div>
          </div>
        </ReportEditableZone>
      </div>

      {/* Card 5: Signatures */}
      <div style={cardStyle}>
        <ReportEditableZone
          editMode={canEdit && isEditing}
          canEdit={canEdit}
          sectionId="report_signatures"
          label={AWARD_REPORT_SECTION_LABELS.report_signatures}
          activeSectionId={activeEditSection}
          onSelectSection={onSelectEditSection}
          isMobile
        >
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, textAlign: 'center', fontSize: 11.5, lineHeight: 1.55, color: '#334155' }}>
            <div>
              <div style={{ fontFamily: MOUL_FONT, fontSize: 11 }}>{signatures.directorSeenLine}</div>
              <div>{signatures.directorLunarDate}</div>
              <div>{signatures.directorSolarDate}</div>
              <div style={{ fontFamily: MOUL_FONT, fontSize: 12, color: '#0f172a', marginTop: 4 }}>{signatures.directorTitle}</div>
            </div>
            <div>
              <div>{signatures.reporterLunarDate}</div>
              <div>{signatures.reporterSolarDate}</div>
              <div style={{ fontFamily: MOUL_FONT, fontSize: 12, color: '#0f172a', marginTop: 4 }}>{signatures.reporterTitle}</div>
            </div>
          </div>
        </ReportEditableZone>
      </div>
    </div>
  );
}

// ============================================================================
// MOBILE CARD VIEW — TAB 3: [ចំណូលចំណាយចែកបណ្ណសរសើរ]
// ============================================================================
export function AwardFinanceMobileCards({
  financeModel,
  canEdit = true,
  isEditing = false,
  activeEditSection = null,
  onSelectEditSection,
  onToggleSchoolIncome = null,
  onToggleSchoolExpense = null
}) {
  if (!financeModel) return null;
  const { header, incomeRows, expenseRows, signatures } = financeModel;

  return (
    <div className="admin-mobile-cards-list no-print" style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
      {/* KPI Summary Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
        <div style={{ background: '#f0fdf4', border: '1px solid #86efac', borderRadius: 11, padding: '8px 7px', textAlign: 'center' }}>
          <div style={{ fontSize: 10.5, color: '#166534', fontWeight: 700 }}>សរុបចំណូល</div>
          <div style={{ fontSize: 12.2, fontWeight: 800, color: '#15803d', marginTop: 2 }}>{financeModel.incomeTotalText}</div>
          {financeModel.incomeInKindSummary && (
            <div style={{ fontSize: 10, color: '#166534', marginTop: 1 }}>{financeModel.incomeInKindSummary}</div>
          )}
        </div>
        <div style={{ background: '#fffbeb', border: '1px solid #fcd34d', borderRadius: 11, padding: '8px 7px', textAlign: 'center' }}>
          <div style={{ fontSize: 10.5, color: '#92400e', fontWeight: 700 }}>សរុបចំណាយ</div>
          <div style={{ fontSize: 12.2, fontWeight: 800, color: '#b45309', marginTop: 2 }}>{financeModel.expenseTotalText}</div>
          {financeModel.expenseInKindSummary && (
            <div style={{ fontSize: 10, color: '#92400e', marginTop: 1 }}>{financeModel.expenseInKindSummary}</div>
          )}
        </div>
        <div
          style={{
            background: financeModel.isDeficit ? '#fef2f2' : '#eff6ff',
            border: `1px solid ${financeModel.isDeficit ? '#fca5a5' : '#93c5fd'}`,
            borderRadius: 11,
            padding: '8px 7px',
            textAlign: 'center'
          }}
        >
          <div style={{ fontSize: 10.5, color: financeModel.isDeficit ? '#991b1b' : '#1e40af', fontWeight: 700 }}>
            សមតុល្យ
          </div>
          <div style={{ fontSize: 12.2, fontWeight: 800, color: financeModel.isDeficit ? '#dc2626' : '#1d4ed8', marginTop: 2 }}>
            {financeModel.balanceText}
          </div>
          {financeModel.isDeficit && (
            <div style={{ fontSize: 10, color: '#b91c1c', fontWeight: 700, marginTop: 1 }}>លើសខ្ទង់</div>
          )}
        </div>
      </div>

      {/* Card 1: Header & Title (With Red Logo) */}
      <div style={cardStyle}>
        <ReportEditableZone
          editMode={canEdit && isEditing}
          canEdit={canEdit}
          sectionId="finance_header"
          label={AWARD_FINANCE_SECTION_LABELS.finance_header}
          activeSectionId={activeEditSection}
          onSelectSection={onSelectEditSection}
          isMobile
        >
          <div style={{ textAlign: 'center', lineHeight: 1.55 }}>
            <div style={{ fontFamily: MOUL_FONT, fontSize: 12.5, color: '#0f172a' }}>ព្រះរាជាណាចក្រកម្ពុជា</div>
            <div style={{ fontFamily: MOUL_FONT, fontSize: 11.2, color: '#0f172a' }}>ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
            <KhmerRoyalDivider width={86} height={6} color="#0f172a" />
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 6, marginBottom: 4 }}>
              <img src="/logo-red.png" alt="Logo" style={{ width: 42, height: 50, objectFit: 'contain' }} />
            </div>
            <div style={{ fontFamily: MOUL_FONT, fontSize: 11.2, color: '#334155' }}>{header.ministry}</div>
            <div style={{ fontFamily: MOUL_FONT, fontSize: 11.2, color: '#334155' }}>{header.school}</div>
            <div style={{ fontFamily: MOUL_FONT, fontSize: 11.2, color: '#334155', marginBottom: 8 }}>{header.location}</div>
            <div style={{ fontFamily: MOUL_FONT, fontSize: 13.5, color: '#0f172a' }}>
              {header.titleLine1} {header.titleLine2}
            </div>
            <div style={{ fontFamily: MOUL_FONT, fontSize: 11.8, color: '#1e293b', lineHeight: 1.6, marginTop: 2 }}>
              {header.titleLine3}
            </div>
          </div>
        </ReportEditableZone>
      </div>

      {/* Card 2: Income List */}
      <div style={cardStyle}>
        <ReportEditableZone
          editMode={canEdit && isEditing}
          canEdit={canEdit}
          sectionId="finance_income"
          label={AWARD_FINANCE_SECTION_LABELS.finance_income}
          activeSectionId={activeEditSection}
          onSelectSection={onSelectEditSection}
          isMobile
        >
          <div
            style={{
              fontFamily: MOUL_FONT,
              fontSize: 13,
              color: '#166534',
              background: '#f0fdf4',
              border: '1px solid #bbf7d0',
              borderRadius: 8,
              padding: '5px 8px',
              textAlign: 'center',
              marginBottom: 8
            }}
          >
            ចំណូល
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {incomeRows.map((item) => (
              <div
                key={item.id}
                style={{
                  border: '1px solid #e2e8f0',
                  borderRadius: 9,
                  padding: '7px 9px',
                  background: '#f8fafc',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 12.8, fontWeight: 700, color: '#0f172a', lineHeight: 1.4 }}>
                    {item.noText}. {item.donor}
                  </div>
                  {item.note && <div style={{ fontSize: 11, color: '#64748b' }}>{item.note}</div>}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4, flexShrink: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 800, color: '#15803d', whiteSpace: 'nowrap' }}>
                    {item.displayAmount}
                  </div>
                  {canEdit && !item.isInKind && item.amount > 0 && typeof onToggleSchoolIncome === 'function' && (
                    <button
                      type="button"
                      className="no-print"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleSchoolIncome(item.id);
                      }}
                      style={{
                        padding: '2px 7px',
                        borderRadius: 999,
                        border: item.includeInSchoolIncome ? '1px solid #86efac' : '1px solid #cbd5e1',
                        background: item.includeInSchoolIncome ? '#f0fdf4' : '#ffffff',
                        color: item.includeInSchoolIncome ? '#15803d' : '#64748b',
                        fontSize: 10.5,
                        fontWeight: 700,
                        cursor: 'pointer',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {item.includeInSchoolIncome ? '✓ ចូលសាលា (Auto)' : 'ថវិកាវត្ត'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
          <div style={{ borderTop: '1.5px solid #cbd5e1', marginTop: 8, paddingTop: 7, display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 13, color: '#0f172a' }}>
            <span>សរុបចំណូល</span>
            <span>
              {financeModel.incomeTotalText}
              {financeModel.incomeInKindSummary ? ` (${financeModel.incomeInKindSummary})` : ''}
            </span>
          </div>
          <div style={{ marginTop: 4, display: 'flex', justifyContent: 'space-between', fontSize: 11.5, fontWeight: 700, color: '#15803d' }}>
            <span>រត់ Auto ចូលចំណូលប្រចាំខែសាលា</span>
            <span>{financeModel.schoolIncomeTotalText}</span>
          </div>
        </ReportEditableZone>
      </div>

      {/* Card 3: Expense List */}
      <div style={cardStyle}>
        <ReportEditableZone
          editMode={canEdit && isEditing}
          canEdit={canEdit}
          sectionId="finance_expense"
          label={AWARD_FINANCE_SECTION_LABELS.finance_expense}
          activeSectionId={activeEditSection}
          onSelectSection={onSelectEditSection}
          isMobile
        >
          <div
            style={{
              fontFamily: MOUL_FONT,
              fontSize: 13,
              color: '#92400e',
              background: '#fffbeb',
              border: '1px solid #fde68a',
              borderRadius: 8,
              padding: '5px 8px',
              textAlign: 'center',
              marginBottom: 8
            }}
          >
            ចំណាយ
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {expenseRows.map((item) => (
              <div
                key={item.id}
                style={{
                  border: '1px solid #e2e8f0',
                  borderRadius: 9,
                  padding: '7px 9px',
                  background: '#f8fafc'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                  <div style={{ fontSize: 12.8, fontWeight: 700, color: '#0f172a', lineHeight: 1.4 }}>
                    {item.noText}. {item.desc}
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 800, color: '#b45309', whiteSpace: 'nowrap' }}>
                    {item.displayTotal}
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, fontSize: 11.5, color: '#64748b', marginTop: 3, flexWrap: 'wrap' }}>
                  <span>
                    ចំនួន៖ {item.qty || '—'}
                    {item.unitPriceText ? ` • រាយ៖ ${item.unitPriceText}` : item.note ? ` • ${item.note}` : ''}
                  </span>
                  {canEdit && !item.isInKind && item.total > 0 && typeof onToggleSchoolExpense === 'function' && (
                    <button
                      type="button"
                      className="no-print"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleSchoolExpense(item.id);
                      }}
                      style={{
                        padding: '3px 9px',
                        borderRadius: 999,
                        border: item.includeInSchoolExpense ? '1px solid #16a34a' : '1px solid #f59e0b',
                        background: item.includeInSchoolExpense ? '#dcfce7' : '#fffbeb',
                        color: item.includeInSchoolExpense ? '#166534' : '#92400e',
                        fontSize: 11,
                        fontWeight: 800,
                        cursor: 'pointer',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {item.includeInSchoolExpense ? '✓ ចូលចំណាយសាលាហើយ' : '+ ចូលសាលា'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
          <div style={{ borderTop: '1.5px solid #cbd5e1', marginTop: 8, paddingTop: 7, display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 13, color: '#0f172a' }}>
            <span>សរុបចំណាយ</span>
            <span>
              {financeModel.expenseTotalText}
              {financeModel.expenseInKindSummary ? ` (${financeModel.expenseInKindSummary})` : ''}
            </span>
          </div>
          <div
            style={{
              borderTop: '1px dashed #cbd5e1',
              marginTop: 6,
              paddingTop: 6,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontWeight: 800,
              fontSize: 13.5,
              color: financeModel.isDeficit ? '#dc2626' : '#0f172a'
            }}
          >
            <span>{financeModel.isDeficit ? 'សមតុល្យ (លើសខ្ទង់)' : 'សមតុល្យ'}</span>
            <span
              style={{
                borderBottom: `3px double ${financeModel.isDeficit ? '#dc2626' : '#0f172a'}`,
                paddingBottom: 1
              }}
            >
              {financeModel.balanceText}
            </span>
          </div>
        </ReportEditableZone>
      </div>

      {/* Card 4: Signatures */}
      <div style={cardStyle}>
        <ReportEditableZone
          editMode={canEdit && isEditing}
          canEdit={canEdit}
          sectionId="finance_signatures"
          label={AWARD_FINANCE_SECTION_LABELS.finance_signatures}
          activeSectionId={activeEditSection}
          onSelectSection={onSelectEditSection}
          isMobile
        >
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, textAlign: 'center', fontSize: 11.5, lineHeight: 1.55, color: '#334155' }}>
            <div>
              <div style={{ fontFamily: MOUL_FONT, fontSize: 11 }}>{signatures.directorSeenLine}</div>
              <div>{signatures.directorLunarDate}</div>
              <div>{signatures.directorSolarDate}</div>
              <div style={{ fontFamily: MOUL_FONT, fontSize: 12, color: '#0f172a', marginTop: 4 }}>{signatures.directorTitle}</div>
            </div>
            <div>
              <div>{signatures.reporterLunarDate}</div>
              <div>{signatures.reporterSolarDate}</div>
              <div style={{ fontFamily: MOUL_FONT, fontSize: 12, color: '#0f172a', marginTop: 4 }}>{signatures.reporterTitle}</div>
            </div>
          </div>
        </ReportEditableZone>
      </div>
    </div>
  );
}
