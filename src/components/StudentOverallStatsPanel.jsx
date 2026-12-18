import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Users,
  Clock,
  RotateCcw,
  CheckSquare,
  Tag,
  Search,
  Edit3,
  FileText,
  TrendingUp,
  TrendingDown,
  Minus
} from 'lucide-react';
import A4SheetScaler from './A4SheetScaler';
import { DOC_FONTS } from '../utils/documentTypographyStandard';
import { toKhmerDigits, toArabicDigits } from '../utils/khmerNumerals';
import { getLiveTodayKhmerDates } from '../utils/khmerCalendar';
import { STATS_GRADES } from '../utils/studentOverallStatsEngine';

const formatKhrAmount = (num, useKhmerNumerals) => {
  const formatted = Number(num || 0).toLocaleString('en-US');
  return useKhmerNumerals ? toKhmerDigits(formatted) : formatted;
};

const A4_TBL_STYLE = {
  width: '100%',
  borderCollapse: 'separate',
  borderSpacing: 0,
  borderTop: '0.55px solid #4b5563',
  borderLeft: '0.55px solid #4b5563',
  fontFamily: DOC_FONTS.body,
  fontSize: '9.4pt',
  lineHeight: 1.5,
  background: 'transparent'
};

const A4_TH_STYLE = {
  borderRight: '0.55px solid #4b5563',
  borderBottom: '0.55px solid #4b5563',
  padding: '5px 4px',
  textAlign: 'center',
  fontWeight: 700,
  color: '#000000',
  background: 'transparent',
  verticalAlign: 'middle'
};

const A4_TD_STYLE = {
  borderRight: '0.55px solid #4b5563',
  borderBottom: '0.55px solid #4b5563',
  padding: '4.2px 5px',
  textAlign: 'center',
  color: '#000000',
  background: 'transparent',
  verticalAlign: 'middle'
};

export function getStatsPaperMeta(paperId, stats, useKhmerNumerals = true) {
  const fmt = (v) => (useKhmerNumerals ? toKhmerDigits(v) : String(v ?? ''));
  const range = `${fmt(stats.year)}-${fmt(stats.year + 1)}`;
  const prevRange = `${fmt(stats.prevYear)}-${fmt(stats.prevYear + 1)}`;
  const map = {
    summary: {
      id: 'summary',
      short: 'សង្ខេបស្ថិតិរួម',
      title: `របាយការណ៍ស្ថិតិរួមសមណសិស្ស ឆ្នាំសិក្សា ${range}`,
      filePrefix: `ស្ថិតិរួមសមណសិស្ស`,
      isPrevYearList: false
    },
    all: {
      id: 'all',
      short: 'សរុបឆ្នាំនេះ',
      title: `បញ្ជីសមណសិស្សសរុបទាំងអស់ ឆ្នាំសិក្សា ${range}`,
      filePrefix: `បញ្ជីសមណសិស្សសរុប`,
      isPrevYearList: false
    },
    newStudents: {
      id: 'newStudents',
      short: 'សិស្សថ្មី',
      title: `បញ្ជីសមណសិស្សថ្មី ឆ្នាំសិក្សា ${range}`,
      filePrefix: `បញ្ជីសមណសិស្សថ្មី`,
      isPrevYearList: false
    },
    oldStudents: {
      id: 'oldStudents',
      short: 'សិស្សចាស់',
      title: `បញ្ជីសមណសិស្សចាស់បន្តការសិក្សា ឆ្នាំសិក្សា ${range}`,
      filePrefix: `បញ្ជីសមណសិស្សចាស់`,
      isPrevYearList: false
    },
    notYetEnrolled: {
      id: 'notYetEnrolled',
      short: 'មិនទាន់ចុះឈ្មោះ',
      title: `បញ្ជីសមណសិស្សឆ្នាំ ${fmt(stats.prevYear)} មិនទាន់មកចុះឈ្មោះ ឆ្នាំសិក្សា ${range}`,
      filePrefix: `បញ្ជីសិស្សមិនទាន់ចុះឈ្មោះ`,
      isPrevYearList: true
    },
    prevRemovedReturned: {
      id: 'prevRemovedReturned',
      short: 'ធ្លាប់លុប→ត្រឡប់វិញ',
      title: `បញ្ជីសមណសិស្សធ្លាប់លុបឈ្មោះឆ្នាំ ${fmt(stats.prevYear)} ដែលត្រឡប់មកចុះឈ្មោះវិញ`,
      filePrefix: `បញ្ជីសិស្សត្រឡប់មកចុះឈ្មោះវិញ`,
      isPrevYearList: false
    },
    prevRemovedStillOut: {
      id: 'prevRemovedStillOut',
      short: 'ធ្លាប់លុប (មិនត្រឡប់)',
      title: `បញ្ជីសមណសិស្សធ្លាប់លុបឈ្មោះ/បោះបង់ឆ្នាំ ${fmt(stats.prevYear)} (មិនទាន់ត្រឡប់)`,
      filePrefix: `បញ្ជីសិស្សលុបឈ្មោះឆ្នាំមុន`,
      isPrevYearList: true
    },
    removedCurrent: {
      id: 'removedCurrent',
      short: 'លុបឈ្មោះ/បោះបង់',
      title: `បញ្ជីសមណសិស្សលុបឈ្មោះ / បោះបង់ ឆ្នាំសិក្សា ${range}`,
      filePrefix: `បញ្ជីសិស្សលុបឈ្មោះ`,
      isPrevYearList: false
    },
    paid: {
      id: 'paid',
      short: 'បានបង់លុយ',
      title: `បញ្ជីសមណសិស្សបានបង់លុយចុះឈ្មោះរួច ឆ្នាំសិក្សា ${range}`,
      filePrefix: `បញ្ជីសិស្សបានបង់លុយ`,
      isPrevYearList: false
    },
    unpaid: {
      id: 'unpaid',
      short: 'មិនទាន់បង់លុយ',
      title: `បញ្ជីសមណសិស្សមិនទាន់បង់លុយចុះឈ្មោះ ឆ្នាំសិក្សា ${range}`,
      filePrefix: `បញ្ជីសិស្សមិនទាន់បង់លុយ`,
      isPrevYearList: false
    },
    pendingId: {
      id: 'pendingId',
      short: 'រង់ចាំ Test / ID',
      title: `បញ្ជីសមណសិស្សរង់ចាំ Test / មិនទាន់ចេញ ID សម្គាល់ ឆ្នាំសិក្សា ${range}`,
      filePrefix: `បញ្ជីសិស្សរង់ចាំID`,
      isPrevYearList: false
    },
    missingGuardian: {
      id: 'missingGuardian',
      short: 'ខ្វះអាណាព្យាបាល',
      title: `បញ្ជីសមណសិស្សខ្វះព័ត៌មានអាណាព្យាបាល ឆ្នាំសិក្សា ${range}`,
      filePrefix: `បញ្ជីសិស្សខ្វះអាណាព្យាបាល`,
      isPrevYearList: false
    },
    missingPhotos: {
      id: 'missingPhotos',
      short: 'ខ្វះរូប/ឯកសារ',
      title: `បញ្ជីសមណសិស្សខ្វះរូប ៤×៦ ឬឯកសារថតភ្លាម ឆ្នាំសិក្សា ${range}`,
      filePrefix: `បញ្ជីសិស្សខ្វះឯកសារ`,
      isPrevYearList: false
    },
    graduatedPrev: {
      id: 'graduatedPrev',
      short: 'ចប់ថ្នាក់ទី៣',
      title: `បញ្ជីសមណសិស្សបញ្ចប់ថ្នាក់ទី៣ ឆ្នាំសិក្សា ${prevRange}`,
      filePrefix: `បញ្ជីសិស្សចប់ថ្នាក់ទី៣`,
      isPrevYearList: true
    }
  };
  return map[paperId] || map.summary;
}

export function buildStatsRowStatusNote(stu, paperId) {
  if (paperId === 'notYetEnrolled') {
    return stu.__expectedNextGrade ? `មិនទាន់មក (${stu.__expectedNextGrade})` : 'មិនទាន់មកចុះឈ្មោះ';
  }
  if (paperId === 'prevRemovedReturned') {
    return `ធ្លាប់លុប (${stu.__prevGradeShort}) → ត្រឡប់វិញ`;
  }
  if (paperId === 'prevRemovedStillOut') {
    return 'លុបឈ្មោះ/បោះបង់ឆ្នាំមុន';
  }
  if (paperId === 'removedCurrent') {
    return 'លុបឈ្មោះ/បោះបង់';
  }
  if (paperId === 'graduatedPrev') {
    return 'បញ្ចប់ថ្នាក់ទី៣';
  }
  if (paperId === 'missingPhotos') {
    const miss = [
      !stu.__hasPhoto4x6 && 'រូប ៤×៦',
      !stu.__hasEnrollFormPhoto && 'ពាក្យចុះឈ្មោះ',
      !stu.__hasBirthCertPhoto && 'សំបុត្រកំណើត'
    ].filter(Boolean);
    return miss.length > 0 ? `ខ្វះ៖ ${miss.join(', ')}` : 'គ្រប់ឯកសារ';
  }
  if (paperId === 'missingGuardian') {
    return 'ខ្វះឈ្មោះ/ទូរស័ព្ទអាណាព្យាបាល';
  }
  if (paperId === 'pendingId') {
    return `${stu.status || 'ថ្មី'} • រង់ចាំចេញ ID`;
  }
  const paidTag = stu.__checklist?.paidDone ? 'បានបង់' : 'មិនទាន់បង់';
  const retTag = stu.__returnedAfterRemoval ? ' • ត្រឡប់វិញ' : '';
  return `${stu.status || 'ថ្មី'} • ${paidTag}${retTag}`;
}

/**
 * Canonical 794px Portrait A4 Official Summary Report (ស្ថិតិរួមសង្ខេប)
 */
export function OfficialStudentOverallStatsDocument({
  id = 'printable-student-overall-stats',
  stats,
  useKhmerNumerals = true
}) {
  if (!stats) return null;
  const fmt = (v) => (useKhmerNumerals ? toKhmerDigits(v) : String(v ?? ''));
  const academicRange = `${fmt(stats.year)}-${fmt(stats.year + 1)}`;
  const prevAcademicRange = `${fmt(stats.prevYear)}-${fmt(stats.prevYear + 1)}`;
  const t = stats.totals;
  const liveDates = getLiveTodayKhmerDates(new Date(), { useKhmerNumerals });

  return (
    <div
      id={id}
      className="printable-document admin-a4-page-sheet"
      data-orientation="portrait"
      style={{
        width: '794px',
        minHeight: '1123px',
        background: '#ffffff',
        color: '#000000',
        padding: '38px 46px 42px',
        boxSizing: 'border-box',
        fontFamily: DOC_FONTS.body,
        fontSize: '10.2pt',
        lineHeight: 1.65,
        position: 'relative',
        margin: '0 auto'
      }}
    >
      {/* Royal Header */}
      <div style={{ textAlign: 'center', marginBottom: 14 }}>
        <div style={{ fontFamily: DOC_FONTS.moul, fontSize: '11.5pt', lineHeight: 1.85 }}>
          ព្រះរាជាណាចក្រកម្ពុជា
        </div>
        <div style={{ fontFamily: DOC_FONTS.moul, fontSize: '10.5pt', lineHeight: 1.8 }}>
          ជាតិ សាសនា ព្រះមហាក្សត្រ
        </div>
        <div style={{ fontSize: '9.5pt', letterSpacing: '3px', marginTop: 1 }}>••••••</div>
      </div>

      {/* Document Title */}
      <div style={{ textAlign: 'center', marginBottom: 14 }}>
        <div style={{ fontFamily: DOC_FONTS.moul, fontSize: '11.5pt', lineHeight: 1.85 }}>
          របាយការណ៍ស្ថិតិរួមសមណសិស្ស ឆ្នាំសិក្សា {academicRange}
        </div>
        <div style={{ fontSize: '10pt', fontWeight: 700, marginTop: 2 }}>
          សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម
        </div>
      </div>

      {/* Section 1: Grade Comparison Table */}
      <div style={{ fontWeight: 700, fontSize: '10.2pt', marginBottom: 5 }}>
        ១. តារាងស្ថិតិសមណសិស្សតាមថ្នាក់ {stats.hasPrevYearComparison ? `(ប្រៀបធៀបឆ្នាំសិក្សា ${prevAcademicRange} និង ${academicRange})` : `(ឆ្នាំសិក្សា ${academicRange})`}
      </div>
      <table style={A4_TBL_STYLE}>
        <thead>
          <tr>
            <th style={{ ...A4_TH_STYLE, width: '16%' }}>កម្រិតថ្នាក់</th>
            {stats.hasPrevYearComparison && <th style={A4_TH_STYLE}>ឆ្នាំមុន (សកម្ម)</th>}
            <th style={A4_TH_STYLE}>ឆ្នាំនេះ សរុប</th>
            <th style={A4_TH_STYLE}>សិស្សថ្មី</th>
            <th style={A4_TH_STYLE}>សិស្សចាស់</th>
            {stats.hasPrevYearComparison && <th style={A4_TH_STYLE}>កើន/ថយ</th>}
            {stats.hasPrevYearComparison && <th style={A4_TH_STYLE}>មិនទាន់មក</th>}
            <th style={A4_TH_STYLE}>បង់លុយរួច</th>
            <th style={A4_TH_STYLE}>មិនទាន់បង់</th>
            <th style={A4_TH_STYLE}>រង់ចាំ ID</th>
          </tr>
        </thead>
        <tbody>
          {stats.gradeBreakdown.map((g) => (
            <tr key={g.gradeKey}>
              <td style={{ ...A4_TD_STYLE, textAlign: 'left', paddingLeft: 8, fontWeight: 700 }}>{g.label}</td>
              {stats.hasPrevYearComparison && <td style={A4_TD_STYLE}>{fmt(g.prevActive)}</td>}
              <td style={{ ...A4_TD_STYLE, fontWeight: 700 }}>{fmt(g.currentTotal)}</td>
              <td style={A4_TD_STYLE}>{fmt(g.newCount)}</td>
              <td style={A4_TD_STYLE}>{fmt(g.oldCount)}</td>
              {stats.hasPrevYearComparison && (
                <td style={A4_TD_STYLE}>
                  {g.diffVsPrevActive > 0
                    ? `+${fmt(g.diffVsPrevActive)}`
                    : g.diffVsPrevActive < 0
                      ? `-${fmt(Math.abs(g.diffVsPrevActive))}`
                      : '០'}
                </td>
              )}
              {stats.hasPrevYearComparison && <td style={A4_TD_STYLE}>{g.gradeKey === 'g3' ? '—' : fmt(g.notYetFromPrev)}</td>}
              <td style={A4_TD_STYLE}>{fmt(g.paidCount)}</td>
              <td style={A4_TD_STYLE}>{fmt(g.unpaidCount)}</td>
              <td style={A4_TD_STYLE}>{fmt(g.pendingIdCount)}</td>
            </tr>
          ))}
          <tr>
            <td style={{ ...A4_TD_STYLE, textAlign: 'left', paddingLeft: 8, fontWeight: 700 }}>សរុបរួម</td>
            {stats.hasPrevYearComparison && <td style={{ ...A4_TD_STYLE, fontWeight: 700 }}>{fmt(t.prevActiveAll)}</td>}
            <td style={{ ...A4_TD_STYLE, fontWeight: 700 }}>{fmt(t.currentTotal)}</td>
            <td style={{ ...A4_TD_STYLE, fontWeight: 700 }}>{fmt(t.newCount)}</td>
            <td style={{ ...A4_TD_STYLE, fontWeight: 700 }}>{fmt(t.oldCount)}</td>
            {stats.hasPrevYearComparison && (
              <td style={{ ...A4_TD_STYLE, fontWeight: 700 }}>
                {t.diffVsPrevActive > 0
                  ? `+${fmt(t.diffVsPrevActive)}`
                  : t.diffVsPrevActive < 0
                    ? `-${fmt(Math.abs(t.diffVsPrevActive))}`
                    : '០'}
              </td>
            )}
            {stats.hasPrevYearComparison && <td style={{ ...A4_TD_STYLE, fontWeight: 700 }}>{fmt(t.notYetEnrolledCount)}</td>}
            <td style={{ ...A4_TD_STYLE, fontWeight: 700 }}>{fmt(t.paidCount)}</td>
            <td style={{ ...A4_TD_STYLE, fontWeight: 700 }}>{fmt(t.unpaidCount)}</td>
            <td style={{ ...A4_TD_STYLE, fontWeight: 700 }}>{fmt(t.pendingIdCount)}</td>
          </tr>
        </tbody>
      </table>

      {/* Section 2: Key Indicators & Tracking Summary */}
      <div style={{ fontWeight: 700, fontSize: '10.2pt', marginTop: 14, marginBottom: 5 }}>
        ២. សង្ខេបការតាមដានសិស្សឆ្នាំមុន ការបង់លុយ និងឯកសារភ្ជាប់
      </div>
      <table style={A4_TBL_STYLE}>
        <tbody>
          <tr>
            <td style={{ ...A4_TD_STYLE, textAlign: 'left', paddingLeft: 8, width: '36%', fontWeight: 700 }}>សមណសិស្សសកម្ម / លុបឈ្មោះឆ្នាំនេះ</td>
            <td style={{ ...A4_TD_STYLE, textAlign: 'left', paddingLeft: 8 }}>
              សកម្ម <strong>{fmt(t.currentActive)}</strong> អង្គ/នាក់ • លុបឈ្មោះ/បោះបង់ <strong>{fmt(t.currentRemoved)}</strong> អង្គ/នាក់ • ចុះឈ្មោះ Online <strong>{fmt(t.onlineEnrolledCount)}</strong> អង្គ
            </td>
          </tr>
          {stats.hasPrevYearComparison && (
            <>
              <tr>
                <td style={{ ...A4_TD_STYLE, textAlign: 'left', paddingLeft: 8, fontWeight: 700 }}>សិស្សឆ្នាំមុនមិនទាន់មកចុះឈ្មោះ</td>
                <td style={{ ...A4_TD_STYLE, textAlign: 'left', paddingLeft: 8 }}>
                  <strong>{fmt(t.notYetEnrolledCount)}</strong> អង្គ (ក្នុងចំណោមអ្នកត្រូវបន្តថ្នាក់ {fmt(t.prevEligibleContinue)} អង្គ • មិនរាប់អ្នកចប់ថ្នាក់ទី៣ ចំនួន {fmt(t.graduatedPrevCount)} អង្គ)
                </td>
              </tr>
              <tr>
                <td style={{ ...A4_TD_STYLE, textAlign: 'left', paddingLeft: 8, fontWeight: 700 }}>សិស្សធ្លាប់លុបឈ្មោះឆ្នាំមុន ({fmt(t.prevRemovedAll)} អង្គ)</td>
                <td style={{ ...A4_TD_STYLE, textAlign: 'left', paddingLeft: 8 }}>
                  ត្រឡប់មកចុះឈ្មោះវិញឆ្នាំនេះ <strong>{fmt(t.prevRemovedReturnedCount)}</strong> អង្គ • មិនទាន់ត្រឡប់ <strong>{fmt(t.prevRemovedStillOutCount)}</strong> អង្គ
                </td>
              </tr>
            </>
          )}
          <tr>
            <td style={{ ...A4_TD_STYLE, textAlign: 'left', paddingLeft: 8, fontWeight: 700 }}>ស្ថានភាពបង់លុយចុះឈ្មោះ</td>
            <td style={{ ...A4_TD_STYLE, textAlign: 'left', paddingLeft: 8 }}>
              បានបង់ <strong>{fmt(t.paidCount)}</strong> អង្គ (សរុប <strong>{formatKhrAmount(t.totalCollectedKhr, useKhmerNumerals)} រៀល</strong>) • មិនទាន់បង់ <strong>{fmt(t.unpaidCount)}</strong> អង្គ
            </td>
          </tr>
          <tr>
            <td style={{ ...A4_TD_STYLE, textAlign: 'left', paddingLeft: 8, fontWeight: 700 }}>ភាពពេញលេញនៃឯកសារ & រូបភាព</td>
            <td style={{ ...A4_TD_STYLE, textAlign: 'left', paddingLeft: 8 }}>
              គ្រប់ទាំង ៣ ប្រអប់ <strong>{fmt(t.completeAll3Count)}</strong> អង្គ • ខ្វះអាណាព្យាបាល <strong>{fmt(t.missingGuardianCount)}</strong> • ខ្វះរូប ៤×៦ <strong>{fmt(t.missingPhoto4x6Count)}</strong> • ខ្វះពាក្យចុះឈ្មោះ <strong>{fmt(t.missingEnrollFormCount)}</strong> • ខ្វះសំបុត្រកំណើត <strong>{fmt(t.missingBirthCertCount)}</strong>
            </td>
          </tr>
          <tr>
            <td style={{ ...A4_TD_STYLE, textAlign: 'left', paddingLeft: 8, fontWeight: 700 }}>បែងចែកតាមឋានន្តរ / ភេទ</td>
            <td style={{ ...A4_TD_STYLE, textAlign: 'left', paddingLeft: 8 }}>
              {stats.demographics.byMonkRole.map((m) => `${m.label}៖ ${fmt(m.count)} អង្គ/នាក់`).join(' • ') || '—'}
            </td>
          </tr>
        </tbody>
      </table>

      {/* Section 3 & 4: Provinces & Age Brackets */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginTop: 14 }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: '10pt', marginBottom: 4 }}>៣. ស្ថិតិតាមរាជធានី / ខេត្ត (សំខាន់ៗ)</div>
          <table style={A4_TBL_STYLE}>
            <thead>
              <tr>
                <th style={{ ...A4_TH_STYLE, width: '16%' }}>ល.រ</th>
                <th style={A4_TH_STYLE}>រាជធានី / ខេត្ត</th>
                <th style={{ ...A4_TH_STYLE, width: '28%' }}>ចំនួន</th>
              </tr>
            </thead>
            <tbody>
              {stats.demographics.byProvince.slice(0, 8).map((p, idx) => (
                <tr key={p.label}>
                  <td style={A4_TD_STYLE}>{fmt(idx + 1)}</td>
                  <td style={{ ...A4_TD_STYLE, textAlign: 'left', paddingLeft: 7 }}>{p.label}</td>
                  <td style={{ ...A4_TD_STYLE, fontWeight: 700 }}>{fmt(p.count)} អង្គ</td>
                </tr>
              ))}
              {stats.demographics.byProvince.length === 0 && (
                <tr>
                  <td colSpan={3} style={A4_TD_STYLE}>— មិនទាន់មានទិន្នន័យ —</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div>
          <div style={{ fontWeight: 700, fontSize: '10pt', marginBottom: 4 }}>៤. បែងចែកតាមចន្លោះអាយុ & វត្ត</div>
          <table style={A4_TBL_STYLE}>
            <thead>
              <tr>
                <th style={A4_TH_STYLE}>ចន្លោះអាយុ</th>
                <th style={{ ...A4_TH_STYLE, width: '32%' }}>ចំនួន (អង្គ/នាក់)</th>
              </tr>
            </thead>
            <tbody>
              {stats.demographics.byAge.map((a) => (
                <tr key={a.id}>
                  <td style={{ ...A4_TD_STYLE, textAlign: 'left', paddingLeft: 8 }}>{a.label}</td>
                  <td style={{ ...A4_TD_STYLE, fontWeight: 700 }}>{fmt(a.count)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {stats.demographics.byTemple.length > 0 && (
            <div style={{ fontSize: '8.8pt', marginTop: 6, lineHeight: 1.5 }}>
              <strong>វត្តសំខាន់ៗ៖</strong>{' '}
              {stats.demographics.byTemple
                .slice(0, 4)
                .map((tm) => `${tm.label} (${fmt(tm.count)})`)
                .join(' • ')}
            </div>
          )}
        </div>
      </div>

      {/* Signature Footer */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: 26, paddingLeft: 16, paddingRight: 16 }}>
        <div style={{ textAlign: 'center', width: '44%' }}>
          <div style={{ fontWeight: 700 }}>បានឃើញ និងឯកភាព</div>
          <div style={{ fontFamily: DOC_FONTS.moul, fontSize: '9.8pt', marginTop: 2 }}>
            ព្រះនាយកសាលាពុទ្ធិកបឋមសិក្សា
          </div>
        </div>
        <div style={{ textAlign: 'center', width: '50%' }}>
          <div style={{ fontSize: '9.5pt' }}>{liveDates.lunarDateText}</div>
          <div style={{ fontSize: '9.5pt' }}>{liveDates.solarDatePlace}</div>
          <div style={{ fontFamily: DOC_FONTS.moul, fontSize: '9.8pt', marginTop: 3 }}>
            អ្នកធ្វើរបាយការណ៍
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Canonical 794px Portrait A4 Official Student List Paper (Multi-Page Auto-Paginated!)
 * Rendered directly whenever Admin clicks any KPI box or category pill.
 */
export function OfficialStudentStatsListDocument({
  id = 'printable-student-overall-stats',
  paperMeta,
  rows = [],
  gradeFilterLabel = 'គ្រប់ថ្នាក់',
  useKhmerNumerals = true,
  canEdit = false,
  isExportingPdf = false,
  onOpenEditStudent = null,
  onJumpToEnrollStudent = null
}) {
  const fmt = (v) => (useKhmerNumerals ? toKhmerDigits(v) : String(v ?? ''));
  const liveDates = getLiveTodayKhmerDates(new Date(), { useKhmerNumerals });
  const isPrevOnly = Boolean(paperMeta?.isPrevYearList);
  const showActionsCol = !isPrevOnly && !isExportingPdf && Boolean(onOpenEditStudent || onJumpToEnrollStudent);

  // Split rows cleanly across A4 pages so long lists (e.g. 56 students) print cleanly without overflowing
  const pages = useMemo(() => {
    if (rows.length === 0) return [{ rows: [], startIdx: 0 }];
    const FIRST_PAGE_MAX = 23;
    const NEXT_PAGE_MAX = 29;
    const out = [];
    let cursor = 0;
    while (cursor < rows.length) {
      const cap = out.length === 0 ? FIRST_PAGE_MAX : NEXT_PAGE_MAX;
      out.push({ rows: rows.slice(cursor, cursor + cap), startIdx: cursor });
      cursor += cap;
    }
    return out;
  }, [rows]);

  return (
    <div
      id={id}
      data-multi-page-admin-report="true"
      data-orientation="portrait"
      style={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 18,
        width: '100%'
      }}
    >
      {pages.map((pg, pageIdx) => {
        const isFirst = pageIdx === 0;
        const isLast = pageIdx === pages.length - 1;
        return (
          <div
            key={`stats-list-pg-${pageIdx}`}
            className="admin-a4-page-sheet"
            data-orientation="portrait"
            style={{
              width: '794px',
              minWidth: '794px',
              maxWidth: '794px',
              minHeight: '1123px',
              background: '#ffffff',
              color: '#000000',
              padding: '36px 42px 40px',
              boxSizing: 'border-box',
              boxShadow: '0 10px 28px rgba(15, 23, 42, 0.16), 0 0 0 1px rgba(0, 0, 0, 0.06)',
              borderRadius: 2,
              fontFamily: DOC_FONTS.body,
              fontSize: '10pt',
              lineHeight: 1.58,
              position: 'relative',
              margin: '0 auto',
              pageBreakAfter: isLast ? 'auto' : 'always',
              breakAfter: isLast ? 'auto' : 'page'
            }}
          >
            {isFirst && (
              <>
                <div style={{ textAlign: 'center', marginBottom: 10 }}>
                  <div style={{ fontFamily: DOC_FONTS.moul, fontSize: '11.2pt', lineHeight: 1.8 }}>
                    ព្រះរាជាណាចក្រកម្ពុជា
                  </div>
                  <div style={{ fontFamily: DOC_FONTS.moul, fontSize: '10.2pt', lineHeight: 1.75 }}>
                    ជាតិ សាសនា ព្រះមហាក្សត្រ
                  </div>
                  <div style={{ fontSize: '9.2pt', letterSpacing: '3px', marginTop: 1 }}>••••••</div>
                </div>

                <div style={{ textAlign: 'center', marginBottom: 12 }}>
                  <div style={{ fontFamily: DOC_FONTS.moul, fontSize: '11pt', lineHeight: 1.8 }}>
                    {paperMeta?.title || 'បញ្ជីឈ្មោះសមណសិស្ស'}
                  </div>
                  <div style={{ fontSize: '9.8pt', fontWeight: 700, marginTop: 1 }}>
                    សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម
                    {gradeFilterLabel && gradeFilterLabel !== 'គ្រប់ថ្នាក់' ? ` • ${gradeFilterLabel}` : ''}
                  </div>
                </div>
              </>
            )}

            {!isFirst && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '9pt', color: '#334155', marginBottom: 8 }}>
                <span>{paperMeta?.title}</span>
                <span>ទំព័រ {fmt(pageIdx + 1)} / {fmt(pages.length)}</span>
              </div>
            )}

            <table style={A4_TBL_STYLE}>
              <thead>
                <tr>
                  <th style={{ ...A4_TH_STYLE, width: '6%' }}>ល.រ</th>
                  <th style={{ ...A4_TH_STYLE, width: '23%' }}>គោត្តនាម-នាម</th>
                  <th style={{ ...A4_TH_STYLE, width: '13%' }}>{isPrevOnly ? 'ថ្នាក់ឆ្នាំមុន' : 'ថ្នាក់'}</th>
                  <th style={{ ...A4_TH_STYLE, width: '10%' }}>ID សម្គាល់</th>
                  <th style={{ ...A4_TH_STYLE, width: '21%' }}>ស្ថានភាព / កំណត់សម្គាល់</th>
                  <th style={{ ...A4_TH_STYLE, width: '13%' }}>រាជធានី/ខេត្ត</th>
                  <th style={{ ...A4_TH_STYLE, width: '14%' }}>លេខទូរស័ព្ទ</th>
                  {showActionsCol && (
                    <th className="no-print" style={{ ...A4_TH_STYLE, width: '8%', fontSize: '8.4pt' }}>
                      សកម្មភាព
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {pg.rows.length === 0 ? (
                  <tr>
                    <td colSpan={showActionsCol ? 8 : 7} style={{ ...A4_TD_STYLE, padding: '22px 10px', color: '#475569' }}>
                      {paperMeta?.id === 'notYetEnrolled'
                        ? 'សមណសិស្សឆ្នាំមុនទាំងអស់បានមកចុះឈ្មោះគ្រប់អស់ហើយ។'
                        : '— មិនមានឈ្មោះសមណសិស្សក្នុងក្រុមនេះទេ —'}
                    </td>
                  </tr>
                ) : (
                  pg.rows.map((stu, i) => {
                    const rowNo = pg.startIdx + i + 1;
                    const gLabel = isPrevOnly ? stu.__prevGradeShort || stu.__gradeShort : stu.__gradeShort;
                    const cleanTel = toArabicDigits(String(stu.guardianPhone || '')).replace(/[^0-9+]/g, '');
                    return (
                      <tr key={`${paperMeta?.id}-${stu.id || stu.name}-${rowNo}`}>
                        <td style={A4_TD_STYLE}>{fmt(rowNo)}</td>
                        <td style={{ ...A4_TD_STYLE, textAlign: 'left', paddingLeft: 7, fontWeight: 700 }}>
                          {stu.name}
                        </td>
                        <td style={A4_TD_STYLE}>{gLabel || '—'}</td>
                        <td style={{ ...A4_TD_STYLE, fontFamily: 'monospace', fontSize: '9pt' }}>
                          {stu.studentId || '—'}
                        </td>
                        <td style={{ ...A4_TD_STYLE, textAlign: 'left', paddingLeft: 6, fontSize: '8.9pt' }}>
                          {buildStatsRowStatusNote(stu, paperMeta?.id)}
                        </td>
                        <td style={{ ...A4_TD_STYLE, fontSize: '9pt' }}>{stu.province || '—'}</td>
                        <td style={{ ...A4_TD_STYLE, fontSize: '9pt', whiteSpace: 'nowrap' }}>
                          {cleanTel ? (
                            <a href={`tel:${cleanTel}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                              {fmt(stu.guardianPhone)}
                            </a>
                          ) : (
                            '—'
                          )}
                        </td>
                        {showActionsCol && (
                          <td className="no-print" style={{ ...A4_TD_STYLE, padding: '2px 3px' }}>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                              {onJumpToEnrollStudent && (
                                <button
                                  type="button"
                                  onClick={() => onJumpToEnrollStudent(stu)}
                                  title="មើលក្រដាសពាក្យសុំចុះឈ្មោះ"
                                  style={{ width: 22, height: 22, borderRadius: 5, border: '1px solid #bae6fd', background: '#f0f9ff', color: '#0369a1', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 }}
                                >
                                  <FileText size={11} />
                                </button>
                              )}
                              {canEdit && onOpenEditStudent && (
                                <button
                                  type="button"
                                  onClick={() => onOpenEditStudent(stu, stu.__gradeKey)}
                                  title="កែព័ត៌មានសមណសិស្ស"
                                  style={{ width: 22, height: 22, borderRadius: 5, border: '1px solid #cbd5e1', background: '#ffffff', color: '#334155', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 }}
                                >
                                  <Edit3 size={11} />
                                </button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>

            {isLast && (
              <>
                <div style={{ marginTop: 10, fontWeight: 700, fontSize: '9.8pt' }}>
                  សរុបចំនួន៖ {fmt(rows.length)} អង្គ/នាក់
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: 22, paddingLeft: 16, paddingRight: 16 }}>
                  <div style={{ textAlign: 'center', width: '44%' }}>
                    <div style={{ fontWeight: 700 }}>បានឃើញ និងឯកភាព</div>
                    <div style={{ fontFamily: DOC_FONTS.moul, fontSize: '9.8pt', marginTop: 2 }}>
                      ព្រះនាយកសាលាពុទ្ធិកបឋមសិក្សា
                    </div>
                  </div>
                  <div style={{ textAlign: 'center', width: '50%' }}>
                    <div style={{ fontSize: '9.5pt' }}>{liveDates.lunarDateText}</div>
                    <div style={{ fontSize: '9.5pt' }}>{liveDates.solarDatePlace}</div>
                    <div style={{ fontFamily: DOC_FONTS.moul, fontSize: '9.8pt', marginTop: 3 }}>
                      អ្នកធ្វើរបាយការណ៍
                    </div>
                  </div>
                </div>
              </>
            )}

            {pages.length > 1 && (
              <div style={{ position: 'absolute', bottom: 16, right: 42, fontSize: '8.5pt', color: '#475569' }}>
                ទំព័រ {fmt(pageIdx + 1)} / {fmt(pages.length)}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/**
 * Interactive 1-Row Merged KPI Cards + Instant Official A4 Paper Viewer for «ស្ថិតិរួម» (/mp)
 */
export default function StudentOverallStatsPanel({
  stats,
  selectedPaper = 'summary',
  onSelectPaper = null,
  isMobile = false,
  canEdit = false,
  isExportingPdf = false,
  useKhmerNumerals = true,
  docId = 'printable-student-overall-stats',
  onOpenEditStudent = null,
  onJumpToEnrollStudent = null
}) {
  const fmt = (v) => (useKhmerNumerals ? toKhmerDigits(v) : String(v ?? ''));
  const t = stats.totals;
  const academicRange = `${fmt(stats.year)}-${fmt(stats.year + 1)}`;
  const prevAcademicRange = `${fmt(stats.prevYear)}-${fmt(stats.prevYear + 1)}`;

  const [internalPaper, setInternalPaper] = useState('summary');
  const activePaper = onSelectPaper ? selectedPaper : internalPaper;
  const setPaper = (next) => {
    if (onSelectPaper) onSelectPaper(next);
    else setInternalPaper(next);
  };

  const [gradeFilter, setGradeFilter] = useState('all');
  const [searchText, setSearchText] = useState('');

  const paperMeta = useMemo(
    () => getStatsPaperMeta(activePaper, stats, useKhmerNumerals),
    [activePaper, stats, useKhmerNumerals]
  );

  const filteredPaperRows = useMemo(() => {
    if (activePaper === 'summary') return [];
    const raw = stats.lists[activePaper] || [];
    const q = toArabicDigits(String(searchText || '').trim()).toLowerCase();
    const qCompact = q.replace(/\s+/g, '');
    return raw.filter((s) => {
      const gKey = paperMeta.isPrevYearList ? s.__prevGradeKey || s.__gradeKey : s.__gradeKey;
      if (gradeFilter !== 'all' && gKey !== gradeFilter) return false;
      if (!q) return true;
      const nm = String(s.name || '').toLowerCase();
      const sid = toArabicDigits(String(s.studentId || '')).toLowerCase();
      const phone = toArabicDigits(String(s.guardianPhone || '')).toLowerCase();
      const prov = String(s.province || '').toLowerCase();
      return (
        nm.includes(q) ||
        nm.replace(/\s+/g, '').includes(qCompact) ||
        (sid && sid.includes(qCompact)) ||
        (phone && phone.includes(qCompact)) ||
        prov.includes(q)
      );
    });
  }, [activePaper, stats.lists, paperMeta, gradeFilter, searchText]);

  const gradeFilterLabel =
    gradeFilter === 'all'
      ? 'គ្រប់ថ្នាក់'
      : STATS_GRADES.find((g) => g.id === gradeFilter)?.label || 'គ្រប់ថ្នាក់';

  const renderDeltaBadge = (diff) => {
    if (diff === null || diff === undefined) return null;
    if (diff > 0) {
      return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, fontSize: 10.5, fontWeight: 800, padding: '1px 5.5px', borderRadius: 999, background: '#dcfce7', color: '#15803d' }}>
          <TrendingUp size={10.5} /> +{fmt(diff)}
        </span>
      );
    }
    if (diff < 0) {
      return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, fontSize: 10.5, fontWeight: 800, padding: '1px 5.5px', borderRadius: 999, background: '#fee2e2', color: '#b91c1c' }}>
          <TrendingDown size={10.5} /> -{fmt(Math.abs(diff))}
        </span>
      );
    }
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, fontSize: 10.5, fontWeight: 800, padding: '1px 5.5px', borderRadius: 999, background: '#f1f5f9', color: '#475569' }}>
        <Minus size={10.5} /> ០
      </span>
    );
  };

  const renderMiniPill = (id, label, activeColor, activeBg) => {
    const active = activePaper === id;
    return (
      <button
        key={id}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setPaper(id);
        }}
        style={{
          padding: '2px 7px',
          borderRadius: 999,
          border: `1px solid ${active ? activeColor : '#cbd5e1'}`,
          background: active ? activeColor : activeBg || '#ffffff',
          color: active ? '#ffffff' : activeColor,
          fontSize: 10.4,
          fontWeight: 800,
          fontFamily: 'inherit',
          cursor: 'pointer',
          whiteSpace: 'nowrap'
        }}
      >
        {label}
      </button>
    );
  };

  // 5 Merged Boxes in 1 SINGLE ROW (PC: 5-col grid; Mobile: 1-row sleek horizontal swipe strip)
  const kpiCards = [
    {
      mainId: 'all',
      activeIds: ['all', 'newStudents', 'oldStudents'],
      title: 'សរុបឆ្នាំនេះ (ថ្មី/ចាស់)',
      value: `${fmt(t.currentTotal)} អង្គ`,
      badge: renderDeltaBadge(t.diffVsPrevActive),
      icon: <Users size={15} color="#0f766e" />,
      bg: 'linear-gradient(135deg, #f0fdfa 0%, #ffffff 100%)',
      border: '#5eead4',
      valueColor: '#0f172a',
      pills: [
        renderMiniPill('newStudents', `ថ្មី ${fmt(t.newCount)}`, '#047857', '#ecfdf5'),
        renderMiniPill('oldStudents', `ចាស់ ${fmt(t.oldCount)}`, '#0369a1', '#f0f9ff')
      ]
    },
    {
      mainId: stats.hasPrevYearComparison ? 'notYetEnrolled' : 'removedCurrent',
      activeIds: stats.hasPrevYearComparison ? ['notYetEnrolled', 'graduatedPrev'] : ['removedCurrent'],
      title: stats.hasPrevYearComparison ? `មិនទាន់ចុះឈ្មោះ (${fmt(stats.prevYear)})` : 'លុបឈ្មោះ / បោះបង់',
      value: `${fmt(stats.hasPrevYearComparison ? t.notYetEnrolledCount : t.currentRemoved)} អង្គ`,
      badge: null,
      icon: <Clock size={15} color="#d97706" />,
      bg: 'linear-gradient(135deg, #fffbeb 0%, #ffffff 100%)',
      border: '#fcd34d',
      valueColor: '#b45309',
      pills: stats.hasPrevYearComparison
        ? [renderMiniPill('graduatedPrev', `ចប់ទី៣ ${fmt(t.graduatedPrevCount)}`, '#475569', '#f8fafc')]
        : [renderMiniPill('removedCurrent', `សកម្ម ${fmt(t.currentActive)}`, '#b45309', '#fef3c7')]
    },
    {
      mainId: stats.hasPrevYearComparison ? 'prevRemovedReturned' : 'missingPhotos',
      activeIds: stats.hasPrevYearComparison
        ? ['prevRemovedReturned', 'prevRemovedStillOut']
        : ['missingPhotos', 'missingGuardian'],
      title: stats.hasPrevYearComparison ? 'ធ្លាប់លុបឈ្មោះ' : 'ឯកសារ & រូបភាពខ្វះ',
      value: stats.hasPrevYearComparison
        ? `${fmt(t.prevRemovedReturnedCount)} / ${fmt(t.prevRemovedAll)}`
        : `${fmt(stats.lists.missingPhotos.length)} អង្គ`,
      badge: null,
      icon: <RotateCcw size={15} color="#7c3aed" />,
      bg: 'linear-gradient(135deg, #f5f3ff 0%, #ffffff 100%)',
      border: '#c4b5fd',
      valueColor: '#6d28d9',
      pills: stats.hasPrevYearComparison
        ? [
            renderMiniPill('prevRemovedReturned', `ត្រឡប់ ${fmt(t.prevRemovedReturnedCount)}`, '#6d28d9', '#ede9fe'),
            renderMiniPill('prevRemovedStillOut', `មិនត្រឡប់ ${fmt(t.prevRemovedStillOutCount)}`, '#be123c', '#fff1f2')
          ]
        : [
            renderMiniPill('missingPhotos', `ខ្វះរូប ${fmt(t.missingPhoto4x6Count)}`, '#6d28d9', '#ede9fe'),
            renderMiniPill('missingGuardian', `ខ្វះអាណា ${fmt(t.missingGuardianCount)}`, '#b91c1c', '#fef2f2')
          ]
    },
    {
      mainId: 'unpaid',
      activeIds: ['unpaid', 'paid', 'missingPhotos'],
      title: 'បង់លុយ & ឯកសារ',
      value: `${fmt(t.paidCount)} / ${fmt(t.currentTotal)}`,
      badge: (
        <span style={{ fontSize: 10, fontWeight: 800, color: '#047857', background: '#dcfce7', padding: '1px 5.5px', borderRadius: 999 }}>
          {formatKhrAmount(t.totalCollectedKhr, useKhmerNumerals)} ៛
        </span>
      ),
      icon: <CheckSquare size={15} color="#059669" />,
      bg: 'linear-gradient(135deg, #f0fdf4 0%, #ffffff 100%)',
      border: '#86efac',
      valueColor: '#047857',
      pills: [
        renderMiniPill('unpaid', `មិនទាន់បង់ ${fmt(t.unpaidCount)}`, '#b45309', '#fffbeb'),
        renderMiniPill('paid', `បានបង់ ${fmt(t.paidCount)}`, '#047857', '#ecfdf5')
      ]
    },
    {
      mainId: 'pendingId',
      activeIds: ['pendingId', 'missingGuardian'],
      title: 'រង់ចាំ Test / ID',
      value: `${fmt(t.pendingIdCount)} អង្គ`,
      badge: null,
      icon: <Tag size={15} color="#2563eb" />,
      bg: 'linear-gradient(135deg, #eff6ff 0%, #ffffff 100%)',
      border: '#93c5fd',
      valueColor: '#1d4ed8',
      pills: [
        renderMiniPill('missingGuardian', `ខ្វះអាណា ${fmt(t.missingGuardianCount)}`, '#b91c1c', '#fef2f2'),
        renderMiniPill('missingPhotos', `ខ្វះឯកសារ ${fmt(stats.lists.missingPhotos.length)}`, '#0f766e', '#f0fdfa')
      ]
    }
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
      {/* SINGLE-ROW MERGED KPI CARDS (5 Boxes in 1 Row!) */}
      <div
        className="no-print"
        style={
          isMobile
            ? {
                display: 'flex',
                gap: 8,
                overflowX: 'auto',
                scrollbarWidth: 'none',
                paddingBottom: 2,
                WebkitOverflowScrolling: 'touch'
              }
            : {
                display: 'grid',
                gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
                gap: 9
              }
        }
      >
        {kpiCards.map((card) => {
          const isCardActive = card.activeIds.includes(activePaper);
          return (
            <div
              key={card.title}
              role="button"
              tabIndex={0}
              onClick={() => setPaper(card.mainId)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setPaper(card.mainId);
                }
              }}
              style={{
                minWidth: isMobile ? 168 : 0,
                flex: isMobile ? '0 0 auto' : undefined,
                padding: '9px 10px',
                borderRadius: 13,
                border: `${isCardActive ? '2px' : '1.5px'} solid ${isCardActive ? '#0f766e' : card.border}`,
                background: card.bg,
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 5,
                boxShadow: isCardActive ? '0 4px 12px rgba(15, 118, 110, 0.16)' : '0 1px 4px rgba(15, 23, 42, 0.04)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                <span style={{ fontSize: 11, fontWeight: 800, color: '#475569', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {card.title}
                </span>
                <span style={{ flexShrink: 0 }}>{card.icon}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                <span style={{ fontSize: isMobile ? 17 : 18.5, fontWeight: 900, color: card.valueColor, lineHeight: 1.15 }}>
                  {card.value}
                </span>
                {card.badge}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                {card.pills}
              </div>
            </div>
          );
        })}
      </div>

      {/* Compact Paper Bar: Summary Button + Active Paper Title + Search/Grade Filters */}
      <div
        className="no-print"
        style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: 13,
          padding: isMobile ? '8px 10px' : '8px 12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 8,
          boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setPaper('summary')}
            style={{
              height: 31,
              padding: '0 11px',
              borderRadius: 9,
              border: `1.5px solid ${activePaper === 'summary' ? '#0f766e' : '#cbd5e1'}`,
              background: activePaper === 'summary' ? '#0f766e' : '#f8fafc',
              color: activePaper === 'summary' ? '#ffffff' : '#1e293b',
              fontSize: 11.8,
              fontWeight: 800,
              fontFamily: 'inherit',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              cursor: 'pointer'
            }}
          >
            <BarChart3 size={13.5} /> ក្រដាសសង្ខេបស្ថិតិរួម
          </button>

          <span style={{ fontSize: 11.8, fontWeight: 800, color: '#0369a1', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <FileText size={13.5} />
            <span>
              កំពុងមើល៖ {paperMeta.short}
              {activePaper !== 'summary' ? ` (${fmt(filteredPaperRows.length)} អង្គ)` : ` • ${academicRange}`}
            </span>
          </span>

          {stats.hasPrevYearComparison && activePaper === 'summary' && (
            <span style={{ fontSize: 10.8, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0' }}>
              ធៀប {prevAcademicRange} ↔ {academicRange}
            </span>
          )}
        </div>

        {activePaper !== 'summary' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', width: isMobile ? 165 : 200 }}>
              <Search size={13} color="#64748b" style={{ position: 'absolute', left: 9, top: 9, pointerEvents: 'none' }} />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="ស្វែងរកឈ្មោះ ID ខេត្ត..."
                style={{
                  width: '100%',
                  height: 31,
                  padding: '0 8px 0 27px',
                  borderRadius: 8,
                  border: '1px solid #cbd5e1',
                  fontSize: 11.8,
                  fontFamily: 'inherit',
                  boxSizing: 'border-box',
                  outline: 'none'
                }}
              />
            </div>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {[{ id: 'all', label: 'គ្រប់ថ្នាក់' }, ...STATS_GRADES.map((g) => ({ id: g.id, label: g.short }))].map((g) => {
                const active = gradeFilter === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGradeFilter(g.id)}
                    style={{
                      padding: '3.5px 8px',
                      borderRadius: 999,
                      border: `1px solid ${active ? '#0284c7' : '#cbd5e1'}`,
                      background: active ? '#e0f2fe' : '#f8fafc',
                      color: active ? '#0369a1' : '#334155',
                      fontSize: 11.2,
                      fontWeight: 800,
                      fontFamily: 'inherit',
                      cursor: 'pointer'
                    }}
                  >
                    {g.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* LIVE OFFICIAL A4 PAPER DISPLAY (Summary Report OR Any Clicked Box's Student List Paper!) */}
      <A4SheetScaler key={`stats-paper-${stats.year}-${activePaper}-${gradeFilter}`} orientation="portrait">
        {activePaper === 'summary' ? (
          <OfficialStudentOverallStatsDocument id={docId} stats={stats} useKhmerNumerals={useKhmerNumerals} />
        ) : (
          <OfficialStudentStatsListDocument
            id={docId}
            paperMeta={paperMeta}
            rows={filteredPaperRows}
            gradeFilterLabel={gradeFilterLabel}
            useKhmerNumerals={useKhmerNumerals}
            canEdit={canEdit}
            isExportingPdf={isExportingPdf}
            onOpenEditStudent={onOpenEditStudent}
            onJumpToEnrollStudent={onJumpToEnrollStudent}
          />
        )}
      </A4SheetScaler>
    </div>
  );
}
