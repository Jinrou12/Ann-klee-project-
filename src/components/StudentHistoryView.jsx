import React, { useState, useMemo, useCallback, useRef } from 'react';
import * as XLSX from 'xlsx';
import {
  History,
  Plus,
  Edit3,
  Trash2,
  FileText,
  FileSpreadsheet,
  Printer,
  Upload,
  ArrowLeft,
  Save,
  X,
  RotateCcw,
  Search,
  Phone,
  BookOpen
} from 'lucide-react';
import A4SheetScaler, { PrintMarginFrame } from './A4SheetScaler';
import OfficialSchoolHistoryDocument from './OfficialSchoolHistoryDocument';
import TelegramSendMenu from './TelegramSendMenu';
import { INITIAL_STUDENT_PROFILES_2026 } from '../utils/studentHistoryData';
import { buildSchoolHistoryModel } from '../utils/schoolHistoryBuilder';
import { toKhmerDigits } from '../utils/khmerNumerals';
import { exportGenericAdminDocToWord, exportSchoolHistoryToWord } from '../utils/wordExporter';
import { exportMultiSheetAdminExcel, exportSchoolHistoryToExcel } from '../utils/excelExporter';
import { exportElementToPdf } from '../utils/pdfExporter';

const SIEMREAP_FONT = "'Khmer OS Siemreap', 'Siemreap', 'Battambang', sans-serif";
const MOUL_FONT = "'Khmer OS Muol Light', 'Khmer OS Moul Light', 'Khmer OS Muol', 'Moul', serif";

const GRADE_TABS = [
  { id: 'k', label: 'ថ្នាក់មត្តេយ្យ', short: 'មត្តេយ្យ' },
  { id: 'g1', label: 'ថ្នាក់ទី១', short: 'ទី១' },
  { id: 'g2', label: 'ថ្នាក់ទី២', short: 'ទី២' },
  { id: 'g3', label: 'ថ្នាក់ទី៣', short: 'ទី៣' },
  { id: 'school_history', label: 'ប្រវត្តិសង្ខេបសាលា', short: 'ប្រវត្តិសាលា' }
];

function getStudentHistoryStorageKey(year = '2026') {
  const y = String(year || '2026').replace(/[^0-9]/g, '') || '2026';
  return `student-history-profiles-${y}`;
}

const thStyle = {
  fontFamily: MOUL_FONT,
  fontWeight: 400,
  fontSize: 11.2,
  lineHeight: 1.45,
  textAlign: 'center',
  verticalAlign: 'middle',
  padding: '5px 3px',
  color: '#000000',
  background: '#ffffff'
};

const thSubStyle = {
  ...thStyle,
  fontFamily: SIEMREAP_FONT,
  fontWeight: 700,
  fontSize: 11.2,
  padding: '4px 3px'
};

const tdStyle = {
  fontFamily: SIEMREAP_FONT,
  fontWeight: 400,
  fontSize: 11.6,
  lineHeight: 1.42,
  verticalAlign: 'middle',
  padding: '3.5px 4px',
  color: '#000000',
  background: '#ffffff'
};

function OfficialStudentProfilesDoc({ id, gradeLabel, academicYearRange, rows, useKhmerNumerals, canEdit, editMode, onClickRow }) {
  const fmt = (v) => (useKhmerNumerals ? toKhmerDigits(v) : String(v ?? ''));
  const newCount = rows.filter((r) => r.status === 'ថ្មី').length;
  const oldCount = rows.length - newCount;

  return (
    <div id={id} className="printable-document printable-document-landscape" data-orientation="landscape" style={{ background: '#ffffff', color: '#000000' }}>
      <PrintMarginFrame isLandscape>
        <div style={{ textAlign: 'center', marginBottom: 10 }}>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.5 }}>
            ប្រវត្តិរូបសមណសិស្ស {gradeLabel} ឆ្នាំសិក្សា {academicYearRange}
          </div>
          <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 12, marginTop: 2 }}>
            សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម
          </div>
        </div>

        <table className="official-grid" style={{ width: '100%', tableLayout: 'fixed' }}>
          <colgroup>
            <col style={{ width: '4%' }} />
            <col style={{ width: '14.5%' }} />
            <col style={{ width: '6.5%' }} />
            <col style={{ width: '5.5%' }} />
            <col style={{ width: '9.5%' }} />
            <col style={{ width: '4.5%' }} />
            <col style={{ width: '11%' }} />
            <col style={{ width: '10.5%' }} />
            <col style={{ width: '10.5%' }} />
            <col style={{ width: '10.5%' }} />
            <col style={{ width: '13%' }} />
          </colgroup>
          <thead>
            <tr>
              <th rowSpan={2} style={thStyle}>ល.រ</th>
              <th rowSpan={2} style={thStyle}>គោត្តនាម-នាម</th>
              <th rowSpan={2} style={thStyle}>ភេទ</th>
              <th rowSpan={2} style={thStyle}>សិស្ស</th>
              <th rowSpan={2} style={thStyle}>ថ្ងៃខែឆ្នាំកំណើត</th>
              <th rowSpan={2} style={thStyle}>អាយុ</th>
              <th colSpan={4} style={thStyle}>ទីកន្លែងកំណើត</th>
              <th rowSpan={2} style={thStyle}>លេខទូរស័ព្ទអាណាព្យាបាល</th>
            </tr>
            <tr>
              <th style={thSubStyle}>ភូមិ</th>
              <th style={thSubStyle}>ឃុំ/សង្កាត់</th>
              <th style={thSubStyle}>ស្រុក/ខណ្ឌ</th>
              <th style={thSubStyle}>រាជធានី/ខេត្ត</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, idx) => {
              const interactive = Boolean(canEdit && editMode && onClickRow);
              return (
                <tr key={r.id} onClick={interactive ? () => onClickRow(r) : undefined} style={interactive ? { cursor: 'pointer' } : undefined}>
                  <td style={{ ...tdStyle, textAlign: 'center' }}>{fmt(idx + 1)}</td>
                  <td style={{ ...tdStyle, textAlign: 'left' }}>{r.name}</td>
                  <td style={{ ...tdStyle, textAlign: 'center' }}>{r.gender}</td>
                  <td style={{ ...tdStyle, textAlign: 'center' }}>{r.status}</td>
                  <td style={{ ...tdStyle, textAlign: 'center' }}>{fmt(r.dob)}</td>
                  <td style={{ ...tdStyle, textAlign: 'center' }}>{fmt(r.age)}</td>
                  <td style={{ ...tdStyle, textAlign: 'center' }}>{r.village}</td>
                  <td style={{ ...tdStyle, textAlign: 'center' }}>{r.commune}</td>
                  <td style={{ ...tdStyle, textAlign: 'center' }}>{r.district}</td>
                  <td style={{ ...tdStyle, textAlign: 'center' }}>{r.province}</td>
                  <td style={{ ...tdStyle, textAlign: 'center' }}>{fmt(r.guardianPhone)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div style={{ marginTop: 8, fontFamily: SIEMREAP_FONT, fontSize: 12 }}>
          សរុបសមណសិស្ស{gradeLabel}៖ <strong>{fmt(rows.length)} អង្គ/នាក់</strong> (សិស្សថ្មី <strong>{fmt(newCount)}</strong> • សិស្សចាស់ <strong>{fmt(oldCount)}</strong>)
        </div>
      </PrintMarginFrame>
    </div>
  );
}

const inputStyle = { width: '100%', height: 36, padding: '0 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, fontFamily: 'inherit', boxSizing: 'border-box', background: '#ffffff', color: '#0f172a' };
const labelStyle = { display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 4 };

export default function StudentHistoryView({
  activeYear = '2026',
  adminReports = {},
  studentMaster = [],
  useKhmerNumerals = true,
  isMobile = false,
  mobilePreviewA4 = false,
  canEdit = true,
  canDownloadPdf = true,
  canExportOffice = true,
  onPrint,
  onUpdateAdminReport,
  onResetSynthesizedReport,
  onBackToMain
}) {
  const [subTab, setSubTab] = useState('k'); // 'k' | 'g1' | 'g2' | 'g3' | 'school_history'
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'ថ្មី' | 'ចាស់'
  const [editMode, setEditMode] = useState(false);
  const [rowModal, setRowModal] = useState(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const fileInputRef = useRef(null);
  const toastRef = useRef(null);

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    if (toastRef.current) clearTimeout(toastRef.current);
    toastRef.current = setTimeout(() => setToastMsg(''), 2600);
  }, []);

  const yNum = parseInt(String(activeYear || '2026'), 10) || 2026;
  const fmtNum = (n) => (useKhmerNumerals ? toKhmerDigits(n) : String(n));
  const academicYearRange = `${fmtNum(yNum)}-${fmtNum(yNum + 1)}`;

  const storageKey = getStudentHistoryStorageKey(activeYear);
  const rawSaved = adminReports?.[storageKey] || null;
  const hasCustomOverride = Boolean(rawSaved && typeof rawSaved === 'object');

  const gradesData = useMemo(() => {
    const def = String(yNum) === '2026' ? INITIAL_STUDENT_PROFILES_2026 : { k: [], g1: [], g2: [], g3: [] };
    return {
      k: Array.isArray(rawSaved?.k) ? rawSaved.k : def.k,
      g1: Array.isArray(rawSaved?.g1) ? rawSaved.g1 : def.g1,
      g2: Array.isArray(rawSaved?.g2) ? rawSaved.g2 : def.g2,
      g3: Array.isArray(rawSaved?.g3) ? rawSaved.g3 : def.g3
    };
  }, [rawSaved, yNum]);

  const schoolHistoryModel = useMemo(
    () => buildSchoolHistoryModel({ year: activeYear, adminReports, studentMaster, useKhmerNumerals }),
    [activeYear, adminReports, studentMaster, useKhmerNumerals]
  );

  const totalAllGrades = gradesData.k.length + gradesData.g1.length + gradesData.g2.length + gradesData.g3.length;
  const isGradeTab = subTab !== 'school_history';
  const activeRows = useMemo(
    () => (isGradeTab ? gradesData[subTab] || [] : []),
    [isGradeTab, gradesData, subTab]
  );
  const activeGradeLabel = GRADE_TABS.find((t) => t.id === subTab)?.label || '';

  const filteredRows = useMemo(() => {
    const q = String(searchQuery || '').trim().toLowerCase();
    return activeRows.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        String(r.name || '').toLowerCase().includes(q) ||
        String(r.village || '').toLowerCase().includes(q) ||
        String(r.commune || '').toLowerCase().includes(q) ||
        String(r.province || '').toLowerCase().includes(q) ||
        String(r.guardianPhone || '').toLowerCase().includes(q)
      );
    });
  }, [activeRows, searchQuery, statusFilter]);

  const commitGrades = useCallback(
    (nextGrades, msg) => {
      if (typeof onUpdateAdminReport !== 'function') return;
      onUpdateAdminReport(storageKey, { id: `admin-${storageKey}`, studentProfilesV1: true, ...nextGrades });
      if (msg) showToast(msg);
    },
    [onUpdateAdminReport, storageKey, showToast]
  );

  const handleSaveRow = () => {
    if (!rowModal) return;
    const name = String(rowModal.form.name || '').trim();
    if (!name) {
      alert('សូមបញ្ចូលគោត្តនាម-នាមសមណសិស្ស!');
      return;
    }
    const gKey = rowModal.gradeKey;
    const list = [...(gradesData[gKey] || [])];
    const clean = { ...rowModal.form, name };
    if (rowModal.isNew) list.push(clean);
    else {
      const idx = list.findIndex((r) => r.id === clean.id);
      if (idx >= 0) list[idx] = clean;
      else list.push(clean);
    }
    commitGrades({ ...gradesData, [gKey]: list }, rowModal.isNew ? 'បានបន្ថែមប្រវត្តិរូបសមណសិស្ស' : 'បានរក្សាទុកប្រវត្តិរូប');
    setRowModal(null);
  };

  const handleDeleteRow = (row) => {
    if (!window.confirm(`លុបប្រវត្តិរូប «${row.name}»?`)) return;
    commitGrades(
      { ...gradesData, [subTab]: activeRows.filter((r) => r.id !== row.id) },
      `បានលុប «${row.name}»`
    );
    if (rowModal?.form?.id === row.id) setRowModal(null);
  };

  const handleImportExcel = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const next = { ...gradesData };
      const mapSheets = [
        [/មត្តេយ្យ/, 'k'],
        [/ទី១|ទី ១|1/, 'g1'],
        [/ទី២|ទី ២|2/, 'g2'],
        [/ទី៣|ទី ៣|3/, 'g3']
      ];
      let importedTotal = 0;
      for (const sName of wb.SheetNames) {
        const hit = mapSheets.find(([re]) => re.test(sName));
        if (!hit) continue;
        const gKey = hit[1];
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[sName], { header: 1, defval: '', raw: true });
        const list = [];
        for (let i = 2; i < rows.length; i++) {
          const r = rows[i] || [];
          const name = String(r[1] || '').trim();
          if (!name || name.includes('គោត្តនាម')) continue;
          let dob = String(r[4] || '').trim();
          if (typeof r[4] === 'number' && r[4] > 20000) {
            const d = XLSX.SSF.parse_date_code(r[4]);
            if (d) dob = `${String(d.d).padStart(2, '0')}/${String(d.m).padStart(2, '0')}/${d.y}`;
          }
          const rawPhone = String(r[10] || '').replace(/[^0-9]/g, '');
          list.push({
            id: `prof-${gKey}-imp-${list.length + 1}`,
            name,
            gender: String(r[2] || 'បព្វជិត').trim(),
            status: String(r[3] || '').trim() === 'ចាស' ? 'ចាស់' : (String(r[3] || 'ថ្មី').trim() || 'ថ្មី'),
            dob,
            age: String(r[5] || '').trim(),
            village: String(r[6] || '').trim(),
            commune: String(r[7] || '').trim(),
            district: String(r[8] || '').trim(),
            province: String(r[9] || '').trim(),
            guardianPhone: /^[1-9]\d{7,9}$/.test(rawPhone) ? `0${rawPhone}` : rawPhone
          });
        }
        if (list.length > 0) {
          next[gKey] = list;
          importedTotal += list.length;
        }
      }
      if (importedTotal === 0) throw new Error('រកមិនឃើញទិន្នន័យប្រវត្តិរូបសមណសិស្សក្នុងឯកសារ Excel នេះទេ!');
      commitGrades(next, `បាន Import ប្រវត្តិរូបសមណសិស្ស ${fmtNum(importedTotal)} អង្គ/នាក់`);
    } catch (err) {
      alert(err?.message || 'មិនអាច Import ឯកសារ Excel បានទេ');
    }
  };

  const docId = isGradeTab ? 'printable-student-profiles-document' : 'printable-school-history-clone';
  const offId = isGradeTab ? 'offscreen-student-profiles-document' : 'offscreen-school-history-clone';

  const handleDownloadPdf = async () => {
    const el = document.getElementById(docId) || document.getElementById(offId);
    if (!el) return;
    setIsExportingPdf(true);
    try {
      await exportElementToPdf(
        el,
        isGradeTab ? `ប្រវត្តិរូបសមណសិស្ស_${activeGradeLabel}_${activeYear}.pdf` : `ប្រវត្តិសង្ខេបសាលា_${activeYear}.pdf`,
        { isMobile }
      );
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadWord = async () => {
    if (!isGradeTab) {
      await exportSchoolHistoryToWord(schoolHistoryModel, { mobileWysiwyg: isMobile });
      return;
    }
    await exportGenericAdminDocToWord({
      fileName: `ប្រវត្តិរូបសមណសិស្ស_${activeGradeLabel}_${activeYear}.docx`,
      orientation: 'landscape',
      centeredKingdomHeader: false,
      hideRoyalHeader: true,
      mobileWysiwyg: isMobile,
      titleLines: [`ប្រវត្តិរូបសមណសិស្ស ${activeGradeLabel} ឆ្នាំសិក្សា ${academicYearRange}`],
      table: {
        colPercents: [4, 15, 6.5, 5.5, 9.5, 4.5, 11, 10.5, 10.5, 10.5, 12.5],
        headers: ['ល.រ', 'គោត្តនាម-នាម', 'ភេទ', 'សិស្ស', 'ថ្ងៃកំណើត', 'អាយុ', 'ភូមិ', 'ឃុំ/សង្កាត់', 'ស្រុក/ខណ្ឌ', 'ខេត្ត', 'ទូរស័ព្ទអាណាព្យាបាល'],
        rows: activeRows.map((r, i) => [
          { text: fmtNum(i + 1), align: 'center' },
          { text: r.name, align: 'left' },
          { text: r.gender, align: 'center' },
          { text: r.status, align: 'center' },
          { text: fmtNum(r.dob), align: 'center' },
          { text: fmtNum(r.age), align: 'center' },
          { text: r.village, align: 'center' },
          { text: r.commune, align: 'center' },
          { text: r.district, align: 'center' },
          { text: r.province, align: 'center' },
          { text: fmtNum(r.guardianPhone), align: 'center' }
        ])
      }
    });
  };

  const handleDownloadExcel = async () => {
    if (!isGradeTab) {
      await exportSchoolHistoryToExcel(schoolHistoryModel, { mobileWysiwyg: isMobile });
      return;
    }
    const sheets = [
      ['k', 'មត្តេយ្យ'],
      ['g1', 'ថ្នាក់ទី១'],
      ['g2', 'ថ្នាក់ទី២'],
      ['g3', 'ថ្នាក់ទី៣']
    ].map(([gKey, label]) => ({
      sheetName: label,
      orientation: 'landscape',
      titleLines: [`ប្រវត្តិរូបសមណសិស្ស ${label} ឆ្នាំសិក្សា ${academicYearRange}`],
      colWidths: [6, 20, 9, 8, 13, 7, 15, 14, 14, 14, 17],
      headers: ['ល.រ', 'គោត្តនាម-នាម', 'ភេទ', 'សិស្ស', 'ថ្ងៃខែឆ្នាំកំណើត', 'អាយុ', 'ភូមិ', 'ឃុំ/សង្កាត់', 'ស្រុក/ខណ្ឌ', 'រាជធានី/ខេត្ត', 'ទូរស័ព្ទអាណាព្យាបាល'],
      colAligns: ['center', 'left', 'center', 'center', 'center', 'center', 'center', 'center', 'center', 'center', 'center'],
      rows: (gradesData[gKey] || []).map((r, i) => [
        fmtNum(i + 1),
        r.name,
        r.gender,
        r.status,
        fmtNum(r.dob),
        fmtNum(r.age),
        r.village,
        r.commune,
        r.district,
        r.province,
        fmtNum(r.guardianPhone)
      ])
    }));
    await exportMultiSheetAdminExcel(sheets, `ប្រវត្តិរូបសមណសិស្ស៤ថ្នាក់_${activeYear}.xlsx`);
  };

  const showMobileCards = isMobile && !mobilePreviewA4;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 10 : 14 }}>
      <input ref={fileInputRef} type="file" accept=".xlsx,.xlsm,.xls" onChange={handleImportExcel} style={{ display: 'none' }} />

      {/* Top Toolbar */}
      <div className="no-print" style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 16, padding: isMobile ? '12px' : '16px 20px', boxShadow: '0 2px 10px rgba(15, 23, 42, 0.05)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, paddingBottom: 12, borderBottom: '1px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: isMobile ? 38 : 42, height: isMobile ? 38 : 42, borderRadius: 11, background: 'linear-gradient(135deg, #475569 0%, #334155 100%)', color: '#ffffff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <History size={isMobile ? 19 : 21} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: isMobile ? 15.5 : 18, fontWeight: 800, color: '#0f172a' }}>
                ប្រវត្តិរូបសមណសិស្ស ៤ ថ្នាក់ និងប្រវត្តិសាលា
              </h2>
              <div style={{ fontSize: isMobile ? 11.5 : 12.5, color: '#64748b', marginTop: 2 }}>
                ឆ្នាំសិក្សា {academicYearRange} • សរុបប្រវត្តិរូបសមណសិស្ស {fmtNum(totalAllGrades)} អង្គ/នាក់
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            {canEdit && hasCustomOverride && isGradeTab && (
              <button type="button" onClick={() => { if (window.confirm('ស្ដារប្រវត្តិរូបសមណសិស្សដើមវិញ?')) { if (onResetSynthesizedReport) onResetSynthesizedReport(storageKey); showToast('បានស្ដារទិន្នន័យដើម'); } }} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, height: 32, padding: '0 10px', borderRadius: 999, border: '1px solid #fed7aa', background: '#fff7ed', color: '#c2410c', fontSize: 12, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
                <RotateCcw size={13} /> ស្ដារដើម
              </button>
            )}
            {onBackToMain && (
              <button type="button" onClick={onBackToMain} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, height: 32, padding: '0 12px', borderRadius: 999, border: '1px solid #cbd5e1', background: '#f8fafc', color: '#334155', fontSize: 12.2, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
                <ArrowLeft size={14} /> <span>{isMobile ? 'ត្រឡប់' : 'ត្រឡប់ផ្ទាំងដើម'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Grade Tabs + School History Tab */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 11 }}>
          {GRADE_TABS.map((tab) => {
            const active = subTab === tab.id;
            const count = tab.id !== 'school_history' ? (gradesData[tab.id] || []).length : null;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => { setSubTab(tab.id); setSearchQuery(''); setStatusFilter('all'); }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: isMobile ? '7px 10px' : '8px 13px',
                  borderRadius: 10,
                  border: `1.5px solid ${active ? '#334155' : '#cbd5e1'}`,
                  background: active ? 'linear-gradient(135deg, #475569 0%, #1e293b 100%)' : '#f8fafc',
                  color: active ? '#ffffff' : '#1e293b',
                  fontSize: isMobile ? 12 : 12.8,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: 'pointer'
                }}
              >
                {tab.id === 'school_history' && <BookOpen size={14} />}
                <span>{isMobile ? tab.short : tab.label}</span>
                {count !== null && (
                  <span style={{ fontSize: 11, padding: '1px 7px', borderRadius: 999, background: active ? 'rgba(255,255,255,0.22)' : '#e2e8f0' }}>
                    {fmtNum(count)}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginTop: 11, paddingTop: 11, borderTop: '1px dashed #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
            {canEdit && isGradeTab && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setRowModal({
                      gradeKey: subTab,
                      isNew: true,
                      form: { id: `prof-${subTab}-${Date.now()}`, name: '', gender: 'បព្វជិត', status: 'ថ្មី', dob: '', age: '', village: '', commune: '', district: '', province: 'កំពង់ចាម', guardianPhone: '' }
                    })
                  }
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#334155', border: 'none', color: '#ffffff', padding: '8px 12px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
                >
                  <Plus size={14} /> បន្ថែមប្រវត្តិសិស្ស
                </button>
                {!isMobile && (
                  <button
                    type="button"
                    onClick={() => setEditMode((v) => !v)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: editMode ? '#d97706' : '#f1f5f9', border: `1px solid ${editMode ? '#b45309' : '#cbd5e1'}`, color: editMode ? '#ffffff' : '#1e293b', padding: '8px 12px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
                  >
                    <Edit3 size={14} /> {editMode ? 'បិទរបៀបចុចកែ' : 'ចុចកែលើតារាង'}
                  </button>
                )}
                <button type="button" onClick={() => fileInputRef.current?.click()} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#f8fafc', border: '1px solid #cbd5e1', color: '#334155', padding: '8px 11px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
                  <Upload size={14} /> Import Excel
                </button>
              </>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
            {canExportOffice && (
              <>
                <button type="button" onClick={handleDownloadExcel} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#15803d', border: 'none', color: '#ffffff', padding: '8px 12px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
                  <FileSpreadsheet size={15} /> {isGradeTab && !isMobile ? 'Excel (4 Sheets)' : 'Excel'}
                </button>
                <button type="button" onClick={handleDownloadWord} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#1d4ed8', border: 'none', color: '#ffffff', padding: '8px 12px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
                  <FileText size={15} /> Word
                </button>
              </>
            )}
            {canDownloadPdf && (
              <>
                <button type="button" onClick={handleDownloadPdf} disabled={isExportingPdf} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)', border: 'none', color: '#ffffff', padding: '8px 12px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit', cursor: isExportingPdf ? 'wait' : 'pointer' }}>
                  <FileText size={15} /> {isExportingPdf ? 'កំពុងផលិត...' : 'PDF'}
                </button>
                <TelegramSendMenu onExportPdf={handleDownloadPdf} onExportWord={handleDownloadWord} onExportExcel={handleDownloadExcel} reportTitle={`ប្រវត្តិរូបសមណសិស្ស_${activeGradeLabel}`} buttonStyle={{ padding: '8px 11px', borderRadius: 8 }} />
                <button type="button" onClick={() => (typeof onPrint === 'function' ? onPrint() : window.print())} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#0f172a', border: 'none', color: '#ffffff', padding: '8px 12px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
                  <Printer size={15} /> Print
                </button>
              </>
            )}
          </div>
        </div>

        {/* Search & New/Old Filter Bar */}
        {isGradeTab && (
          <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: 340 }}>
              <Search size={14} color="#64748b" style={{ position: 'absolute', left: 10, top: 10, pointerEvents: 'none' }} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`ស្វែងរកឈ្មោះ ភូមិ ខេត្ត ឬលេខទូរស័ព្ទ...`}
                style={{ ...inputStyle, height: 34, paddingLeft: 30, fontSize: 12.5 }}
              />
            </div>
            {[{ id: 'all', label: 'ទាំងអស់' }, { id: 'ថ្មី', label: 'សិស្សថ្មី' }, { id: 'ចាស់', label: 'សិស្សចាស់' }].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                style={{
                  padding: '4px 10px',
                  borderRadius: 999,
                  border: `1px solid ${statusFilter === opt.id ? '#334155' : '#cbd5e1'}`,
                  background: statusFilter === opt.id ? '#334155' : '#f8fafc',
                  color: statusFilter === opt.id ? '#ffffff' : '#334155',
                  fontSize: 12,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: 'pointer'
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Content */}
      {!isGradeTab ? (
        <A4SheetScaler orientation="portrait">
          <OfficialSchoolHistoryDocument id={docId} historyModel={schoolHistoryModel} editMode={false} canEdit={false} isMobile={isMobile} />
        </A4SheetScaler>
      ) : showMobileCards ? (
        <>
          <div className="no-print" style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            {filteredRows.map((r, idx) => (
              <div key={r.id} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: '10px 11px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 11.5, fontWeight: 800, background: '#e2e8f0', color: '#1e293b', borderRadius: 6, padding: '1px 6px' }}>{fmtNum(idx + 1)}</span>
                      <strong style={{ fontSize: 14, color: '#0f172a' }}>{r.name}</strong>
                      <span style={{ fontSize: 10.8, fontWeight: 700, padding: '1px 7px', borderRadius: 999, background: r.status === 'ថ្មី' ? '#ecfdf5' : '#eff6ff', color: r.status === 'ថ្មី' ? '#047857' : '#1d4ed8' }}>{r.status}</span>
                    </div>
                    <div style={{ fontSize: 12, color: '#475569', marginTop: 4 }}>
                      កើត៖ {fmtNum(r.dob)} (អាយុ {fmtNum(r.age)})
                    </div>
                    <div style={{ fontSize: 11.8, color: '#64748b', marginTop: 2 }}>
                      {[r.village && `ភូមិ${r.village}`, r.commune, r.district, r.province].filter(Boolean).join(' • ')}
                    </div>
                    {r.guardianPhone && (
                      <a
                        href={`tel:${r.guardianPhone}`}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginTop: 5, fontSize: 12, fontWeight: 700, color: '#047857', textDecoration: 'none', background: '#ecfdf5', padding: '3px 8px', borderRadius: 999 }}
                      >
                        <Phone size={12} /> {fmtNum(r.guardianPhone)}
                      </a>
                    )}
                  </div>
                  {canEdit && (
                    <div style={{ display: 'flex', gap: 5 }}>
                      <button type="button" onClick={() => setRowModal({ gradeKey: subTab, isNew: false, form: { ...r } })} style={{ width: 29, height: 29, borderRadius: 8, border: '1px solid #cbd5e1', background: '#f8fafc', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Edit3 size={13} /></button>
                      <button type="button" onClick={() => handleDeleteRow(r)} style={{ width: 29, height: 29, borderRadius: 8, border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Trash2 size={13} /></button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
          <div className="offscreen-print-container" aria-hidden="true">
            <OfficialStudentProfilesDoc id={offId} gradeLabel={activeGradeLabel} academicYearRange={academicYearRange} rows={activeRows} useKhmerNumerals={useKhmerNumerals} />
          </div>
        </>
      ) : (
        <A4SheetScaler orientation="landscape">
          <OfficialStudentProfilesDoc
            id={docId}
            gradeLabel={activeGradeLabel}
            academicYearRange={academicYearRange}
            rows={searchQuery || statusFilter !== 'all' ? filteredRows : activeRows}
            useKhmerNumerals={useKhmerNumerals}
            canEdit={canEdit && !isExportingPdf}
            editMode={editMode && !isExportingPdf}
            onClickRow={(r) => setRowModal({ gradeKey: subTab, isNew: false, form: { ...r } })}
          />
        </A4SheetScaler>
      )}

      {/* Student Profile Modal */}
      {rowModal && (
        <div onClick={() => setRowModal(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.56)', zIndex: 1400, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: '100%', maxWidth: 540, maxHeight: '90vh', overflowY: 'auto', background: '#ffffff', borderRadius: 16, padding: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>{rowModal.isNew ? 'បន្ថែមប្រវត្តិរូបសមណសិស្ស' : 'កែប្រវត្តិរូបសមណសិស្ស'}</h3>
              <button type="button" onClick={() => setRowModal(null)} style={{ border: 'none', background: '#f1f5f9', borderRadius: 8, width: 30, height: 30, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><X size={16} /></button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 8 }}>
                <div><label style={labelStyle}>គោត្តនាម-នាម *</label><input type="text" value={rowModal.form.name || ''} onChange={(e) => setRowModal((p) => ({ ...p, form: { ...p.form, name: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ភេទ</label><select value={rowModal.form.gender || 'បព្វជិត'} onChange={(e) => setRowModal((p) => ({ ...p, form: { ...p.form, gender: e.target.value } }))} style={inputStyle}><option value="បព្វជិត">បព្វជិត</option><option value="ប្រុស">ប្រុស</option><option value="ស្រី">ស្រី</option></select></div>
                <div><label style={labelStyle}>សិស្ស</label><select value={rowModal.form.status || 'ថ្មី'} onChange={(e) => setRowModal((p) => ({ ...p, form: { ...p.form, status: e.target.value } }))} style={inputStyle}><option value="ថ្មី">ថ្មី</option><option value="ចាស់">ចាស់</option></select></div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.7fr 1.3fr', gap: 8 }}>
                <div><label style={labelStyle}>ថ្ងៃខែឆ្នាំកំណើត</label><input type="text" value={rowModal.form.dob || ''} onChange={(e) => setRowModal((p) => ({ ...p, form: { ...p.form, dob: e.target.value } }))} placeholder="dd/mm/yyyy" style={inputStyle} /></div>
                <div><label style={labelStyle}>អាយុ</label><input type="text" value={rowModal.form.age || ''} onChange={(e) => setRowModal((p) => ({ ...p, form: { ...p.form, age: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ទូរស័ព្ទអាណាព្យាបាល</label><input type="text" value={rowModal.form.guardianPhone || ''} onChange={(e) => setRowModal((p) => ({ ...p, form: { ...p.form, guardianPhone: e.target.value } }))} placeholder="097..." style={inputStyle} /></div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div><label style={labelStyle}>ភូមិ</label><input type="text" value={rowModal.form.village || ''} onChange={(e) => setRowModal((p) => ({ ...p, form: { ...p.form, village: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ឃុំ/សង្កាត់</label><input type="text" value={rowModal.form.commune || ''} onChange={(e) => setRowModal((p) => ({ ...p, form: { ...p.form, commune: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ស្រុក/ខណ្ឌ</label><input type="text" value={rowModal.form.district || ''} onChange={(e) => setRowModal((p) => ({ ...p, form: { ...p.form, district: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>រាជធានី/ខេត្ត</label><input type="text" value={rowModal.form.province || ''} onChange={(e) => setRowModal((p) => ({ ...p, form: { ...p.form, province: e.target.value } }))} style={inputStyle} /></div>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 16 }}>
              {!rowModal.isNew ? (
                <button type="button" onClick={() => handleDeleteRow(rowModal.form)} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '8px 12px', borderRadius: 9, border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', fontSize: 13, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}><Trash2 size={14} /> លុប</button>
              ) : <div />}
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" onClick={() => setRowModal(null)} style={{ padding: '8px 14px', borderRadius: 9, border: '1px solid #cbd5e1', background: '#f8fafc', fontSize: 13, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>បោះបង់</button>
                <button type="button" onClick={handleSaveRow} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '8px 16px', borderRadius: 9, border: 'none', background: '#334155', color: '#ffffff', fontSize: 13, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}><Save size={14} /> រក្សាទុក</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {toastMsg && (
        <div className="no-print" style={{ position: 'fixed', left: '50%', bottom: isMobile ? 92 : 28, transform: 'translateX(-50%)', background: 'rgba(15, 23, 42, 0.94)', color: '#ffffff', padding: '9px 16px', borderRadius: 10, fontSize: 13, fontWeight: 700, zIndex: 1500, pointerEvents: 'none' }}>
          ✓ {toastMsg}
        </div>
      )}
    </div>
  );
}
