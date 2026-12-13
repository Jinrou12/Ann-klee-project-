import React, { useState, useMemo } from 'react';
import * as XLSX from 'xlsx';
import {
  X,
  Upload,
  Download,
  Search,
  UserPlus,
  Trash2,
  Edit3,
  Check,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  GraduationCap,
  ArrowUpCircle,
  Repeat,
  RotateCcw,
  Camera,
  Phone,
  Users,
  Clock,
  CheckSquare,
  Square
} from 'lucide-react';
import {
  parseStudentFile,
  normalizeStudentGrade,
  normalizeStudentNameKey,
  DEFAULT_STUDENT_MASTER,
  STUDENT_GRADE_ORDER,
  NEXT_STUDENT_GRADE_MAP
} from '../utils/studentMaster';
import { toKhmerDigits, toArabicDigits } from '../utils/khmerNumerals';
import { triggerBlobDownload } from '../utils/openXmlZip';
import MobileCustomSelect from './mobile/MobileCustomSelect';
import TelegramSendMenu from './TelegramSendMenu';

function getGradeRank(grade) {
  const norm = normalizeStudentGrade(grade);
  const idx = STUDENT_GRADE_ORDER.indexOf(norm);
  return idx >= 0 ? idx : 99;
}

function sortStudentMasterList(list = []) {
  return [...list].sort((a, b) => {
    const rankDiff = getGradeRank(a?.grade) - getGradeRank(b?.grade);
    if (rankDiff !== 0) return rankDiff;
    return String(a?.name || '').localeCompare(String(b?.name || ''), 'km');
  });
}

function getGradeBadgeStyle(grade) {
  const norm = normalizeStudentGrade(grade);
  if (norm === 'មត្តេយ្យ') {
    return { bg: '#fce7f3', text: '#9d174d', border: '#fbcfe8', label: 'ថ្នាក់មត្តេយ្យ', short: 'ម' };
  }
  if (norm === '១') {
    return { bg: '#fef3c7', text: '#92400e', border: '#fcd34d', label: `ថ្នាក់ទី ${toKhmerDigits('1')}`, short: toKhmerDigits('1') };
  }
  if (norm === '២') {
    return { bg: '#e0e7ff', text: '#3730a3', border: '#c7d2fe', label: `ថ្នាក់ទី ${toKhmerDigits('2')}`, short: toKhmerDigits('2') };
  }
  if (norm === '៣') {
    return { bg: '#dcfce7', text: '#166534', border: '#86efac', label: `ថ្នាក់ទី ${toKhmerDigits('3')}`, short: toKhmerDigits('3') };
  }
  return {
    bg: '#f1f5f9',
    text: '#475569',
    border: '#cbd5e1',
    label: `ថ្នាក់ទី ${toKhmerDigits(grade || '?')}`,
    short: '?'
  };
}

function getPlacementBadge(student) {
  if (student?.placementStatus === 'pending_test') {
    return { bg: '#fffbeb', text: '#b45309', border: '#fde68a', label: '⏳ រង់ចាំ Test' };
  }
  if (student?.placementDecision === 'promoted') {
    return { bg: '#ecfdf5', text: '#047857', border: '#a7f3d0', label: '⬆️ ឡើងថ្នាក់' };
  }
  if (student?.placementDecision === 'repeated') {
    return { bg: '#eff6ff', text: '#1d4ed8', border: '#bfdbfe', label: '🔁 នៅដដែល' };
  }
  if (student?.placementDecision === 'moved') {
    return { bg: '#f5f3ff', text: '#6d28d9', border: '#ddd6fe', label: '📌 ប្ដូរថ្នាក់' };
  }
  return null;
}

export default function StudentMasterModal({
  isOpen,
  onClose,
  students = [],
  graduatedStudents = [],
  activeYear = '2026',
  isMobile = false,
  onUpdateStudents,
  onOpenBirthCertScan = null,
  canEdit = true,
  canUploadExcel = true,
  canReset = false
}) {
  const [modeTab, setModeTab] = useState('active'); // 'active' | 'placement' | 'graduated'
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedGradeFilter, setSelectedGradeFilter] = useState('all');
  const [placementFilter, setPlacementFilter] = useState('all'); // 'all' | 'pending' | 'confirmed'
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkTargetGrade, setBulkTargetGrade] = useState('១');

  // Add student state
  const [newName, setNewName] = useState('');
  const [newGrade, setNewGrade] = useState('មត្តេយ្យ');
  const [newFatherName, setNewFatherName] = useState('');
  const [newMotherName, setNewMotherName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newPendingTest, setNewPendingTest] = useState(true);
  const [showAddDetails, setShowAddDetails] = useState(false);

  // Inline edit state (active list)
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editGrade, setEditGrade] = useState('៣');
  const [editFatherName, setEditFatherName] = useState('');
  const [editMotherName, setEditMotherName] = useState('');
  const [editPhone, setEditPhone] = useState('');

  const [uploadStatus, setUploadStatus] = useState(null);

  // Always sort active students cleanly by Grade (មត្តេយ្យ -> ១ -> ២ -> ៣) then Khmer alphabetical
  const sortedStudents = useMemo(() => sortStudentMasterList(students), [students]);

  const sortedGraduated = useMemo(() => {
    return [...(graduatedStudents || [])].sort((a, b) => {
      const yDiff = Number(b?.graduatedYear || 0) - Number(a?.graduatedYear || 0);
      if (yDiff !== 0) return yDiff;
      return String(a?.name || '').localeCompare(String(b?.name || ''), 'km');
    });
  }, [graduatedStudents]);

  // Count students per grade & placement status
  const { gradeCounts, pendingTestCount, confirmedTestCount } = useMemo(() => {
    const counts = { all: sortedStudents.length, 'មត្តេយ្យ': 0, '១': 0, '២': 0, '៣': 0 };
    let pending = 0;
    sortedStudents.forEach((s) => {
      const norm = normalizeStudentGrade(s.grade);
      if (counts[norm] !== undefined) counts[norm] += 1;
      if (s.placementStatus === 'pending_test') pending += 1;
    });
    return {
      gradeCounts: counts,
      pendingTestCount: pending,
      confirmedTestCount: sortedStudents.length - pending
    };
  }, [sortedStudents]);

  const filteredStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return sortedStudents.filter((s) => {
      const normGrade = normalizeStudentGrade(s.grade);
      if (selectedGradeFilter !== 'all' && normGrade !== selectedGradeFilter) {
        return false;
      }
      if (modeTab === 'placement') {
        const isPending = s.placementStatus === 'pending_test';
        if (placementFilter === 'pending' && !isPending) return false;
        if (placementFilter === 'confirmed' && isPending) return false;
      }
      if (!q) return true;
      return (
        String(s.name || '').toLowerCase().includes(q) ||
        String(s.grade || '').toLowerCase().includes(q) ||
        normGrade.includes(q) ||
        String(s.fatherName || '').toLowerCase().includes(q) ||
        String(s.motherName || '').toLowerCase().includes(q) ||
        String(s.guardianPhone || '').toLowerCase().includes(q)
      );
    });
  }, [sortedStudents, selectedGradeFilter, modeTab, placementFilter, searchTerm]);

  const filteredGraduated = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return sortedGraduated;
    return sortedGraduated.filter((s) =>
      String(s.name || '').toLowerCase().includes(q) ||
      String(s.fatherName || '').toLowerCase().includes(q) ||
      String(s.motherName || '').toLowerCase().includes(q) ||
      String(s.guardianPhone || '').toLowerCase().includes(q) ||
      String(s.graduatedYear || '').toLowerCase().includes(q) ||
      String(s.graduationReason || '').toLowerCase().includes(q)
    );
  }, [sortedGraduated, searchTerm]);

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const visibleSelectedCount = useMemo(
    () => filteredStudents.filter((s) => selectedIdSet.has(s.id)).length,
    [filteredStudents, selectedIdSet]
  );
  const allVisibleSelected = filteredStudents.length > 0 && visibleSelectedCount === filteredStudents.length;

  if (!isOpen) return null;

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      const visibleSet = new Set(filteredStudents.map((s) => s.id));
      setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      const merged = new Set(selectedIds);
      filteredStudents.forEach((s) => merged.add(s.id));
      setSelectedIds(Array.from(merged));
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadStatus({ type: 'loading', msg: 'កំពុងអានឯកសារ Excel/CSV...' });
      const parsed = await parseStudentFile(file);
      if (parsed.length === 0) {
        setUploadStatus({ type: 'error', msg: 'មិនឃើញទិន្នន័យឈ្មោះសិស្សក្នុងឯកសារនេះទេ សូមពិនិត្យមើល Header ឡើងវិញ។' });
      } else {
        const combined = [...sortedStudents];
        let addedCount = 0;
        let updatedParents = 0;
        parsed.forEach((p) => {
          const compactNew = normalizeStudentNameKey(p.name);
          if (!compactNew) return;
          const existingIdx = combined.findIndex((existing) => normalizeStudentNameKey(existing.name) === compactNew);
          if (existingIdx < 0) {
            combined.push({
              ...p,
              grade: normalizeStudentGrade(p.grade) || '៣'
            });
            addedCount++;
          } else if (p.fatherName || p.motherName || p.guardianPhone) {
            combined[existingIdx] = {
              ...combined[existingIdx],
              ...(p.fatherName ? { fatherName: p.fatherName } : {}),
              ...(p.motherName ? { motherName: p.motherName } : {}),
              ...(p.guardianPhone ? { guardianPhone: toArabicDigits(p.guardianPhone).trim() } : {})
            };
            updatedParents++;
          }
        });
        const finalSorted = sortStudentMasterList(combined);
        onUpdateStudents(finalSorted);
        setUploadStatus({
          type: 'success',
          msg: `បានបញ្ចូលថ្មី ${toKhmerDigits(addedCount)} អង្គ${updatedParents > 0 ? ` និងបន្ថែមព័ត៌មានឪពុកម្ដាយ ${toKhmerDigits(updatedParents)} អង្គ` : ''} (សរុប ${toKhmerDigits(finalSorted.length)} អង្គ)!`
        });
      }
    } catch (err) {
      console.error(err);
      setUploadStatus({ type: 'error', msg: 'មានបញ្ហាក្នុងការអាន File: ' + err.message });
    } finally {
      e.target.value = '';
    }
  };

  const handleExportExcel = () => {
    try {
      const rows = sortedStudents.map((s, idx) => ({
        'ល.រ': idx + 1,
        'គោត្តនាម-និងនាម': s.name || '',
        'ថ្នាក់ទី': normalizeStudentGrade(s.grade) === 'មត្តេយ្យ' ? 'មត្តេយ្យ' : `ថ្នាក់ទី ${normalizeStudentGrade(s.grade)}`,
        'ឈ្មោះឪពុក': s.fatherName || '',
        'ឈ្មោះម្ដាយ': s.motherName || '',
        'លេខទូរសព្ទ': s.guardianPhone || '',
        'ស្ថានភាព Test': s.placementStatus === 'pending_test' ? 'រង់ចាំ Test' : 'សម្រេចថ្នាក់រួច',
        'ភេទ/ឋានៈ': s.monkStatus || s.gender || 'សមណសិស្ស'
      }));
      const ws = XLSX.utils.json_to_sheet(rows);
      ws['!cols'] = [{ wch: 7 }, { wch: 24 }, { wch: 14 }, { wch: 20 }, { wch: 20 }, { wch: 15 }, { wch: 16 }, { wch: 14 }];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'បញ្ជីសមណសិស្សមេ');
      const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      triggerBlobDownload(
        new Uint8Array(wbout),
        `បញ្ជីឈ្មោះសមណសិស្សមេ_${sortedStudents.length}_អង្គ.xlsx`,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
    } catch (err) {
      console.error('Export student master error:', err);
      setUploadStatus({ type: 'error', msg: 'មិនអាចទាញយកឯកសារ Excel បានទេ៖ ' + err.message });
    }
  };

  const handleExportGraduatedExcel = () => {
    try {
      const rows = sortedGraduated.map((s, idx) => ({
        'ល.រ': idx + 1,
        'គោត្តនាម-និងនាម': s.name || '',
        'ពីថ្នាក់': getGradeBadgeStyle(s.graduatedFromGrade || s.grade).label,
        'ឆ្នាំបញ្ចប់': s.graduatedYear || '',
        'មូលហេតុ': s.graduationReason || 'បញ្ចប់ថ្នាក់ទី ៣',
        'ឈ្មោះឪពុក': s.fatherName || '',
        'ឈ្មោះម្ដាយ': s.motherName || '',
        'លេខទូរសព្ទ': s.guardianPhone || ''
      }));
      const ws = XLSX.utils.json_to_sheet(rows);
      ws['!cols'] = [{ wch: 7 }, { wch: 24 }, { wch: 14 }, { wch: 12 }, { wch: 18 }, { wch: 20 }, { wch: 20 }, { wch: 15 }];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'បញ្ចប់ការសិក្សា');
      const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      triggerBlobDownload(
        new Uint8Array(wbout),
        `បញ្ជីសមណសិស្សបញ្ចប់ការសិក្សា_${sortedGraduated.length}_អង្គ.xlsx`,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
    } catch (err) {
      console.error('Export graduated error:', err);
      setUploadStatus({ type: 'error', msg: 'មិនអាចទាញយកឯកសារ Excel បានទេ៖ ' + err.message });
    }
  };

  const handleAddStudent = (e) => {
    e.preventDefault();
    const cleanName = newName.trim().replace(/\s+/g, ' ');
    if (!cleanName) return;

    const compactTarget = normalizeStudentNameKey(cleanName);
    const duplicate = sortedStudents.find((s) => normalizeStudentNameKey(s.name) === compactTarget);
    if (duplicate) {
      const dupGradeLabel = getGradeBadgeStyle(duplicate.grade).label;
      setUploadStatus({
        type: 'error',
        msg: `ឈ្មោះ «${duplicate.name}» មានក្នុងបញ្ជីរួចហើយ (${dupGradeLabel})!`
      });
      return;
    }

    const normGrade = normalizeStudentGrade(newGrade) || 'មត្តេយ្យ';
    const newStudent = {
      id: `std-${Date.now()}`,
      name: cleanName,
      grade: normGrade,
      gender: 'សមណសិស្ស',
      monkStatus: 'សាមណេរ',
      ...(newFatherName.trim() ? { fatherName: newFatherName.trim() } : {}),
      ...(newMotherName.trim() ? { motherName: newMotherName.trim() } : {}),
      ...(newPhone.trim() ? { guardianPhone: toArabicDigits(newPhone).trim() } : {}),
      placementStatus: newPendingTest ? 'pending_test' : 'confirmed',
      ...(newPendingTest ? { placementDecision: 'new' } : {})
    };

    const nextSorted = sortStudentMasterList([...sortedStudents, newStudent]);
    onUpdateStudents(nextSorted, {
      syncChanges: [{ type: 'upsert', student: newStudent }]
    });
    setNewName('');
    setNewFatherName('');
    setNewMotherName('');
    setNewPhone('');
    setUploadStatus({
      type: 'success',
      msg: `បានបញ្ចូល «${newStudent.name}» (${getGradeBadgeStyle(normGrade).label}${newPendingTest ? ' • រង់ចាំ Test' : ''}) រួចរាល់!`
    });
  };

  const handleStartEdit = (student) => {
    setEditingId(student.id);
    setEditName(student.name || '');
    setEditGrade(normalizeStudentGrade(student.grade) || '៣');
    setEditFatherName(student.fatherName || '');
    setEditMotherName(student.motherName || '');
    setEditPhone(student.guardianPhone || '');
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditName('');
    setEditFatherName('');
    setEditMotherName('');
    setEditPhone('');
  };

  const handleSaveEdit = (id) => {
    const cleanName = editName.trim().replace(/\s+/g, ' ');
    if (!cleanName) {
      setUploadStatus({ type: 'error', msg: 'សូមបញ្ចូលឈ្មោះសមណសិស្សឱ្យបានត្រឹមត្រូវ។' });
      return;
    }
    const compactTarget = normalizeStudentNameKey(cleanName);
    const duplicate = sortedStudents.find((s) => s.id !== id && normalizeStudentNameKey(s.name) === compactTarget);
    if (duplicate) {
      setUploadStatus({
        type: 'error',
        msg: `ឈ្មោះ «${duplicate.name}» ជាន់គ្នាជាមួយសិស្សដែលមានស្រាប់ក្នុងបញ្ជី!`
      });
      return;
    }

    const oldStudent = sortedStudents.find((s) => s.id === id);
    const normGrade = normalizeStudentGrade(editGrade) || '៣';
    const updatedStudent = {
      ...oldStudent,
      name: cleanName,
      grade: normGrade,
      fatherName: editFatherName.trim(),
      motherName: editMotherName.trim(),
      guardianPhone: toArabicDigits(editPhone).trim()
    };
    const updatedList = sortStudentMasterList(
      sortedStudents.map((s) => (s.id === id ? updatedStudent : s))
    );
    onUpdateStudents(updatedList, {
      syncChanges: [
        {
          type: 'update',
          previousName: oldStudent?.name || cleanName,
          previousGrade: normalizeStudentGrade(oldStudent?.grade || normGrade),
          student: updatedStudent
        }
      ]
    });
    handleCancelEdit();
    setUploadStatus({
      type: 'success',
      msg: `បានកែសម្រួល «${cleanName}» (${getGradeBadgeStyle(normGrade).label}) រួចរាល់!`
    });
  };

  const handleDeleteStudent = (student) => {
    const gradeLabel = getGradeBadgeStyle(student.grade).label;
    if (
      window.confirm(
        `តើបងពិតជាចង់លុបឈ្មោះសមណសិស្ស «${student.name}» (${gradeLabel}) ចេញពីបញ្ជីសកម្មមែនទេ?\n• នឹងបាត់ចេញពីបញ្ជីប្រឡងសាលាបាលីរងស្វ័យប្រវត្តិ\n• ប្រវត្តិរូបសមណសិស្សនៅរក្សាទុកដដែល (ចេញពណ៌សម្គាល់លើអេក្រង់)`
      )
    ) {
      const remaining = sortStudentMasterList(sortedStudents.filter((s) => s.id !== student.id));
      onUpdateStudents(remaining, {
        syncChanges: [{ type: 'remove', previousName: student.name, student }]
      });
      setSelectedIds((prev) => prev.filter((id) => id !== student.id));
      setUploadStatus({
        type: 'success',
        msg: `បានលុប «${student.name}» ពីបញ្ជីសកម្ម & បាលីរង (រក្សាទុកក្នុងប្រវត្តិរូបជាពណ៌សម្គាល់)!`
      });
    }
  };

  // =========================================================================
  // STAGE 2: PLACEMENT TEST & PROMOTION ACTIONS (BULK + 1-CLICK SINGLE)
  // =========================================================================

  const handleStartNewYearTestCycle = () => {
    if (sortedStudents.length === 0) return;
    if (
      !window.confirm(
        `ដាក់សមណសិស្សទាំង ${toKhmerDigits(sortedStudents.length)} អង្គ ទៅជាស្ថានភាព «⏳ រង់ចាំ Test» សម្រាប់រៀបចំថ្នាក់ដើមឆ្នាំថ្មីមែនទេ?\n(ឈ្មោះ និងថ្នាក់បច្ចុប្បន្ននៅរក្សាដដែល រហូតដល់បងចុចឡើងថ្នាក់ ឬប្ដូរថ្នាក់)`
      )
    ) {
      return;
    }
    const nextList = sortedStudents.map((s) => ({
      ...s,
      placementStatus: 'pending_test',
      placementDecision: undefined
    }));
    onUpdateStudents(nextList);
    setPlacementFilter('pending');
    setUploadStatus({
      type: 'success',
      msg: `បានកំណត់ ${toKhmerDigits(nextList.length)} អង្គ ជា «⏳ រង់ចាំ Test» រួចរាល់ — បងអាចធីកឡើងថ្នាក់ ឬចុចរៀបចំថ្នាក់ម្ដងមួយអង្គបាន!`
    });
  };

  const applyPlacementDecision = (targetIds = [], action, explicitGrade = null) => {
    const idSet = new Set(targetIds);
    const affected = sortedStudents.filter((s) => idSet.has(s.id));
    if (affected.length === 0) return;

    const nowIso = new Date().toISOString();
    const gradYear = String(activeYear || new Date().getFullYear()).replace(/[^0-9]/g, '') || '2026';

    if (action === 'promote') {
      const willPromote = affected.filter((s) => NEXT_STUDENT_GRADE_MAP[normalizeStudentGrade(s.grade)] !== null);
      const willGraduate = affected.filter((s) => NEXT_STUDENT_GRADE_MAP[normalizeStudentGrade(s.grade)] === null);

      if (affected.length > 1 || willGraduate.length > 0) {
        const parts = [];
        if (willPromote.length > 0) parts.push(`⬆️ ឡើង ១ ថ្នាក់៖ ${toKhmerDigits(willPromote.length)} អង្គ`);
        if (willGraduate.length > 0) {
          parts.push(`🎓 ថ្នាក់ទី ៣ បញ្ចប់បឋម៖ ${toKhmerDigits(willGraduate.length)} អង្គ (រក្សាទុកក្នុងផ្ទាំង «បញ្ចប់ការសិក្សា»)`);
        }
        if (!window.confirm(`បញ្ជាក់ការឡើងថ្នាក់៖\n• ${parts.join('\n• ')}\n\nបន្តដំណើរការមែនទេ?`)) {
          return;
        }
      }

      const nextActive = [];
      const newlyGraduated = [];
      const syncChanges = [];

      sortedStudents.forEach((s) => {
        if (!idSet.has(s.id)) {
          nextActive.push(s);
          return;
        }
        const currNorm = normalizeStudentGrade(s.grade);
        const nextGrade = NEXT_STUDENT_GRADE_MAP[currNorm];
        if (nextGrade === null) {
          const gradEntry = {
            ...s,
            graduatedFromGrade: currNorm || '៣',
            graduatedYear: gradYear,
            graduatedAt: nowIso,
            graduationReason: 'បញ្ចប់ថ្នាក់ទី ៣',
            placementStatus: 'confirmed',
            placementDecision: 'graduated'
          };
          newlyGraduated.push(gradEntry);
          syncChanges.push({ type: 'graduate', previousName: s.name, previousGrade: currNorm, student: gradEntry });
        } else {
          const promoted = {
            ...s,
            previousGrade: currNorm,
            grade: nextGrade,
            placementStatus: 'confirmed',
            placementDecision: 'promoted'
          };
          nextActive.push(promoted);
          syncChanges.push({
            type: 'move',
            previousName: s.name,
            previousGrade: currNorm,
            newGrade: nextGrade,
            markAsOld: true,
            student: promoted
          });
        }
      });

      const nextGraduated = [...newlyGraduated, ...sortedGraduated];
      onUpdateStudents(sortStudentMasterList(nextActive), {
        graduatedStudents: nextGraduated,
        syncChanges
      });
      setSelectedIds((prev) => prev.filter((id) => !idSet.has(id)));
      const msgParts = [];
      if (willPromote.length > 0) msgParts.push(`ឡើងថ្នាក់ ${toKhmerDigits(willPromote.length)} អង្គ`);
      if (willGraduate.length > 0) msgParts.push(`ផ្ទេរទៅផ្ទាំងបញ្ចប់ការសិក្សា ${toKhmerDigits(willGraduate.length)} អង្គ`);
      setUploadStatus({ type: 'success', msg: `បាន${msgParts.join(' និង ')} (Sync ប្រវត្តិរូបរួចរាល់ — Ctrl+Z ត្រឡប់ក្រោយបាន)!` });
      return;
    }

    if (action === 'repeat') {
      const syncChanges = [];
      const nextActive = sortedStudents.map((s) => {
        if (!idSet.has(s.id)) return s;
        const currNorm = normalizeStudentGrade(s.grade);
        const repeated = {
          ...s,
          placementStatus: 'confirmed',
          placementDecision: 'repeated'
        };
        syncChanges.push({
          type: 'update',
          previousName: s.name,
          previousGrade: currNorm,
          student: repeated
        });
        return repeated;
      });
      onUpdateStudents(sortStudentMasterList(nextActive), { syncChanges });
      setSelectedIds((prev) => prev.filter((id) => !idSet.has(id)));
      setUploadStatus({
        type: 'success',
        msg: `បានបញ្ជាក់ «🔁 នៅថ្នាក់ដដែល» ចំនួន ${toKhmerDigits(affected.length)} អង្គ រួចរាល់!`
      });
      return;
    }

    if (action === 'move' && explicitGrade) {
      const targetNorm = normalizeStudentGrade(explicitGrade) || '១';
      const syncChanges = [];
      const nextActive = sortedStudents.map((s) => {
        if (!idSet.has(s.id)) return s;
        const currNorm = normalizeStudentGrade(s.grade);
        const isSame = currNorm === targetNorm;
        const isNextUp = NEXT_STUDENT_GRADE_MAP[currNorm] === targetNorm;
        const moved = {
          ...s,
          previousGrade: isSame ? s.previousGrade : currNorm,
          grade: targetNorm,
          placementStatus: 'confirmed',
          placementDecision: isSame ? 'repeated' : isNextUp ? 'promoted' : 'moved'
        };
        syncChanges.push({
          type: isSame ? 'update' : 'move',
          previousName: s.name,
          previousGrade: currNorm,
          newGrade: targetNorm,
          markAsOld: !isSame && s.placementDecision !== 'new',
          student: moved
        });
        return moved;
      });
      onUpdateStudents(sortStudentMasterList(nextActive), { syncChanges });
      setSelectedIds((prev) => prev.filter((id) => !idSet.has(id)));
      setUploadStatus({
        type: 'success',
        msg: `បានសម្រេចថ្នាក់ (${getGradeBadgeStyle(targetNorm).label}) ចំនួន ${toKhmerDigits(affected.length)} អង្គ (Sync ប្រវត្តិរូបរួចរាល់)!`
      });
      return;
    }

    if (action === 'graduate') {
      if (
        !window.confirm(
          `ផ្ទេរសមណសិស្ស ${toKhmerDigits(affected.length)} អង្គ ទៅផ្ទាំង «🎓 បញ្ចប់ការសិក្សា» មែនទេ?\n(បងអាចចូលទៅស្ដារវិញពេលណាក៏បាន ឬចុច Ctrl+Z)`
        )
      ) {
        return;
      }
      const nextActive = [];
      const newlyGraduated = [];
      const syncChanges = [];
      sortedStudents.forEach((s) => {
        if (!idSet.has(s.id)) {
          nextActive.push(s);
          return;
        }
        const currNorm = normalizeStudentGrade(s.grade);
        const gradEntry = {
          ...s,
          graduatedFromGrade: currNorm || '៣',
          graduatedYear: gradYear,
          graduatedAt: nowIso,
          graduationReason: currNorm === '៣' ? 'បញ្ចប់ថ្នាក់ទី ៣' : 'លាឈប់ / ផ្ទេរសាលា',
          placementStatus: 'confirmed',
          placementDecision: 'graduated'
        };
        newlyGraduated.push(gradEntry);
        syncChanges.push({ type: 'graduate', previousName: s.name, previousGrade: currNorm, student: gradEntry });
      });
      onUpdateStudents(sortStudentMasterList(nextActive), {
        graduatedStudents: [...newlyGraduated, ...sortedGraduated],
        syncChanges
      });
      setSelectedIds((prev) => prev.filter((id) => !idSet.has(id)));
      setUploadStatus({
        type: 'success',
        msg: `បានរក្សាទុក ${toKhmerDigits(newlyGraduated.length)} អង្គ ក្នុងផ្ទាំង «🎓 បញ្ចប់ការសិក្សា» រួចរាល់!`
      });
    }
  };

  const handleRestoreGraduated = (gradStudent) => {
    const targetGrade = normalizeStudentGrade(gradStudent.graduatedFromGrade || gradStudent.grade) || '៣';
    const compactTarget = normalizeStudentNameKey(gradStudent.name);
    if (sortedStudents.some((s) => normalizeStudentNameKey(s.name) === compactTarget)) {
      setUploadStatus({
        type: 'error',
        msg: `ឈ្មោះ «${gradStudent.name}» មាននៅក្នុងបញ្ជីសកម្មរួចហើយ!`
      });
      return;
    }
    const restored = {
      ...gradStudent,
      grade: targetGrade,
      placementStatus: 'pending_test',
      placementDecision: undefined
    };
    delete restored.graduatedAt;
    delete restored.graduatedYear;
    delete restored.graduatedFromGrade;
    delete restored.graduationReason;
    delete restored.archivedProfile;

    const nextActive = sortStudentMasterList([...sortedStudents, restored]);
    const nextGraduated = sortedGraduated.filter((g) => g.id !== gradStudent.id);
    onUpdateStudents(nextActive, {
      graduatedStudents: nextGraduated,
      syncChanges: [
        {
          type: 'restore',
          student: restored,
          archivedProfile: gradStudent.archivedProfile || null
        }
      ]
    });
    setUploadStatus({
      type: 'success',
      msg: `បានស្ដារ «${gradStudent.name}» ចូល ${getGradeBadgeStyle(targetGrade).label} (រង់ចាំ Test) វិញរួចរាល់!`
    });
  };

  const handleDeleteGraduated = (gradStudent) => {
    if (!window.confirm(`លុបឈ្មោះ «${gradStudent.name}» ចេញពីបញ្ជីបញ្ចប់ការសិក្សាជាអចិន្ត្រៃយ៍មែនទេ?`)) return;
    const nextGraduated = sortedGraduated.filter((g) => g.id !== gradStudent.id);
    onUpdateStudents(sortedStudents, { graduatedStudents: nextGraduated });
    setUploadStatus({ type: 'success', msg: `បានលុប «${gradStudent.name}» ចេញពីបញ្ជីបញ្ចប់ការសិក្សា។` });
  };

  const handleResetDefault = () => {
    if (window.confirm('តើបងពិតជាចង់កំណត់បញ្ជីសិស្សទៅគំរូដើមរបស់សាលាវិញមែនទេ?')) {
      onUpdateStudents(sortStudentMasterList(DEFAULT_STUDENT_MASTER));
      setSelectedIds([]);
      setUploadStatus({ type: 'success', msg: 'បានកំណត់ទៅបញ្ជីដើមវិញរួចរាល់!' });
    }
  };

  const filterButtons = [
    { key: 'all', label: 'ទាំងអស់', count: gradeCounts.all },
    { key: 'មត្តេយ្យ', label: 'មត្តេយ្យ', count: gradeCounts['មត្តេយ្យ'] },
    { key: '១', label: `ថ្នាក់ទី ${toKhmerDigits('1')}`, count: gradeCounts['១'] },
    { key: '២', label: `ថ្នាក់ទី ${toKhmerDigits('2')}`, count: gradeCounts['២'] },
    { key: '៣', label: `ថ្នាក់ទី ${toKhmerDigits('3')}`, count: gradeCounts['៣'] }
  ];

  const renderParentPhoneMeta = (s) => {
    const parts = [];
    if (s.fatherName) parts.push(`ឪ៖ ${s.fatherName}`);
    if (s.motherName) parts.push(`ម៖ ${s.motherName}`);
    if (s.guardianPhone) parts.push(`📞 ${toKhmerDigits(s.guardianPhone)}`);
    if (parts.length === 0) return null;
    return (
      <div style={{ fontSize: 11.2, color: '#64748b', marginTop: 2, fontWeight: 500, lineHeight: 1.4 }}>
        {parts.join(' • ')}
      </div>
    );
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: isMobile ? '96vw' : 860,
          width: '100%'
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: isMobile ? '12px 14px' : '14px 18px',
            borderBottom: '1px solid #e2e8f0',
            background: '#f8fafc',
            gap: 8
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <div style={{ background: '#fef3c7', color: '#b45309', padding: 8, borderRadius: 8, flexShrink: 0 }}>
              <FileSpreadsheet size={20} />
            </div>
            <div style={{ minWidth: 0 }}>
              <h2 style={{ fontSize: isMobile ? 14.5 : 16, fontWeight: 700, margin: 0 }}>
                បញ្ជីឈ្មោះសមណសិស្សមេ (Student Master List)
              </h2>
              <p style={{ fontSize: 11.5, color: '#64748b', margin: 0 }}>
                គ្រប់គ្រងឈ្មោះ ឪពុក-ម្ដាយ លេខទូរសព្ទ និងរៀបចំថ្នាក់ក្រោយ Test ដើមឆ្នាំ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'transparent', padding: 6, borderRadius: 6, color: '#64748b', flexShrink: 0 }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Top 3 Segmented Mode Tabs: បញ្ជីសកម្ម | ឡើងថ្នាក់ / Test | បញ្ចប់ការសិក្សា */}
        <div
          role="tablist"
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr 1fr',
            gap: isMobile ? 5 : 8,
            padding: isMobile ? '10px 12px 0' : '12px 18px 0',
            background: '#ffffff'
          }}
        >
          {[
            {
              id: 'active',
              label: isMobile ? 'បញ្ជីសកម្ម' : 'បញ្ជីសមណសិស្សសកម្ម',
              count: sortedStudents.length,
              icon: Users,
              activeBg: '#b45309'
            },
            {
              id: 'placement',
              label: isMobile ? 'ឡើងថ្នាក់/Test' : 'រៀបចំថ្នាក់ / ឡើងថ្នាក់ (Test)',
              count: pendingTestCount > 0 ? pendingTestCount : null,
              badgeTitle: 'រង់ចាំ Test',
              icon: ArrowUpCircle,
              activeBg: '#0f766e'
            },
            {
              id: 'graduated',
              label: isMobile ? 'បញ្ចប់ការសិក្សា' : 'បញ្ចប់ការសិក្សា (សិស្សចប់)',
              count: sortedGraduated.length,
              icon: GraduationCap,
              activeBg: '#4f46e5'
            }
          ].map((tab) => {
            const Icon = tab.icon;
            const active = modeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setModeTab(tab.id);
                  setEditingId(null);
                  setSelectedIds([]);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: isMobile ? 4 : 6,
                  padding: isMobile ? '8px 5px' : '9px 10px',
                  borderRadius: 9,
                  border: `1.5px solid ${active ? tab.activeBg : '#cbd5e1'}`,
                  background: active ? tab.activeBg : '#f8fafc',
                  color: active ? '#ffffff' : '#334155',
                  fontSize: isMobile ? 11.4 : 12.8,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap'
                }}
              >
                <Icon size={isMobile ? 13.5 : 15} style={{ flexShrink: 0 }} />
                <span>{tab.label}</span>
                {tab.count !== null && (
                  <span
                    title={tab.badgeTitle || ''}
                    style={{
                      background: active ? 'rgba(255,255,255,0.24)' : tab.id === 'placement' ? '#fef3c7' : '#e2e8f0',
                      color: active ? '#ffffff' : tab.id === 'placement' ? '#b45309' : '#334155',
                      padding: '0 6px',
                      borderRadius: 999,
                      fontSize: 10.8,
                      fontWeight: 800
                    }}
                  >
                    {toKhmerDigits(tab.count)}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div
          style={{
            padding: isMobile ? '12px' : '14px 18px',
            overflowY: 'auto',
            maxHeight: isMobile ? 'calc(90vh - 175px)' : 'calc(90vh - 180px)'
          }}
        >
          {/* Alert Status */}
          {uploadStatus && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                padding: '8px 12px',
                borderRadius: 8,
                marginBottom: 11,
                fontSize: 12,
                fontWeight: 600,
                background: uploadStatus.type === 'error' ? '#fee2e2' : '#dcfce7',
                color: uploadStatus.type === 'error' ? '#b91c1c' : '#15803d',
                border: `1px solid ${uploadStatus.type === 'error' ? '#fecaca' : '#bbf7d0'}`
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                {uploadStatus.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
                <span>{uploadStatus.msg}</span>
              </div>
              <button
                type="button"
                onClick={() => setUploadStatus(null)}
                style={{ background: 'transparent', color: 'inherit', padding: 2 }}
              >
                <X size={14} />
              </button>
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 1: ACTIVE MASTER LIST                                         */}
          {/* ================================================================= */}
          {modeTab === 'active' && (
            <>
              {/* Action Banner: Birth Certificate Scan + Excel Upload/Export */}
              {(canUploadExcel || (canEdit && onOpenBirthCertScan)) && (
                <div
                  style={{
                    background: '#f1f5f9',
                    border: '1.5px dashed #cbd5e1',
                    borderRadius: 10,
                    padding: '10px 12px',
                    marginBottom: 12,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 8
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Upload size={18} color="#b45309" />
                    <div>
                      <div style={{ fontSize: 12.6, fontWeight: 700, color: '#0f172a' }}>
                        ស្កេនសំបុត្រកំណើត ឬបញ្ចូល/ទាញយក Excel
                      </div>
                      <div style={{ fontSize: 11, color: '#64748b' }}>
                        ស្កេនសំបុត្រកំណើតដើម្បីទាញឈ្មោះត្រឹមត្រូវ ឪពុក-ម្ដាយ និងបញ្ចូលលេខទូរសព្ទ
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    {canEdit && onOpenBirthCertScan && (
                      <button
                        type="button"
                        onClick={onOpenBirthCertScan}
                        style={{
                          background: '#0f766e',
                          color: '#ffffff',
                          padding: '6px 11px',
                          borderRadius: 6,
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5
                        }}
                      >
                        <Camera size={14} />
                        <span>ស្កេនសំបុត្រកំណើត</span>
                      </button>
                    )}
                    {canUploadExcel && (
                      <>
                        <button
                          type="button"
                          onClick={handleExportExcel}
                          style={{
                            background: '#15803d',
                            color: '#ffffff',
                            padding: '6px 11px',
                            borderRadius: 6,
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5
                          }}
                          title="ទាញយកបញ្ជីសមណសិស្សទាំងអស់ជាឯកសារ Excel"
                        >
                          <Download size={14} />
                          <span>Export Excel</span>
                        </button>
                        <TelegramSendMenu
                          onExportExcel={handleExportExcel}
                          reportTitle={`បញ្ជីឈ្មោះសមណសិស្សមេ (${toKhmerDigits(sortedStudents.length)} អង្គ)`}
                          buttonStyle={{ padding: '6px 11px', borderRadius: 6, fontSize: 12 }}
                        />
                        {canEdit && (
                          <label
                            style={{
                              background: '#b45309',
                              color: '#ffffff',
                              padding: '6px 11px',
                              borderRadius: 6,
                              fontSize: 12,
                              fontWeight: 600,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5
                            }}
                          >
                            <Upload size={14} />
                            <span>Import Excel</span>
                            <input
                              type="file"
                              accept=".xlsx, .xls, .csv"
                              onChange={handleFileUpload}
                              style={{ display: 'none' }}
                            />
                          </label>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Add Student Quick Form (with Father/Mother/Phone option) */}
              {canEdit && (
                <form
                  onSubmit={handleAddStudent}
                  style={{
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: 10,
                    padding: '10px',
                    marginBottom: 12,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8
                  }}
                >
                  <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', alignItems: 'center' }}>
                    <input
                      type="text"
                      placeholder="គោត្តនាម-នាម សមណសិស្សថ្មី..."
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      style={{ flex: '1 1 170px', fontSize: 13 }}
                    />
                    <MobileCustomSelect
                      mobileOnly
                      value={newGrade}
                      onChange={(e) => setNewGrade(e.target.value)}
                      style={{ width: 124, fontSize: 12.8 }}
                    >
                      <option value="មត្តេយ្យ">ថ្នាក់មត្តេយ្យ</option>
                      <option value="១">ថ្នាក់ទី ១</option>
                      <option value="២">ថ្នាក់ទី ២</option>
                      <option value="៣">ថ្នាក់ទី ៣</option>
                    </MobileCustomSelect>
                    <button
                      type="button"
                      onClick={() => setShowAddDetails((v) => !v)}
                      style={{
                        background: showAddDetails ? '#e0f2fe' : '#ffffff',
                        border: '1px solid #cbd5e1',
                        color: showAddDetails ? '#0369a1' : '#475569',
                        padding: '7px 10px',
                        borderRadius: 6,
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      {showAddDetails ? 'លាក់ឪពុក-ម្ដាយ' : '+ ឪពុក/ម្ដាយ/ទូរសព្ទ'}
                    </button>
                    <button
                      type="submit"
                      style={{
                        background: '#0f766e',
                        color: '#ffffff',
                        padding: '7px 14px',
                        borderRadius: 6,
                        fontSize: 13,
                        fontWeight: 600,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5
                      }}
                    >
                      <UserPlus size={15} />
                      <span>បន្ថែម</span>
                    </button>
                  </div>

                  {showAddDetails && (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr 1fr auto',
                        gap: 7,
                        alignItems: 'center',
                        paddingTop: 4,
                        borderTop: '1px dashed #cbd5e1'
                      }}
                    >
                      <input
                        type="text"
                        placeholder="ឈ្មោះឪពុក..."
                        value={newFatherName}
                        onChange={(e) => setNewFatherName(e.target.value)}
                        style={{ fontSize: 12.5 }}
                      />
                      <input
                        type="text"
                        placeholder="ឈ្មោះម្ដាយ..."
                        value={newMotherName}
                        onChange={(e) => setNewMotherName(e.target.value)}
                        style={{ fontSize: 12.5 }}
                      />
                      <input
                        type="tel"
                        placeholder="លេខទូរសព្ទ (097...)"
                        value={newPhone}
                        onChange={(e) => setNewPhone(e.target.value)}
                        style={{ fontSize: 12.5 }}
                      />
                      <label
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          fontSize: 12,
                          fontWeight: 700,
                          color: '#b45309',
                          cursor: 'pointer',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={newPendingTest}
                          onChange={(e) => setNewPendingTest(e.target.checked)}
                        />
                        <span>⏳ រង់ចាំ Test</span>
                      </label>
                    </div>
                  )}
                </form>
              )}
            </>
          )}

          {/* ================================================================= */}
          {/* TAB 2: PLACEMENT TEST & PROMOTION CONTROL PANEL                   */}
          {/* ================================================================= */}
          {modeTab === 'placement' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 11 }}>
              {/* Stage 2 Explanation & Start New Year Cycle */}
              <div
                style={{
                  background: '#f0fdfa',
                  border: '1px solid #99f6e4',
                  borderRadius: 10,
                  padding: '10px 12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 8
                }}
              >
                <div>
                  <div style={{ fontSize: 12.8, fontWeight: 800, color: '#0f766e' }}>
                    🎓 ដំណាក់កាល Test សម្រេចថ្នាក់ពិតប្រាកដ (ឆ្នាំសិក្សា {toKhmerDigits(activeYear)})
                  </div>
                  <div style={{ fontSize: 11.5, color: '#115e59', marginTop: 2 }}>
                    ⏳ មិនទាន់ Test៖ <strong>{toKhmerDigits(pendingTestCount)}</strong> អង្គ • ✅ សម្រេចថ្នាក់រួច៖{' '}
                    <strong>{toKhmerDigits(confirmedTestCount)}</strong> អង្គ — ធីកជាក្រុម ឬចុចថ្នាក់ ១-ចុច លើជួរនីមួយៗ
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  {canEdit && onOpenBirthCertScan && (
                    <button
                      type="button"
                      onClick={onOpenBirthCertScan}
                      style={{
                        background: '#ffffff',
                        border: '1px solid #0d9488',
                        color: '#0f766e',
                        padding: '6px 10px',
                        borderRadius: 7,
                        fontSize: 11.8,
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4
                      }}
                    >
                      <Camera size={13} /> ស្កេនសិស្សថ្មី
                    </button>
                  )}
                  {canEdit && (
                    <button
                      type="button"
                      onClick={handleStartNewYearTestCycle}
                      style={{
                        background: '#fffbeb',
                        border: '1px solid #f59e0b',
                        color: '#b45309',
                        padding: '6px 10px',
                        borderRadius: 7,
                        fontSize: 11.8,
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4
                      }}
                      title="ដាក់សិស្សទាំងអស់ទៅជា ⏳ រង់ចាំ Test សម្រាប់ចាប់ផ្ដើមឆ្នាំសិក្សាថ្មី"
                    >
                      <Clock size={13} /> ដាក់ទាំងអស់ជា «រង់ចាំ Test»
                    </button>
                  )}
                </div>
              </div>

              {/* Placement Status Filter Pills */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  {[
                    { id: 'all', label: `ទាំងអស់ (${toKhmerDigits(sortedStudents.length)})` },
                    { id: 'pending', label: `⏳ មិនទាន់ Test (${toKhmerDigits(pendingTestCount)})` },
                    { id: 'confirmed', label: `✅ សម្រេចរួច (${toKhmerDigits(confirmedTestCount)})` }
                  ].map((opt) => {
                    const active = placementFilter === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPlacementFilter(opt.id)}
                        style={{
                          padding: '4px 10px',
                          borderRadius: 999,
                          fontSize: 11.8,
                          fontWeight: 700,
                          background: active ? '#0f766e' : '#f8fafc',
                          color: active ? '#ffffff' : '#334155',
                          border: `1px solid ${active ? '#0f766e' : '#cbd5e1'}`,
                          cursor: 'pointer'
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                {canEdit && filteredStudents.length > 0 && (
                  <button
                    type="button"
                    onClick={toggleSelectAllVisible}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '4px 10px',
                      borderRadius: 7,
                      border: '1px solid #cbd5e1',
                      background: allVisibleSelected ? '#fef3c7' : '#ffffff',
                      color: allVisibleSelected ? '#92400e' : '#334155',
                      fontSize: 11.8,
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    {allVisibleSelected ? <CheckSquare size={14} /> : <Square size={14} />}
                    <span>{allVisibleSelected ? 'ដកធីកទាំងអស់' : `ធីកទាំងអស់ (${toKhmerDigits(filteredStudents.length)})`}</span>
                  </button>
                )}
              </div>

              {/* Sticky Bulk Action Bar (appears when 1+ students checked) */}
              {canEdit && selectedIds.length > 0 && (
                <div
                  style={{
                    background: '#fffbeb',
                    border: '1.5px solid #f59e0b',
                    borderRadius: 10,
                    padding: '9px 11px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 8
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span
                      style={{
                        background: '#b45309',
                        color: '#ffffff',
                        padding: '3px 9px',
                        borderRadius: 999,
                        fontSize: 12,
                        fontWeight: 800
                      }}
                    >
                      បានជ្រើស {toKhmerDigits(selectedIds.length)} អង្គ
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedIds([])}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: '#64748b',
                        fontSize: 11.8,
                        textDecoration: 'underline',
                        cursor: 'pointer',
                        padding: 0
                      }}
                    >
                      សម្អាត
                    </button>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => applyPlacementDecision(selectedIds, 'promote')}
                      style={{
                        background: '#15803d',
                        color: '#ffffff',
                        padding: '6px 11px',
                        borderRadius: 7,
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4
                      }}
                    >
                      <ArrowUpCircle size={14} /> ឡើង ១ ថ្នាក់
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPlacementDecision(selectedIds, 'repeat')}
                      style={{
                        background: '#2563eb',
                        color: '#ffffff',
                        padding: '6px 11px',
                        borderRadius: 7,
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4
                      }}
                    >
                      <Repeat size={13} /> នៅថ្នាក់ដដែល
                    </button>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <select
                        value={bulkTargetGrade}
                        onChange={(e) => setBulkTargetGrade(e.target.value)}
                        style={{
                          height: 30,
                          padding: '0 6px',
                          borderRadius: 7,
                          border: '1px solid #cbd5e1',
                          background: '#ffffff',
                          fontSize: 12,
                          fontWeight: 700
                        }}
                      >
                        <option value="មត្តេយ្យ">មត្តេយ្យ</option>
                        <option value="១">ថ្នាក់ទី ១</option>
                        <option value="២">ថ្នាក់ទី ២</option>
                        <option value="៣">ថ្នាក់ទី ៣</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => applyPlacementDecision(selectedIds, 'move', bulkTargetGrade)}
                        style={{
                          background: '#7c3aed',
                          color: '#ffffff',
                          padding: '6px 10px',
                          borderRadius: 7,
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        ប្ដូរទៅថ្នាក់នេះ
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => applyPlacementDecision(selectedIds, 'graduate')}
                      style={{
                        background: '#4f46e5',
                        color: '#ffffff',
                        padding: '6px 10px',
                        borderRadius: 7,
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4
                      }}
                    >
                      <GraduationCap size={14} /> បញ្ចប់/លាឈប់
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================================================================= */}
          {/* SHARED GRADE FILTER & SEARCH (Active + Placement Tabs)            */}
          {/* ================================================================= */}
          {modeTab !== 'graduated' && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                {filterButtons.map((btn) => {
                  const isActive = selectedGradeFilter === btn.key;
                  return (
                    <button
                      key={btn.key}
                      type="button"
                      onClick={() => setSelectedGradeFilter(btn.key)}
                      style={{
                        padding: '5px 10px',
                        borderRadius: 999,
                        fontSize: 12,
                        fontWeight: isActive ? 700 : 600,
                        background: isActive ? '#b45309' : '#f1f5f9',
                        color: isActive ? '#ffffff' : '#334155',
                        border: isActive ? '1px solid #b45309' : '1px solid #cbd5e1',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        cursor: 'pointer'
                      }}
                    >
                      <span>{btn.label}</span>
                      <span
                        style={{
                          background: isActive ? 'rgba(255,255,255,0.22)' : '#e2e8f0',
                          color: isActive ? '#ffffff' : '#475569',
                          padding: '0 6px',
                          borderRadius: 999,
                          fontSize: 11,
                          fontWeight: 700
                        }}
                      >
                        {toKhmerDigits(btn.count)}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 10 }}>
                <div style={{ position: 'relative', flex: 1 }}>
                  <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: 10, top: 10 }} />
                  <input
                    type="text"
                    placeholder="ស្វែងរកតាមឈ្មោះ ឪពុក-ម្ដាយ លេខទូរសព្ទ ឬថ្នាក់..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    style={{ width: '100%', paddingLeft: 34, paddingRight: searchTerm ? 28 : 12, fontSize: 13 }}
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => setSearchTerm('')}
                      style={{
                        position: 'absolute',
                        right: 8,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: '#e2e8f0',
                        color: '#475569',
                        width: 18,
                        height: 18,
                        borderRadius: '50%',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: 0
                      }}
                      title="សម្អាតការស្វែងរក"
                    >
                      <X size={11} />
                    </button>
                  )}
                </div>
                <span style={{ fontSize: 12, color: '#64748b', whiteSpace: 'nowrap' }}>
                  {filteredStudents.length !== sortedStudents.length ? (
                    <>
                      បង្ហាញ៖ <strong style={{ color: '#b45309' }}>{toKhmerDigits(filteredStudents.length)}</strong> /{' '}
                      {toKhmerDigits(sortedStudents.length)} អង្គ
                    </>
                  ) : (
                    <>
                      សរុប៖ <strong style={{ color: '#0f172a' }}>{toKhmerDigits(sortedStudents.length)}</strong> អង្គ
                    </>
                  )}
                </span>
              </div>
            </>
          )}

          {/* ================================================================= */}
          {/* LIST CONTENT FOR ACTIVE TAB                                       */}
          {/* ================================================================= */}
          {modeTab === 'active' && (
            <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, overflow: 'hidden', maxHeight: 350, overflowY: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr
                    style={{
                      background: '#f8fafc',
                      borderBottom: '1px solid #e2e8f0',
                      textAlign: 'left',
                      position: 'sticky',
                      top: 0,
                      zIndex: 2,
                      boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)'
                    }}
                  >
                    <th style={{ padding: '9px 8px', width: 40, textAlign: 'center', background: '#f8fafc' }}>ល.រ</th>
                    <th style={{ padding: '9px 10px', background: '#f8fafc' }}>គោត្តនាម-និងនាម & ឪពុក-ម្ដាយ</th>
                    <th style={{ padding: '9px 8px', width: isMobile ? 96 : 122, textAlign: 'center', background: '#f8fafc' }}>ថ្នាក់</th>
                    {canEdit && (
                      <th style={{ padding: '9px 8px', width: 80, textAlign: 'center', background: '#f8fafc' }}>សកម្មភាព</th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={canEdit ? 4 : 3} style={{ textAlign: 'center', padding: 24, color: '#94a3b8' }}>
                        មិនមានទិន្នន័យសមណសិស្សត្រូវនឹងការស្វែងរកឡើយ
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((s, index) => {
                      const isEditing = editingId === s.id;
                      const badge = getGradeBadgeStyle(s.grade);
                      const pBadge = getPlacementBadge(s);
                      return (
                        <tr
                          key={s.id}
                          style={{ borderBottom: '1px solid #f1f5f9', background: isEditing ? '#fffbeb' : '#ffffff' }}
                        >
                          <td style={{ padding: '7px 8px', textAlign: 'center', color: '#64748b', fontWeight: 600 }}>
                            {toKhmerDigits(index + 1)}
                          </td>
                          <td style={{ padding: '7px 10px', fontWeight: 600, color: '#0f172a' }}>
                            {isEditing ? (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                                <input
                                  type="text"
                                  value={editName}
                                  onChange={(e) => setEditName(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      handleSaveEdit(s.id);
                                    } else if (e.key === 'Escape') {
                                      handleCancelEdit();
                                    }
                                  }}
                                  placeholder="គោត្តនាម-នាម"
                                  style={{
                                    width: '100%',
                                    padding: '5px 8px',
                                    fontSize: 13,
                                    fontWeight: 600,
                                    border: '1.5px solid #d97706',
                                    borderRadius: 6
                                  }}
                                  autoFocus
                                />
                                <div
                                  style={{
                                    display: 'grid',
                                    gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr 1fr',
                                    gap: 5
                                  }}
                                >
                                  <input
                                    type="text"
                                    value={editFatherName}
                                    onChange={(e) => setEditFatherName(e.target.value)}
                                    placeholder="ឈ្មោះឪពុក"
                                    style={{ padding: '4px 7px', fontSize: 12, borderRadius: 5 }}
                                  />
                                  <input
                                    type="text"
                                    value={editMotherName}
                                    onChange={(e) => setEditMotherName(e.target.value)}
                                    placeholder="ឈ្មោះម្ដាយ"
                                    style={{ padding: '4px 7px', fontSize: 12, borderRadius: 5 }}
                                  />
                                  <input
                                    type="tel"
                                    value={editPhone}
                                    onChange={(e) => setEditPhone(e.target.value)}
                                    placeholder="លេខទូរសព្ទ"
                                    style={{ padding: '4px 7px', fontSize: 12, borderRadius: 5 }}
                                  />
                                </div>
                              </div>
                            ) : (
                              <div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                  <span>{s.name}</span>
                                  {pBadge && (
                                    <span
                                      style={{
                                        background: pBadge.bg,
                                        color: pBadge.text,
                                        border: `1px solid ${pBadge.border}`,
                                        padding: '1px 6px',
                                        borderRadius: 999,
                                        fontSize: 10.4,
                                        fontWeight: 700
                                      }}
                                    >
                                      {pBadge.label}
                                    </span>
                                  )}
                                </div>
                                {renderParentPhoneMeta(s)}
                              </div>
                            )}
                          </td>
                          <td style={{ padding: '7px 8px', textAlign: 'center' }}>
                            {isEditing ? (
                              <MobileCustomSelect
                                mobileOnly
                                value={editGrade}
                                onChange={(e) => setEditGrade(e.target.value)}
                                style={{
                                  width: '100%',
                                  padding: '5px 6px',
                                  fontSize: 12,
                                  fontWeight: 700,
                                  border: '1.5px solid #d97706',
                                  borderRadius: 6
                                }}
                              >
                                <option value="មត្តេយ្យ">ថ្នាក់មត្តេយ្យ</option>
                                <option value="១">ថ្នាក់ទី ១</option>
                                <option value="២">ថ្នាក់ទី ២</option>
                                <option value="៣">ថ្នាក់ទី ៣</option>
                              </MobileCustomSelect>
                            ) : (
                              <span
                                style={{
                                  background: badge.bg,
                                  color: badge.text,
                                  border: `1px solid ${badge.border}`,
                                  padding: '3px 9px',
                                  borderRadius: 12,
                                  fontSize: 11.4,
                                  whiteSpace: 'nowrap',
                                  display: 'inline-block',
                                  fontWeight: 700
                                }}
                              >
                                {badge.label}
                              </span>
                            )}
                          </td>
                          {canEdit && (
                            <td style={{ padding: '7px 8px', textAlign: 'center' }}>
                              {isEditing ? (
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                  <button
                                    type="button"
                                    onClick={() => handleSaveEdit(s.id)}
                                    style={{
                                      background: '#15803d',
                                      color: '#ffffff',
                                      padding: '4px 7px',
                                      borderRadius: 5,
                                      display: 'inline-flex',
                                      alignItems: 'center'
                                    }}
                                    title="រក្សាទុក"
                                  >
                                    <Check size={14} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={handleCancelEdit}
                                    style={{
                                      background: '#e2e8f0',
                                      color: '#475569',
                                      padding: '4px 7px',
                                      borderRadius: 5,
                                      display: 'inline-flex',
                                      alignItems: 'center'
                                    }}
                                    title="បោះបង់"
                                  >
                                    <X size={14} />
                                  </button>
                                </div>
                              ) : (
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                  <button
                                    type="button"
                                    onClick={() => handleStartEdit(s)}
                                    style={{
                                      background: '#f8fafc',
                                      border: '1px solid #e2e8f0',
                                      color: '#b45309',
                                      padding: '4px 6px',
                                      borderRadius: 5,
                                      display: 'inline-flex',
                                      alignItems: 'center'
                                    }}
                                    title="កែសម្រួលឈ្មោះ ឪពុក-ម្ដាយ ទូរសព្ទ ឬថ្នាក់"
                                  >
                                    <Edit3 size={13} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteStudent(s)}
                                    style={{
                                      background: '#fef2f2',
                                      border: '1px solid #fee2e2',
                                      color: '#dc2626',
                                      padding: '4px 6px',
                                      borderRadius: 5,
                                      display: 'inline-flex',
                                      alignItems: 'center'
                                    }}
                                    title="លុបឈ្មោះនេះ"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* ================================================================= */}
          {/* LIST CONTENT FOR PLACEMENT TEST / PROMOTION TAB (PC + MOBILE /pm) */}
          {/* ================================================================= */}
          {modeTab === 'placement' && (
            <div
              style={{
                border: '1px solid #e2e8f0',
                borderRadius: 8,
                overflow: 'hidden',
                maxHeight: 350,
                overflowY: 'auto',
                background: '#ffffff'
              }}
            >
              {filteredStudents.length === 0 ? (
                <div style={{ textAlign: 'center', padding: 28, color: '#94a3b8', fontSize: 13 }}>
                  {placementFilter === 'pending'
                    ? '✅ សមណសិស្សទាំងអស់បានសម្រេចថ្នាក់ក្រោយ Test រួចរាល់ហើយ!'
                    : 'មិនមានទិន្នន័យសមណសិស្សត្រូវនឹងការស្វែងរកឡើយ'}
                </div>
              ) : isMobile ? (
                /* Mobile Touch-Friendly Placement Cards */
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  {filteredStudents.map((s) => {
                    const checked = selectedIdSet.has(s.id);
                    const currNorm = normalizeStudentGrade(s.grade);
                    const nextGrade = NEXT_STUDENT_GRADE_MAP[currNorm];
                    const badge = getGradeBadgeStyle(currNorm);
                    const pBadge = getPlacementBadge(s);
                    return (
                      <div
                        key={s.id}
                        style={{
                          padding: '10px 11px',
                          borderBottom: '1px solid #f1f5f9',
                          background: checked ? '#fffbeb' : '#ffffff',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 7
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, cursor: 'pointer', flex: 1 }}>
                            {canEdit && (
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleSelectOne(s.id)}
                                style={{ marginTop: 3, width: 16, height: 16 }}
                              />
                            )}
                            <div>
                              <div style={{ fontSize: 13.5, fontWeight: 700, color: '#0f172a' }}>{s.name}</div>
                              {renderParentPhoneMeta(s)}
                            </div>
                          </label>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 3 }}>
                            <span
                              style={{
                                background: badge.bg,
                                color: badge.text,
                                border: `1px solid ${badge.border}`,
                                padding: '2px 8px',
                                borderRadius: 999,
                                fontSize: 11,
                                fontWeight: 700,
                                whiteSpace: 'nowrap'
                              }}
                            >
                              {badge.label}
                            </span>
                            {pBadge && (
                              <span
                                style={{
                                  background: pBadge.bg,
                                  color: pBadge.text,
                                  border: `1px solid ${pBadge.border}`,
                                  padding: '1px 6px',
                                  borderRadius: 999,
                                  fontSize: 10.2,
                                  fontWeight: 700,
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                {pBadge.label}
                              </span>
                            )}
                          </div>
                        </div>

                        {canEdit && (
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              {STUDENT_GRADE_ORDER.map((g) => {
                                const isCurr = g === currNorm;
                                const gInfo = getGradeBadgeStyle(g);
                                return (
                                  <button
                                    key={g}
                                    type="button"
                                    onClick={() => applyPlacementDecision([s.id], isCurr ? 'repeat' : 'move', g)}
                                    title={isCurr ? 'រក្សាថ្នាក់ដដែល (សម្រេចរួច)' : `ដាក់ចូល${gInfo.label}`}
                                    style={{
                                      minWidth: 32,
                                      height: 29,
                                      padding: '0 7px',
                                      borderRadius: 7,
                                      border: isCurr ? `1.5px solid ${gInfo.text}` : '1px solid #cbd5e1',
                                      background: isCurr ? gInfo.bg : '#f8fafc',
                                      color: isCurr ? gInfo.text : '#334155',
                                      fontSize: 11.8,
                                      fontWeight: 800,
                                      cursor: 'pointer'
                                    }}
                                  >
                                    {gInfo.short}
                                  </button>
                                );
                              })}
                            </div>
                            <button
                              type="button"
                              onClick={() => applyPlacementDecision([s.id], nextGrade ? 'promote' : 'graduate')}
                              style={{
                                height: 29,
                                padding: '0 10px',
                                borderRadius: 7,
                                border: 'none',
                                background: nextGrade ? '#15803d' : '#4f46e5',
                                color: '#ffffff',
                                fontSize: 11.5,
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4
                              }}
                            >
                              {nextGrade ? (
                                <>
                                  <ArrowUpCircle size={13} /> ឡើង→{getGradeBadgeStyle(nextGrade).short}
                                </>
                              ) : (
                                <>
                                  <GraduationCap size={13} /> បញ្ចប់ទី៣
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                /* PC Crisp Placement Table with 1-Click Quick Pills */
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr
                      style={{
                        background: '#f8fafc',
                        borderBottom: '1px solid #e2e8f0',
                        textAlign: 'left',
                        position: 'sticky',
                        top: 0,
                        zIndex: 2
                      }}
                    >
                      {canEdit && (
                        <th style={{ padding: '9px 8px', width: 34, textAlign: 'center', background: '#f8fafc' }}>
                          <input
                            type="checkbox"
                            checked={allVisibleSelected}
                            onChange={toggleSelectAllVisible}
                            title="ធីកទាំងអស់"
                          />
                        </th>
                      )}
                      <th style={{ padding: '9px 8px', width: 38, textAlign: 'center', background: '#f8fafc' }}>ល.រ</th>
                      <th style={{ padding: '9px 10px', background: '#f8fafc' }}>គោត្តនាម-នាម</th>
                      <th style={{ padding: '9px 8px', width: 118, textAlign: 'center', background: '#f8fafc' }}>ថ្នាក់បច្ចុប្បន្ន</th>
                      {canEdit && (
                        <th style={{ padding: '9px 10px', width: 252, textAlign: 'center', background: '#f8fafc' }}>
                          សម្រេចថ្នាក់ក្រោយ Test (១-ចុច)
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.map((s, idx) => {
                      const checked = selectedIdSet.has(s.id);
                      const currNorm = normalizeStudentGrade(s.grade);
                      const nextGrade = NEXT_STUDENT_GRADE_MAP[currNorm];
                      const badge = getGradeBadgeStyle(currNorm);
                      const pBadge = getPlacementBadge(s);
                      return (
                        <tr
                          key={s.id}
                          style={{
                            borderBottom: '1px solid #f1f5f9',
                            background: checked ? '#fffbeb' : '#ffffff'
                          }}
                        >
                          {canEdit && (
                            <td style={{ padding: '7px 8px', textAlign: 'center' }}>
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleSelectOne(s.id)}
                                style={{ width: 15, height: 15, cursor: 'pointer' }}
                              />
                            </td>
                          )}
                          <td style={{ padding: '7px 8px', textAlign: 'center', color: '#64748b', fontWeight: 600 }}>
                            {toKhmerDigits(idx + 1)}
                          </td>
                          <td style={{ padding: '7px 10px', fontWeight: 600, color: '#0f172a' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              <span>{s.name}</span>
                              {pBadge && (
                                <span
                                  style={{
                                    background: pBadge.bg,
                                    color: pBadge.text,
                                    border: `1px solid ${pBadge.border}`,
                                    padding: '1px 6px',
                                    borderRadius: 999,
                                    fontSize: 10.4,
                                    fontWeight: 700
                                  }}
                                >
                                  {pBadge.label}
                                </span>
                              )}
                            </div>
                            {renderParentPhoneMeta(s)}
                          </td>
                          <td style={{ padding: '7px 8px', textAlign: 'center' }}>
                            <span
                              style={{
                                background: badge.bg,
                                color: badge.text,
                                border: `1px solid ${badge.border}`,
                                padding: '3px 9px',
                                borderRadius: 12,
                                fontSize: 11.4,
                                fontWeight: 700,
                                whiteSpace: 'nowrap',
                                display: 'inline-block'
                              }}
                            >
                              {badge.label}
                            </span>
                          </td>
                          {canEdit && (
                            <td style={{ padding: '7px 10px', textAlign: 'center' }}>
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                {STUDENT_GRADE_ORDER.map((g) => {
                                  const isCurr = g === currNorm;
                                  const gInfo = getGradeBadgeStyle(g);
                                  return (
                                    <button
                                      key={g}
                                      type="button"
                                      onClick={() => applyPlacementDecision([s.id], isCurr ? 'repeat' : 'move', g)}
                                      title={isCurr ? 'ចុចដើម្បីបញ្ជាក់ «នៅថ្នាក់ដដែល»' : `ប្ដូរទៅ${gInfo.label}`}
                                      style={{
                                        minWidth: 28,
                                        height: 26,
                                        padding: '0 6px',
                                        borderRadius: 6,
                                        border: isCurr ? `1.5px solid ${gInfo.text}` : '1px solid #cbd5e1',
                                        background: isCurr ? gInfo.bg : '#f8fafc',
                                        color: isCurr ? gInfo.text : '#334155',
                                        fontSize: 11.5,
                                        fontWeight: 800,
                                        cursor: 'pointer'
                                      }}
                                    >
                                      {gInfo.short}
                                    </button>
                                  );
                                })}
                                <button
                                  type="button"
                                  onClick={() => applyPlacementDecision([s.id], nextGrade ? 'promote' : 'graduate')}
                                  title={
                                    nextGrade
                                      ? `ឡើង ១ ថ្នាក់ (${getGradeBadgeStyle(nextGrade).label})`
                                      : 'បញ្ចប់ថ្នាក់ទី ៣ (ផ្ទេរទៅផ្ទាំងបញ្ចប់ការសិក្សា)'
                                  }
                                  style={{
                                    height: 26,
                                    padding: '0 8px',
                                    borderRadius: 6,
                                    border: 'none',
                                    background: nextGrade ? '#15803d' : '#4f46e5',
                                    color: '#ffffff',
                                    fontSize: 11.2,
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 3,
                                    whiteSpace: 'nowrap'
                                  }}
                                >
                                  {nextGrade ? (
                                    <>
                                      <ArrowUpCircle size={12} /> ឡើង
                                    </>
                                  ) : (
                                    <>
                                      <GraduationCap size={12} /> ចប់ទី៣
                                    </>
                                  )}
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 3: GRADUATED / ARCHIVED STUDENTS TAB                          */}
          {/* ================================================================= */}
          {modeTab === 'graduated' && (
            <>
              <div
                style={{
                  background: '#eef2ff',
                  border: '1px solid #c7d2fe',
                  borderRadius: 10,
                  padding: '10px 12px',
                  marginBottom: 10,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 8
                }}
              >
                <div>
                  <div style={{ fontSize: 12.8, fontWeight: 800, color: '#3730a3' }}>
                    🎓 បញ្ជីសមណសិស្សបញ្ចប់ការសិក្សា / លាឈប់ ({toKhmerDigits(sortedGraduated.length)} អង្គ)
                  </div>
                  <div style={{ fontSize: 11.4, color: '#4338ca', marginTop: 2 }}>
                    រក្សាទុកដោយឡែកមិនលាយជាមួយបញ្ជីសកម្មឡើយ • អាចស្ដារចូលបញ្ជីសកម្មវិញបានគ្រប់ពេល
                  </div>
                </div>
                {sortedGraduated.length > 0 && canUploadExcel && (
                  <button
                    type="button"
                    onClick={handleExportGraduatedExcel}
                    style={{
                      background: '#4f46e5',
                      color: '#ffffff',
                      padding: '6px 11px',
                      borderRadius: 7,
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5
                    }}
                  >
                    <Download size={14} /> Export Excel
                  </button>
                )}
              </div>

              <div style={{ position: 'relative', marginBottom: 10 }}>
                <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: 10, top: 10 }} />
                <input
                  type="text"
                  placeholder="ស្វែងរកសិស្សបញ្ចប់ការសិក្សា តាមឈ្មោះ ឪពុក-ម្ដាយ ឬឆ្នាំ..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  style={{ width: '100%', paddingLeft: 34, fontSize: 13 }}
                />
              </div>

              <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, overflow: 'hidden', maxHeight: 350, overflowY: 'auto' }}>
                {filteredGraduated.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: 30, color: '#94a3b8', fontSize: 13 }}>
                    មិនទាន់មានសមណសិស្សនៅក្នុងផ្ទាំង «បញ្ចប់ការសិក្សា» នៅឡើយទេ
                  </div>
                ) : (
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', position: 'sticky', top: 0, zIndex: 2 }}>
                        <th style={{ padding: '9px 8px', width: 40, textAlign: 'center' }}>ល.រ</th>
                        <th style={{ padding: '9px 10px', textAlign: 'left' }}>គោត្តនាម-នាម</th>
                        <th style={{ padding: '9px 8px', width: 140, textAlign: 'center' }}>ឆ្នាំ & ស្ថានភាព</th>
                        {canEdit && <th style={{ padding: '9px 8px', width: 112, textAlign: 'center' }}>សកម្មភាព</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredGraduated.map((g, idx) => (
                        <tr key={g.id} style={{ borderBottom: '1px solid #f1f5f9', background: '#ffffff' }}>
                          <td style={{ padding: '8px', textAlign: 'center', color: '#64748b', fontWeight: 600 }}>
                            {toKhmerDigits(idx + 1)}
                          </td>
                          <td style={{ padding: '8px 10px', fontWeight: 600, color: '#0f172a' }}>
                            <div>{g.name}</div>
                            {renderParentPhoneMeta(g)}
                            {g.guardianPhone && isMobile && (
                              <a
                                href={`tel:${toArabicDigits(g.guardianPhone).replace(/[^0-9+]/g, '')}`}
                                style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 11, color: '#047857', marginTop: 2 }}
                              >
                                <Phone size={11} /> ហៅទូរសព្ទ
                              </a>
                            )}
                          </td>
                          <td style={{ padding: '8px', textAlign: 'center' }}>
                            <div style={{ fontSize: 11.5, fontWeight: 700, color: '#3730a3' }}>
                              {g.graduationReason || 'បញ្ចប់ថ្នាក់ទី ៣'}
                            </div>
                            <div style={{ fontSize: 11, color: '#64748b' }}>
                              {getGradeBadgeStyle(g.graduatedFromGrade || g.grade).label} • ឆ្នាំ {toKhmerDigits(g.graduatedYear || activeYear)}
                            </div>
                          </td>
                          {canEdit && (
                            <td style={{ padding: '8px', textAlign: 'center' }}>
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                <button
                                  type="button"
                                  onClick={() => handleRestoreGraduated(g)}
                                  style={{
                                    background: '#ecfdf5',
                                    border: '1px solid #a7f3d0',
                                    color: '#047857',
                                    padding: '4px 8px',
                                    borderRadius: 6,
                                    fontSize: 11.5,
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 3
                                  }}
                                  title="ស្ដារចូលបញ្ជីសកម្មវិញ"
                                >
                                  <RotateCcw size={12} /> ស្ដារ
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteGraduated(g)}
                                  style={{
                                    background: '#fef2f2',
                                    border: '1px solid #fee2e2',
                                    color: '#dc2626',
                                    padding: '4px 6px',
                                    borderRadius: 6,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    cursor: 'pointer'
                                  }}
                                  title="លុបជាអចិន្ត្រៃយ៍"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            display: 'flex',
            justifyContent: canReset ? 'space-between' : 'flex-end',
            alignItems: 'center',
            padding: '12px 18px',
            borderTop: '1px solid #e2e8f0',
            background: '#f8fafc'
          }}
        >
          {canReset && (
            <button
              type="button"
              onClick={handleResetDefault}
              style={{
                background: 'transparent',
                color: '#64748b',
                fontSize: 12,
                textDecoration: 'underline'
              }}
            >
              កំណត់ទៅបញ្ជីដើមវិញ
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            style={{
              background: '#b45309',
              color: '#ffffff',
              padding: '6px 18px',
              borderRadius: 6,
              fontSize: 13,
              fontWeight: 600
            }}
          >
            រួចរាល់
          </button>
        </div>
      </div>
    </div>
  );
}
