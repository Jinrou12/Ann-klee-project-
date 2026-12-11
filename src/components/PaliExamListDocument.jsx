import React from 'react';
import { PALI_EXAM_LIST } from '../utils/paliExamData';
import { toKhmerDigits } from '../utils/khmerNumerals';

const th = { padding: '3px 2px', textAlign: 'center', fontWeight: 700, fontSize: 12 };
const td = { padding: '3px 4px', fontSize: 12, textAlign: 'center' };
const tdLeft = { ...td, textAlign: 'left' };

/**
 * A4 portrait official list: បេក្ខសមណៈ-បេក្ខជនប្រឡងបាលីរង (ក្រុងកំពង់ចាម ២០២៦-២០២៧)
 * Uses .admin-a4-page-sheet so hairline-table / font / white-paper CSS guards apply.
 */
export default function PaliExamListDocument({ id = 'printable-pali-exam-list' }) {
  return (
    <div
      id={id}
      className="admin-a4-page-sheet printable-document"
      style={{
        width: 794,
        minHeight: 1123,
        boxSizing: 'border-box',
        padding: '40px 48px',
        background: '#ffffff',
        color: '#000000',
        fontFamily: 'var(--font-content)',
        fontSynthesis: 'weight style'
      }}
    >
      <div style={{ textAlign: 'center', lineHeight: 1.7 }}>
        <div className="font-moul" style={{ fontSize: 14 }}>ព្រះរាជាណាចក្រកម្ពុជា</div>
        <div className="font-moul" style={{ fontSize: 13 }}>ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
      </div>
      <div style={{ fontSize: 12.5, lineHeight: 1.7, marginTop: 2 }}>
        <div className="font-moul">ក្រសួងធម្មការនិងសាសនា</div>
        <div className="font-moul">មន្ទីរធម្មការនិងសាសនា</div>
        <div className="font-moul">ខេត្តកំពង់ចាម</div>
      </div>
      <div style={{ textAlign: 'center', marginTop: 8, lineHeight: 1.8 }}>
        <div className="font-moul" style={{ fontSize: 13.5 }}>
          បញ្ជីឈ្មោះបេក្ខសមណៈ-បេក្ខជនប្រឡងវិញ្ញាបនបត្រពុទ្ធិកបឋមសិក្សា (បាលីរង)
        </div>
        <div className="font-moul" style={{ fontSize: 13 }}>សម្រាប់ឆ្នាំសិក្សា ២០២៦ - ២០២៧</div>
        <div className="font-moul" style={{ fontSize: 13 }}>ក្រុងកំពង់ចាម</div>
      </div>

      <table style={{ width: '100%', marginTop: 10, tableLayout: 'fixed' }}>
        <colgroup>
          <col style={{ width: '5%' }} />
          <col style={{ width: '17%' }} />
          <col style={{ width: '9%' }} />
          <col style={{ width: '5%' }} />
          <col style={{ width: '8%' }} />
          <col style={{ width: '6%' }} />
          <col style={{ width: '11%' }} />
          <col style={{ width: '11%' }} />
          <col style={{ width: '9%' }} />
          <col style={{ width: '19%' }} />
        </colgroup>
        <thead>
          <tr>
            <th rowSpan={2} style={th}>ល.រ</th>
            <th rowSpan={2} style={th}>គោត្តនាម-នាម</th>
            <th rowSpan={2} style={th}>ភេទ</th>
            <th colSpan={3} style={th}>ថ្ងៃខែឆ្នាំកំណើត</th>
            <th colSpan={3} style={th}>ទីកន្លែងកំណើត</th>
            <th rowSpan={2} style={th}>គ្រឹស្ថានសិក្សា</th>
          </tr>
          <tr>
            <th style={th}>ថ្ងៃ</th>
            <th style={th}>ខែ</th>
            <th style={th}>ឆ្នាំ</th>
            <th style={th}>ឃុំ/សង្កាត់</th>
            <th style={th}>ស្រុក/ក្រុង</th>
            <th style={th}>ខេត្ត</th>
          </tr>
        </thead>
        <tbody>
          {PALI_EXAM_LIST.map((p) => (
            <tr key={p.no}>
              <td style={td}>{toKhmerDigits(p.no)}</td>
              <td style={tdLeft}>{p.name}</td>
              <td style={td}>{p.gender}</td>
              <td style={td}>{toKhmerDigits(p.day)}</td>
              <td style={td}>{p.month}</td>
              <td style={td}>{toKhmerDigits(p.year)}</td>
              <td style={td}>{p.commune}</td>
              <td style={td}>{p.district}</td>
              <td style={td}>{p.province}</td>
              <td style={td}>{p.school}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 14, fontSize: 12, lineHeight: 1.8 }}>
        <div style={{ textAlign: 'center' }}>
          <div className="font-moul">បានឃើញ និងឯកភាព</div>
          <div>ថ្ងៃចន្ទ ៩រោច ខែភទ្របទ ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០</div>
          <div>ធ្វើនៅថ្ងៃទី៥ ខែតុលា ឆ្នាំ២០២៦</div>
          <div className="font-moul">ព្រះគ្រូអនុគណក្រុងកំពង់ចាម</div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div>ថ្ងៃចន្ទ ៩រោច ខែភទ្របទ ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០</div>
          <div>ធ្វើនៅថ្ងៃទី៥ ខែតុលា ឆ្នាំ២០២៦</div>
          <div className="font-moul">អ្នកធ្វើតារាង</div>
        </div>
      </div>
    </div>
  );
}
