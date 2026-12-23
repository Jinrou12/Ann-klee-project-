import React, { useState, useRef, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera,
  Upload,
  Trash2,
  X,
  User,
  Search,
  RefreshCw,
  AlertCircle,
  ZoomIn,
  Image as ImageIcon,
  Printer,
  Filter,
  ChevronDown,
  Check
} from 'lucide-react';
import {
  uploadPortrait4x6ToStorage,
  uploadDocumentPhotoToStorage,
  deletePhotoFromStorageByUrl,
  isValidPhotoSrc
} from '../utils/photoStorageService';
import { toKhmerDigits } from '../utils/khmerNumerals';
import { filterAndRankKhmerSearch } from '../utils/khmerPhoneticSearch';
import { triggerBlobDownload } from '../utils/openXmlZip';

const GALLERY_STYLE_STORAGE_KEY = 'ann_klee_photo_gallery_style_v1';
const MOUL_FONT = "'Khmer OS Muol Light', 'Khmer OS Moul Light', 'Khmer OS Muol', 'Moul', serif";
const SIEMREAP_FONT = "'Kantumruy Pro', 'Khmer OS Siemreap', 'Siemreap', sans-serif";

const GALLERY_STYLES = [
  { id: 'classic', label: 'ស្ដង់ដារ', accent: '#0f766e', softBg: '#f0fdfa' },
  { id: 'corkboard', label: '#09 ក្ដារស្នោ Polaroid', accent: '#92400e', softBg: '#fef3c7' },
  { id: 'monastic_rows', label: '#05 ជួរឈើសាលាវត្ត', accent: '#9a3412', softBg: '#ffedd5' }
];

const PUSHPIN_COLORS = ['#dc2626', '#eab308', '#2563eb', '#16a34a'];

const MISSING_FILTER_OPTIONS = [
  { id: 'all', label: 'បង្ហាញទាំងអស់', short: 'ទាំងអស់', badge: '', emptyMsg: '' },
  {
    id: 'missing_photo',
    label: 'ខ្វះរូប ៤×៦',
    short: 'ខ្វះរូប',
    badge: 'ខ្វះរូប ៤×៦',
    emptyMsg: 'គ្រប់សមណសិស្សមានរូបថត ៤×៦ គ្រប់អង្គហើយ!'
  },
  {
    id: 'missing_birth_cert',
    label: 'ខ្វះសំបុត្រកំណើត',
    short: 'ខ្វះសំបុត្រកំណើត',
    badge: 'ខ្វះសំបុត្រកំណើត',
    emptyMsg: 'គ្រប់សមណសិស្សមានទិន្នន័យសំបុត្រកំណើតគ្រប់អង្គហើយ!'
  },
  {
    id: 'missing_enroll_form',
    label: 'ខ្វះសុំចូលរៀន',
    short: 'ខ្វះសុំចូលរៀន',
    badge: 'ខ្វះសុំចូលរៀន',
    emptyMsg: 'គ្រប់សមណសិស្សមានទិន្នន័យពាក្យសុំចូលរៀន និងលេខទូរស័ព្ទគ្រប់អង្គហើយ!'
  }
];

const hasTextValue = (v) => Boolean(String(v ?? '').trim());

// Data-based check for Birth Certificate (ឈ្មោះសិស្ស + ថ្ងៃ/ទីកន្លែងកំណើត + ឪពុក + ម្ដាយ + ទីលំនៅឪពុកម្ដាយ)
function getMissingBirthCertReasons(s) {
  const missing = [];
  if (!hasTextValue(s?.name)) missing.push('ឈ្មោះ');
  if (!hasTextValue(s?.dob)) missing.push('ថ្ងៃកើត');
  const hasBirthplace =
    hasTextValue(s?.village) ||
    hasTextValue(s?.commune) ||
    hasTextValue(s?.district) ||
    hasTextValue(s?.province);
  if (!hasBirthplace) missing.push('ទីកន្លែងកំណើត');

  const hasFather = hasTextValue(s?.fatherName);
  const hasMother = hasTextValue(s?.motherName);
  if (!hasFather && !hasMother) missing.push('ឪពុក/ម្ដាយ');
  else if (!hasFather) missing.push('ឈ្មោះឪពុក');
  else if (!hasMother) missing.push('ឈ្មោះម្ដាយ');

  const hasParentAddress =
    hasTextValue(s?.guardianVillage) ||
    hasTextValue(s?.guardianCommune) ||
    hasTextValue(s?.guardianDistrict) ||
    hasTextValue(s?.guardianProvince) ||
    hasTextValue(s?.fatherVillage) ||
    hasTextValue(s?.fatherCommune) ||
    hasTextValue(s?.fatherDistrict) ||
    hasTextValue(s?.fatherProvince) ||
    hasTextValue(s?.motherVillage) ||
    hasTextValue(s?.motherCommune) ||
    hasTextValue(s?.motherDistrict) ||
    hasTextValue(s?.motherProvince);
  if (!hasParentAddress) missing.push('ទីលំនៅ');

  return missing;
}

// Data-based check for Enrollment Form (ឈ្មោះ + ថ្ងៃ/ទីកន្លែងកំណើត + ព័ត៌មានវត្ត/សង្ឃ/តួនាទី + លេខទូរស័ព្ទ)
function getMissingEnrollFormReasons(s) {
  const missing = [];
  const isLay =
    s?.gender === 'ប្រុស' ||
    s?.gender === 'ស្រី' ||
    s?.gender === 'គ្រហស្ថ' ||
    s?.officialGender === 'ប្រុស' ||
    s?.officialGender === 'ស្រី';
  const hasCore =
    hasTextValue(s?.name) &&
    hasTextValue(s?.dob) &&
    (hasTextValue(s?.village) ||
      hasTextValue(s?.commune) ||
      hasTextValue(s?.district) ||
      hasTextValue(s?.province));
  const hasEnrollInfo = isLay
    ? Boolean(hasTextValue(s?.studentRole) || isValidPhotoSrc(s?.enrollFormPhotoUrl))
    : Boolean(
        hasTextValue(s?.templeName) ||
          hasTextValue(s?.monkRank) ||
          hasTextValue(s?.studyPlace) ||
          hasTextValue(s?.studentRole) ||
          isValidPhotoSrc(s?.enrollFormPhotoUrl)
      );
  const hasPhone = Boolean(
    hasTextValue(s?.guardianPhone) || hasTextValue(s?.secondaryPhone) || hasTextValue(s?.thirdPhone)
  );

  if (!hasCore || !hasEnrollInfo) missing.push('ព័ត៌មានចូលរៀន');
  if (!hasPhone) missing.push('លេខទូរស័ព្ទ');

  return missing;
}

function readSavedGalleryStyle() {
  try {
    const saved = localStorage.getItem(GALLERY_STYLE_STORAGE_KEY);
    if (GALLERY_STYLES.some((s) => s.id === saved)) return saved;
  } catch {
    // ignore
  }
  return 'classic';
}

function chunkList(arr, size) {
  const safeSize = Math.max(1, size);
  const out = [];
  for (let i = 0; i < arr.length; i += safeSize) {
    out.push(arr.slice(i, i + safeSize));
  }
  return out;
}

/**
 * Reusable 4x6 Portrait Photo Modal for Students (PC + Mobile /mp):
 * - Mode 1 (`singleStudent` provided): Focused 4x6 lightbox + quick Camera / Upload / Delete for 1 student.
 * - Mode 2 (`students` array provided): Full-grade 4x6 photo gallery grid with 3 visual styles
 *   (`ស្ដង់ដារ`, `#09 ក្ដារស្នោ Polaroid`, `#05 ជួរឈើសាលាវត្ត`), search, tap-to-zoom,
 *   1-tap Camera / Upload, plus clean HD PNG Download & A4 Print.
 */
export default function StudentPhotoGalleryModal({
  isOpen,
  onClose,
  baseTitle = 'រូបថត ៤×៦ សមណសិស្ស',
  title = 'រូបថត ៤×៦ សមណសិស្ស',
  singleStudent = null,
  students = [],
  classTabs = null,
  initialClassId = 'all',
  canEdit = true,
  isMobile = false,
  useKhmerNumerals = true,
  onUpdatePhoto, // (student, nextPhotoUrl) => void
  onUpdateDocPhoto // (student, docField, nextPhotoUrl) => void
}) {
  const [search, setSearch] = useState('');
  const [zoomedStudent, setZoomedStudent] = useState(null);
  const [uploadingId, setUploadingId] = useState(null);
  const [uploadError, setUploadError] = useState('');
  const [galleryStyle, setGalleryStyle] = useState(() => readSavedGalleryStyle());
  const [exportBusy, setExportBusy] = useState('');
  const [activeClassId, setActiveClassId] = useState(() => initialClassId || 'all');
  const [missingFilter, setMissingFilter] = useState('all'); // 'all' | 'missing_photo' | 'missing_birth_cert' | 'missing_enroll_form'
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const prevOpenRef = useRef(false);
  const activeTargetRef = useRef(null);
  const activeUploadModeRef = useRef('portrait'); // 'portrait' | 'birthCertPhotoUrl' | 'enrollFormPhotoUrl'
  const uploadInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const boardExportRef = useRef(null);
  const filterMenuWrapRef = useRef(null);

  useEffect(() => {
    if (isOpen && !prevOpenRef.current) {
      setActiveClassId(initialClassId || 'all');
      setMissingFilter('all');
      setFilterMenuOpen(false);
      setSearch('');
      setUploadError('');
      setZoomedStudent(null);
    } else if (!isOpen && prevOpenRef.current) {
      setZoomedStudent(null);
      setFilterMenuOpen(false);
    }
    prevOpenRef.current = isOpen;
  }, [isOpen, initialClassId]);

  useEffect(() => {
    if (!filterMenuOpen) return undefined;
    const handleOutside = (e) => {
      if (filterMenuWrapRef.current && !filterMenuWrapRef.current.contains(e.target)) {
        setFilterMenuOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setFilterMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [filterMenuOpen]);

  const fmtNum = (n) => (useKhmerNumerals ? toKhmerDigits(n) : String(n));
  const getStudentKey = (s) => `${s?.__galleryClassId || ''}:${s?.id || s?.name || ''}`;
  const currentStyleMeta = GALLERY_STYLES.find((s) => s.id === galleryStyle) || GALLERY_STYLES[0];

  const handleSelectGalleryStyle = (styleId) => {
    setGalleryStyle(styleId);
    try {
      localStorage.setItem(GALLERY_STYLE_STORAGE_KEY, styleId);
    } catch {
      // ignore
    }
  };

  const hasClassTabs = !singleStudent && Array.isArray(classTabs) && classTabs.length > 0;

  const normalizedClassTabs = useMemo(() => {
    if (!hasClassTabs) return [];
    return classTabs.map((tab) => ({
      id: tab.id,
      label: tab.label,
      short: tab.short || tab.label,
      students: (tab.students || []).map((s) => ({
        ...s,
        __galleryClassId: tab.id,
        __galleryClassLabel: tab.label,
        __galleryClassShort: tab.short || tab.label
      }))
    }));
  }, [hasClassTabs, classTabs]);

  const allTabStudents = useMemo(() => {
    if (!hasClassTabs) return students;
    return normalizedClassTabs.flatMap((t) => t.students);
  }, [hasClassTabs, normalizedClassTabs, students]);

  const effectiveClassId = useMemo(() => {
    if (!hasClassTabs) return 'single';
    if (activeClassId === 'all') return 'all';
    return normalizedClassTabs.some((t) => t.id === activeClassId) ? activeClassId : 'all';
  }, [hasClassTabs, activeClassId, normalizedClassTabs]);

  const activeClassTabObj = useMemo(
    () => normalizedClassTabs.find((t) => t.id === effectiveClassId) || null,
    [normalizedClassTabs, effectiveClassId]
  );

  const activeStudents = useMemo(() => {
    if (singleStudent) return [singleStudent];
    if (!hasClassTabs) return students;
    if (effectiveClassId === 'all') return allTabStudents;
    return activeClassTabObj ? activeClassTabObj.students : allTabStudents;
  }, [singleStudent, hasClassTabs, students, effectiveClassId, allTabStudents, activeClassTabObj]);

  const activeMissingOption = useMemo(
    () => MISSING_FILTER_OPTIONS.find((o) => o.id === missingFilter) || MISSING_FILTER_OPTIONS[0],
    [missingFilter]
  );

  const missingFilterCounts = useMemo(() => {
    let missingPhoto = 0;
    let missingBirthCert = 0;
    let missingEnrollForm = 0;
    activeStudents.forEach((s) => {
      if (!isValidPhotoSrc(s?.photoUrl)) missingPhoto += 1;
      if (getMissingBirthCertReasons(s).length > 0) missingBirthCert += 1;
      if (getMissingEnrollFormReasons(s).length > 0) missingEnrollForm += 1;
    });
    return {
      all: activeStudents.length,
      missing_photo: missingPhoto,
      missing_birth_cert: missingBirthCert,
      missing_enroll_form: missingEnrollForm
    };
  }, [activeStudents]);

  const resolvedTitle = useMemo(() => {
    const base = !hasClassTabs
      ? title
      : (() => {
          const prefix = baseTitle || 'រូបថត ៤×៦ សមណសិស្ស';
          if (effectiveClassId === 'all') return `${prefix} — ទាំងអស់`;
          return activeClassTabObj ? `${prefix} — ${activeClassTabObj.label}` : title;
        })();
    if (missingFilter !== 'all' && activeMissingOption?.label) {
      return `${base} (${activeMissingOption.label})`;
    }
    return base;
  }, [hasClassTabs, title, baseTitle, effectiveClassId, activeClassTabObj, missingFilter, activeMissingOption]);

  const isViewingAllClasses = hasClassTabs && effectiveClassId === 'all';

  const rowChunkSize = isMobile ? 2 : 5;

  const displaySections = useMemo(() => {
    const matchesMissing = (s) => {
      if (missingFilter === 'missing_photo') return !isValidPhotoSrc(s?.photoUrl);
      if (missingFilter === 'missing_birth_cert') return getMissingBirthCertReasons(s).length > 0;
      if (missingFilter === 'missing_enroll_form') return getMissingEnrollFormReasons(s).length > 0;
      return true;
    };

    if (singleStudent) {
      return [
        {
          id: 'single',
          label: '',
          short: '',
          students: [singleStudent],
          withPhotoCount: isValidPhotoSrc(singleStudent?.photoUrl) ? 1 : 0,
          rows: [[singleStudent]]
        }
      ];
    }
    if (isViewingAllClasses) {
      return normalizedClassTabs
        .map((tab) => {
          const filteredByMissing = tab.students.filter(matchesMissing);
          const matched = filterAndRankKhmerSearch(filteredByMissing, search, (s) => [
            s?.name,
            s?.studentId,
            s?.__galleryClassLabel,
            s?.__galleryClassShort
          ]);
          return {
            id: tab.id,
            label: tab.label,
            short: tab.short,
            students: matched,
            withPhotoCount: matched.filter((s) => isValidPhotoSrc(s?.photoUrl)).length,
            rows: chunkList(matched, rowChunkSize)
          };
        })
        .filter((sec) => sec.students.length > 0);
    }
    const filteredByMissing = activeStudents.filter(matchesMissing);
    const matched = filterAndRankKhmerSearch(filteredByMissing, search, (s) => [
      s?.name,
      s?.studentId,
      s?.__galleryClassLabel,
      s?.__galleryClassShort
    ]);
    return [
      {
        id: effectiveClassId,
        label: activeClassTabObj?.label || '',
        short: activeClassTabObj?.short || '',
        students: matched,
        withPhotoCount: matched.filter((s) => isValidPhotoSrc(s?.photoUrl)).length,
        rows: chunkList(matched, rowChunkSize)
      }
    ];
  }, [
    singleStudent,
    isViewingAllClasses,
    normalizedClassTabs,
    missingFilter,
    search,
    rowChunkSize,
    activeStudents,
    effectiveClassId,
    activeClassTabObj
  ]);

  const filteredList = useMemo(
    () => displaySections.flatMap((sec) => sec.students),
    [displaySections]
  );

  const classBarItems = useMemo(() => {
    if (!hasClassTabs) return [];
    const allPhotoCount = allTabStudents.filter((s) => isValidPhotoSrc(s?.photoUrl)).length;
    return [
      {
        id: 'all',
        label: 'ទាំងអស់',
        short: 'ទាំងអស់',
        count: allTabStudents.length,
        photoCount: allPhotoCount
      },
      ...normalizedClassTabs.map((tab) => ({
        id: tab.id,
        label: tab.label,
        short: tab.short,
        count: tab.students.length,
        photoCount: tab.students.filter((s) => isValidPhotoSrc(s?.photoUrl)).length
      }))
    ];
  }, [hasClassTabs, allTabStudents, normalizedClassTabs]);

  if (!isOpen) return null;

  const focusStudent = singleStudent || zoomedStudent;
  const withPhotoCount = activeStudents.filter((s) => isValidPhotoSrc(s?.photoUrl)).length;

  const triggerPick = (student, useCamera = false, mode = 'portrait') => {
    if (!canEdit || uploadingId) return;
    setUploadError('');
    activeTargetRef.current = student;
    activeUploadModeRef.current = mode || 'portrait';
    if (useCamera) {
      cameraInputRef.current?.click();
    } else {
      uploadInputRef.current?.click();
    }
  };

  const handleFileChange = async (file) => {
    const target = activeTargetRef.current;
    const uploadMode = activeUploadModeRef.current || 'portrait';
    if (!file || !target) return;
    const targetKey = getStudentKey(target);
    setUploadingId(targetKey);
    setUploadError('');
    try {
      const isDocUpload =
        (uploadMode === 'birthCertPhotoUrl' || uploadMode === 'enrollFormPhotoUrl') &&
        typeof onUpdateDocPhoto === 'function';

      if (isDocUpload) {
        const oldUrl = target[uploadMode] || '';
        const isEnroll = uploadMode === 'enrollFormPhotoUrl';
        const { publicUrl } = await uploadDocumentPhotoToStorage(file, {
          category: 'students',
          entityHint: `${target.studentId || target.id || 'student'}_${isEnroll ? 'enroll' : 'birthcert'}`
        });
        onUpdateDocPhoto(target, uploadMode, publicUrl);
        if (zoomedStudent && getStudentKey(zoomedStudent) === targetKey) {
          setZoomedStudent({ ...zoomedStudent, [uploadMode]: publicUrl });
        }
        if (oldUrl && oldUrl !== publicUrl) {
          deletePhotoFromStorageByUrl(oldUrl).catch(() => {});
        }
      } else {
        const oldUrl = target.photoUrl || '';
        const { publicUrl } = await uploadPortrait4x6ToStorage(file, {
          category: 'students',
          entityHint: target.studentId || target.id || 'student'
        });
        if (typeof onUpdatePhoto === 'function') {
          onUpdatePhoto(target, publicUrl);
        }
        if (zoomedStudent && getStudentKey(zoomedStudent) === targetKey) {
          setZoomedStudent({ ...zoomedStudent, photoUrl: publicUrl });
        }
        if (oldUrl && oldUrl !== publicUrl) {
          deletePhotoFromStorageByUrl(oldUrl).catch(() => {});
        }
      }
    } catch (err) {
      setUploadError(err?.message || '⚠️ មិនអាច Upload រូបថតបានទេ សូមសាកម្ដងទៀត!');
    } finally {
      setUploadingId(null);
      activeTargetRef.current = null;
      activeUploadModeRef.current = 'portrait';
    }
  };

  const handleDeletePhoto = (student) => {
    if (!canEdit || !student?.photoUrl) return;
    if (!window.confirm(`លុបរូបថត ៤×៦ របស់ «${student.name}» មែនទេ?`)) return;
    const oldUrl = student.photoUrl;
    if (typeof onUpdatePhoto === 'function') {
      onUpdatePhoto(student, '');
    }
    if (zoomedStudent && getStudentKey(zoomedStudent) === getStudentKey(student)) {
      setZoomedStudent({ ...zoomedStudent, photoUrl: '' });
    }
    deletePhotoFromStorageByUrl(oldUrl).catch(() => {});
  };

  // Build clean offscreen printable/exportable poster clone (strips Camera/Upload controls & adds official header)
  const buildCleanBoardClone = () => {
    const src = boardExportRef.current;
    if (!src) return null;

    const wrapper = document.createElement('div');
    wrapper.style.width = '980px';
    wrapper.style.backgroundColor = '#ffffff';
    wrapper.style.color = '#0f172a';
    wrapper.style.padding = '18px 22px 22px';
    wrapper.style.boxSizing = 'border-box';
    wrapper.style.fontFamily = SIEMREAP_FONT;

    const hdr = document.createElement('div');
    hdr.style.display = 'flex';
    hdr.style.alignItems = 'center';
    hdr.style.justifyContent = 'space-between';
    hdr.style.gap = '12px';
    hdr.style.paddingBottom = '10px';
    hdr.style.marginBottom = '12px';
    hdr.style.borderBottom =
      galleryStyle === 'monastic_rows'
        ? '2px solid #9a3412'
        : galleryStyle === 'corkboard'
          ? '2px solid #92400e'
          : '1.5px solid #cbd5e1';

    const leftBrand = document.createElement('div');
    leftBrand.style.display = 'flex';
    leftBrand.style.alignItems = 'center';
    leftBrand.style.gap = '9px';
    leftBrand.innerHTML = `
      <img src="/logo-header.png" alt="" width="40" height="40" style="border-radius:50%;border:1.5px solid #f59e0b;background:#ffffff;padding:2px;object-fit:contain;flex-shrink:0;" />
      <div style="line-height:1.6;">
        <div style="font-family:${MOUL_FONT};font-size:11px;color:#0f172a;">ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង</div>
        <div style="font-family:${MOUL_FONT};font-size:10px;color:#92400e;">ក្រុងកំពង់ចាម</div>
      </div>
    `;

    const centerTitle = document.createElement('div');
    centerTitle.style.textAlign = 'center';
    centerTitle.innerHTML = `
      <div style="font-family:${MOUL_FONT};font-size:14px;color:${
        galleryStyle === 'monastic_rows' ? '#9a3412' : galleryStyle === 'corkboard' ? '#78350f' : '#0f766e'
      };">${resolvedTitle}</div>
      <div style="font-size:11px;font-weight:700;color:#475569;">សរុប៖ ${fmtNum(filteredList.length)} អង្គ/នាក់</div>
    `;

    const rightSpacer = document.createElement('div');
    rightSpacer.style.width = '180px';
    rightSpacer.style.textAlign = 'right';
    rightSpacer.style.fontSize = '10.5px';
    rightSpacer.style.fontWeight = '700';
    rightSpacer.style.color = '#64748b';
    rightSpacer.textContent =
      missingFilter === 'all'
        ? `មានរូប៖ ${fmtNum(withPhotoCount)} / ${fmtNum(activeStudents.length)}`
        : `${activeMissingOption.short}៖ ${fmtNum(missingFilterCounts[missingFilter] ?? 0)} / ${fmtNum(activeStudents.length)}`;

    hdr.appendChild(leftBrand);
    hdr.appendChild(centerTitle);
    hdr.appendChild(rightSpacer);
    wrapper.appendChild(hdr);

    const clonedBoard = src.cloneNode(true);
    clonedBoard.style.overflow = 'visible';
    clonedBoard.style.maxHeight = 'none';
    clonedBoard.style.height = 'auto';
    clonedBoard.querySelectorAll('.no-print').forEach((n) => n.remove());
    wrapper.appendChild(clonedBoard);

    return wrapper;
  };

  const handleDownloadBoardPng = async () => {
    if (exportBusy || !boardExportRef.current) return;
    setExportBusy('png');
    setUploadError('');
    const host = document.createElement('div');
    host.style.position = 'fixed';
    host.style.left = '-10000px';
    host.style.top = '0';
    host.style.width = '980px';
    host.style.backgroundColor = '#ffffff';
    host.style.zIndex = '-9999';
    host.style.pointerEvents = 'none';

    try {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
      const wrapper = buildCleanBoardClone();
      if (!wrapper) throw new Error('រកមិនឃើញផ្ទាំងរូបថតសម្រាប់ទាញយកទេ');
      host.appendChild(wrapper);
      document.body.appendChild(host);
      await new Promise((r) => setTimeout(r, 90));

      const estHeight = Math.max(wrapper.scrollHeight || 1000, 1000);
      const baseScale = isMobile ? 1.7 : 2;
      const maxPixels = isMobile ? 13500000 : 45000000;
      const safeScale = Math.min(baseScale, Math.max(1, Math.sqrt(maxPixels / (980 * estHeight))));

      const mod = await import('html2canvas');
      const html2canvas = mod.default || mod;
      const canvas = await html2canvas(wrapper, {
        scale: safeScale,
        useCORS: true,
        allowTaint: false,
        backgroundColor: '#ffffff',
        logging: false
      });

      const styleSuffix =
        galleryStyle === 'corkboard'
          ? '_ក្ដារស្នោ'
          : galleryStyle === 'monastic_rows'
            ? '_ជួរឈើសាលាវត្ត'
            : '';
      const filename = `${String(resolvedTitle || 'រូបថតសមណសិស្ស').replace(/[\\/:*?"<>|]/g, '_')}${styleSuffix}.png`;

      await new Promise((resolve, reject) => {
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('មិនអាចបង្កើតរូបភាព PNG បានទេ'));
              return;
            }
            triggerBlobDownload(blob, filename, 'image/png');
            resolve();
          },
          'image/png',
          1
        );
      });
      canvas.width = 0;
      canvas.height = 0;
    } catch (err) {
      setUploadError(err?.message || '⚠️ មិនអាចទាញយក PNG បានទេ');
    } finally {
      host.remove();
      setExportBusy('');
    }
  };

  const handlePrintBoard = () => {
    if (!boardExportRef.current) return;
    const wrapper = buildCleanBoardClone();
    if (!wrapper) return;

    const existingPortal = document.getElementById('student-photo-board-print-portal');
    if (existingPortal) existingPortal.remove();
    const existingStyle = document.getElementById('student-photo-board-print-style');
    if (existingStyle) existingStyle.remove();

    const styleEl = document.createElement('style');
    styleEl.id = 'student-photo-board-print-style';
    styleEl.textContent = `
      @page { size: A4 portrait; margin: 10mm; }
      @media screen { #student-photo-board-print-portal { display: none !important; } }
      @media print {
        html, body {
          margin: 0 !important;
          padding: 0 !important;
          background: #ffffff !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        body > *:not(#student-photo-board-print-portal) { display: none !important; }
        #student-photo-board-print-portal {
          display: block !important;
          width: 100% !important;
          background: #ffffff !important;
        }
        #student-photo-board-print-portal > div {
          width: 100% !important;
          padding: 0 !important;
        }
        #student-photo-board-print-portal .no-print { display: none !important; }
        #student-photo-board-print-portal .photo-board-row { break-inside: avoid; page-break-inside: avoid; }
        #student-photo-board-print-portal .photo-board-section-hdr { break-after: avoid; page-break-after: avoid; }
      }
    `;

    const portal = document.createElement('div');
    portal.id = 'student-photo-board-print-portal';
    portal.appendChild(wrapper);
    document.head.appendChild(styleEl);
    document.body.appendChild(portal);

    const cleanup = () => {
      portal.remove();
      styleEl.remove();
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => window.print());
    });
  };

  const renderMissingDocPill = (stu) => {
    if (missingFilter === 'all') return null;
    let text = activeMissingOption?.badge || '';
    if (missingFilter === 'missing_birth_cert') {
      const reasons = getMissingBirthCertReasons(stu);
      text = reasons.length > 0 ? `ខ្វះ ${reasons.join(' • ')}` : activeMissingOption.badge;
    } else if (missingFilter === 'missing_enroll_form') {
      const reasons = getMissingEnrollFormReasons(stu);
      text = reasons.length > 0 ? `ខ្វះ ${reasons.join(' • ')}` : activeMissingOption.badge;
    }
    if (!text) return null;
    return (
      <span
        title={text}
        style={{
          fontSize: 9.5,
          fontWeight: 800,
          color: '#b91c1c',
          background: '#fef2f2',
          border: '1px solid #fecaca',
          borderRadius: 999,
          padding: '1px 7px',
          lineHeight: 1.45,
          maxWidth: '100%',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          boxSizing: 'border-box'
        }}
      >
        {text}
      </span>
    );
  };

  const renderEditActionRow = (stu) => {
    if (!canEdit) return null;
    return (
      <div className="no-print" style={{ display: 'flex', gap: 4, width: '100%' }}>
        <button
          type="button"
          disabled={Boolean(uploadingId)}
          onClick={() => triggerPick(stu, true, 'portrait')}
          style={{
            flex: 1,
            height: 27,
            borderRadius: 7,
            border: 'none',
            background: '#0f766e',
            color: '#ffffff',
            fontSize: 10.8,
            fontWeight: 700,
            fontFamily: 'inherit',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 3,
            cursor: 'pointer'
          }}
          title="ថតរូប ៤×៦ ភ្លាម"
        >
          <Camera size={11.5} /> ថត
        </button>
        <button
          type="button"
          disabled={Boolean(uploadingId)}
          onClick={() => triggerPick(stu, false, 'portrait')}
          style={{
            flex: 1,
            height: 27,
            borderRadius: 7,
            border: '1px solid #cbd5e1',
            background: '#ffffff',
            color: '#0f172a',
            fontSize: 10.8,
            fontWeight: 700,
            fontFamily: 'inherit',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 3,
            cursor: 'pointer'
          }}
          title="Upload រូប ៤×៦"
        >
          <Upload size={11.5} /> Upload
        </button>
      </div>
    );
  };

  const renderFilterDropdown = () => {
    const isFiltered = missingFilter !== 'all';
    const activeCount = missingFilterCounts[missingFilter] ?? 0;
    return (
      <div
        ref={filterMenuWrapRef}
        className="no-print"
        style={{ position: 'relative', flexShrink: 0 }}
      >
        <button
          type="button"
          onClick={() => setFilterMenuOpen((prev) => !prev)}
          aria-expanded={filterMenuOpen}
          aria-haspopup="listbox"
          style={{
            height: isMobile ? 36 : 33,
            padding: isMobile ? '0 9px' : '0 11px',
            borderRadius: isMobile ? 9 : 8,
            border: isFiltered ? '1.5px solid #dc2626' : '1px solid #cbd5e1',
            background: isFiltered ? '#fef2f2' : '#ffffff',
            color: isFiltered ? '#b91c1c' : '#334155',
            fontSize: isMobile ? 11.4 : 12,
            fontWeight: 700,
            fontFamily: 'inherit',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            boxShadow: isFiltered ? '0 1px 4px rgba(220, 38, 38, 0.14)' : 'none'
          }}
          title="ត្រងសិស្សខ្វះឯកសារ (រូប / សំបុត្រកំណើត / សុំចូលរៀន)"
        >
          <Filter size={13} color={isFiltered ? '#dc2626' : '#64748b'} />
          <span>{isFiltered ? activeMissingOption.short : 'ត្រងខ្វះ'}</span>
          {isFiltered && (
            <span
              style={{
                fontSize: 10.2,
                fontWeight: 800,
                padding: '1px 5.5px',
                borderRadius: 999,
                background: '#dc2626',
                color: '#ffffff'
              }}
            >
              {fmtNum(activeCount)}
            </span>
          )}
          <ChevronDown
            size={13.5}
            style={{
              transform: filterMenuOpen ? 'rotate(180deg)' : 'none',
              transition: 'transform 0.15s ease'
            }}
          />
        </button>

        {filterMenuOpen && (
          <div
            role="listbox"
            style={{
              position: 'absolute',
              top: 'calc(100% + 6px)',
              right: 0,
              minWidth: isMobile ? 220 : 238,
              background: '#ffffff',
              border: '1px solid #cbd5e1',
              borderRadius: 12,
              boxShadow: '0 14px 36px rgba(15, 23, 42, 0.18)',
              padding: 5,
              zIndex: 80,
              display: 'flex',
              flexDirection: 'column',
              gap: 3
            }}
          >
            <div
              style={{
                fontSize: 10.6,
                fontWeight: 800,
                color: '#64748b',
                padding: '4px 9px 5px',
                borderBottom: '1px solid #f1f5f9',
                marginBottom: 2
              }}
            >
              ត្រងសមណសិស្សខ្វះឯកសារ
            </div>
            {MISSING_FILTER_OPTIONS.map((opt) => {
              const selected = missingFilter === opt.id;
              const cnt = missingFilterCounts[opt.id] ?? 0;
              const isMissingOpt = opt.id !== 'all';
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    setMissingFilter(opt.id);
                    setFilterMenuOpen(false);
                  }}
                  style={{
                    width: '100%',
                    padding: '7px 9px',
                    borderRadius: 8,
                    border: 'none',
                    background: selected
                      ? isMissingOpt
                        ? '#fef2f2'
                        : '#f0fdfa'
                      : 'transparent',
                    color: selected
                      ? isMissingOpt
                        ? '#b91c1c'
                        : '#0f766e'
                      : '#1e293b',
                    fontSize: 12.2,
                    fontWeight: selected ? 800 : 600,
                    fontFamily: 'inherit',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    cursor: 'pointer',
                    textAlign: 'left'
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                    <span
                      style={{
                        width: 15,
                        height: 15,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}
                    >
                      {selected ? <Check size={13.5} /> : null}
                    </span>
                    <span style={{ whiteSpace: 'nowrap' }}>{opt.label}</span>
                  </span>
                  <span
                    style={{
                      fontSize: 10.8,
                      fontWeight: 800,
                      padding: '1px 7px',
                      borderRadius: 999,
                      background: isMissingOpt
                        ? cnt > 0
                          ? selected
                            ? '#dc2626'
                            : '#fee2e2'
                          : '#dcfce7'
                        : '#f1f5f9',
                      color: isMissingOpt
                        ? cnt > 0
                          ? selected
                            ? '#ffffff'
                            : '#b91c1c'
                          : '#15803d'
                        : '#475569'
                    }}
                  >
                    {fmtNum(cnt)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderPhotoBox = (stu, { width = 86, height = 106, borderRadius = 9, borderColor = '#0f766e' } = {}) => {
    const stuKey = getStudentKey(stu);
    const isBusy = uploadingId === stuKey;
    const hasPhoto = isValidPhotoSrc(stu.photoUrl);
    return (
      <button
        type="button"
        onClick={() => setZoomedStudent(stu)}
        style={{
          width,
          height,
          borderRadius,
          border: hasPhoto ? `1.5px solid ${borderColor}` : '1.5px dashed #cbd5e1',
          background: '#ffffff',
          overflow: 'hidden',
          padding: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          position: 'relative',
          color: '#94a3b8',
          flexShrink: 0
        }}
        title="ចុចមើលធំ"
      >
        {isBusy ? (
          <RefreshCw size={20} color="#0f766e" />
        ) : hasPhoto ? (
          <>
            <img
              src={stu.photoUrl}
              alt={stu.name}
              crossOrigin="anonymous"
              loading="lazy"
              style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top center', display: 'block' }}
            />
            <span
              className="no-print"
              style={{
                position: 'absolute',
                right: 4,
                bottom: 4,
                width: 20,
                height: 20,
                borderRadius: 6,
                background: 'rgba(15,23,42,0.58)',
                color: '#ffffff',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <ZoomIn size={11} />
            </span>
          </>
        ) : (
          <>
            <User size={26} />
            <span style={{ fontSize: 10, fontWeight: 700, marginTop: 3 }}>៤×៦</span>
          </>
        )}
      </button>
    );
  };

  const modalNode = (
    <div
      className="no-print"
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) {
          if (zoomedStudent && !singleStudent) setZoomedStudent(null);
          else onClose?.();
        }
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 2300,
        background: 'rgba(15, 23, 42, 0.68)',
        display: 'flex',
        alignItems: isMobile ? 'flex-end' : 'center',
        justifyContent: 'center',
        padding: isMobile ? 0 : 16
      }}
    >
      {/* Hidden global file inputs for camera & gallery */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) handleFileChange(f);
        }}
      />
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) handleFileChange(f);
        }}
      />

      {focusStudent ? (
        /* Single Student 4x6 Lightbox + Quick Upload Card */
        <div
          style={{
            width: '100%',
            maxWidth: isMobile ? '100%' : 390,
            background: '#ffffff',
            color: '#0f172a',
            borderRadius: isMobile ? '20px 20px 0 0' : 18,
            padding: isMobile ? '18px 16px 26px' : 22,
            boxShadow: '0 24px 60px rgba(15, 23, 42, 0.4)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 13
          }}
        >
          <div style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {focusStudent.name}
              </div>
              <div style={{ fontSize: 12, color: '#64748b' }}>
                {focusStudent.__galleryClassLabel ? `${focusStudent.__galleryClassLabel} • ` : ''}
                {focusStudent.studentId ? `ID: ${focusStudent.studentId}` : 'មិនទាន់មាន ID'}
                {focusStudent.dob ? ` • កើត ${fmtNum(focusStudent.dob)}` : ''}
              </div>
            </div>
            <button
              type="button"
              onClick={() => (singleStudent ? onClose?.() : setZoomedStudent(null))}
              style={{ width: 34, height: 34, borderRadius: 9, border: '1px solid #e2e8f0', background: '#f8fafc', color: '#334155', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 }}
            >
              <X size={18} />
            </button>
          </div>

          {uploadError && (
            <div style={{ width: '100%', background: '#fef2f2', border: '1.5px solid #f87171', color: '#b91c1c', borderRadius: 11, padding: '10px 12px', fontSize: 12.6, fontWeight: 700, display: 'flex', alignItems: 'flex-start', gap: 7, boxSizing: 'border-box' }}>
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{uploadError}</span>
            </div>
          )}

          <div
            style={{
              width: 210,
              height: 258,
              borderRadius: 12,
              border: isValidPhotoSrc(focusStudent.photoUrl) ? '2px solid #0f766e' : '2px dashed #94a3b8',
              background: '#f8fafc',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#94a3b8'
            }}
          >
            {uploadingId === getStudentKey(focusStudent) ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, color: '#0f766e' }}>
                <RefreshCw size={28} />
                <span style={{ fontSize: 12.5, fontWeight: 700 }}>កំពុង Upload រូប...</span>
              </div>
            ) : isValidPhotoSrc(focusStudent.photoUrl) ? (
              <img
                src={focusStudent.photoUrl}
                alt={focusStudent.name}
                crossOrigin="anonymous"
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            ) : (
              <>
                <User size={46} />
                <span style={{ fontSize: 13, fontWeight: 700, marginTop: 6 }}>មិនទាន់មានរូបថត ៤×៦</span>
              </>
            )}
          </div>

          {canEdit && (
            <div style={{ width: '100%', display: 'flex', gap: 8 }}>
              <button
                type="button"
                disabled={Boolean(uploadingId)}
                onClick={() => triggerPick(focusStudent, true)}
                style={{
                  flex: 1,
                  height: 42,
                  borderRadius: 11,
                  border: 'none',
                  background: 'linear-gradient(135deg, #0f766e 0%, #0d9488 100%)',
                  color: '#ffffff',
                  fontSize: 13.5,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  cursor: 'pointer'
                }}
              >
                <Camera size={16} /> ថតភ្លាម
              </button>
              <button
                type="button"
                disabled={Boolean(uploadingId)}
                onClick={() => triggerPick(focusStudent, false)}
                style={{
                  flex: 1,
                  height: 42,
                  borderRadius: 11,
                  border: '1.5px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#0f172a',
                  fontSize: 13.5,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  cursor: 'pointer'
                }}
              >
                <Upload size={16} /> Upload រូប
              </button>
              {isValidPhotoSrc(focusStudent.photoUrl) && (
                <button
                  type="button"
                  disabled={Boolean(uploadingId)}
                  onClick={() => handleDeletePhoto(focusStudent)}
                  title="លុបរូបថត"
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 11,
                    border: '1.5px solid #fecaca',
                    background: '#fef2f2',
                    color: '#dc2626',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer'
                  }}
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        /* Full-Grade 4x6 Photo Gallery Modal (Classic + #09 Corkboard Polaroid + #05 Monastic Wood Rows) */
        <div
          style={{
            width: '100%',
            maxWidth: isMobile ? '100%' : 960,
            maxHeight: '92dvh',
            background: '#ffffff',
            color: '#0f172a',
            borderRadius: isMobile ? '20px 20px 0 0' : 18,
            padding: isMobile ? '14px 12px 20px' : '18px 22px',
            boxShadow: '0 24px 60px rgba(15, 23, 42, 0.4)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10
          }}
        >
          {/* Top Header Row + PNG / Print + Close */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: isMobile ? 14.8 : 16, fontWeight: 800, color: '#0f172a' }}>{resolvedTitle}</div>
              <div style={{ fontSize: 12, color: '#64748b' }}>
                {missingFilter === 'all' ? (
                  <>
                    មានរូបថត៖ <strong style={{ color: '#0f766e' }}>{fmtNum(withPhotoCount)} / {fmtNum(activeStudents.length)}</strong> អង្គ/នាក់ • ផ្ទុកលើ Supabase Storage
                  </>
                ) : (
                  <>
                    {activeMissingOption.label}៖{' '}
                    <strong style={{ color: '#dc2626' }}>{fmtNum(missingFilterCounts[missingFilter] ?? 0)} / {fmtNum(activeStudents.length)}</strong> អង្គ/នាក់ • ផ្ទុកលើ Supabase Storage
                  </>
                )}
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button
                type="button"
                disabled={Boolean(exportBusy)}
                onClick={handleDownloadBoardPng}
                title="ទាញយកផ្ទាំងរូបថតជា PNG"
                style={{
                  height: 32,
                  padding: '0 10px',
                  borderRadius: 8,
                  border: 'none',
                  background: '#0284c7',
                  color: '#ffffff',
                  fontSize: 11.8,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  cursor: exportBusy ? 'wait' : 'pointer'
                }}
              >
                <ImageIcon size={13.5} />
                <span>{exportBusy === 'png' ? 'កំពុងថត...' : 'PNG'}</span>
              </button>
              <button
                type="button"
                onClick={handlePrintBoard}
                title="ព្រីនផ្ទាំងរូបថត A4"
                style={{
                  height: 32,
                  padding: '0 10px',
                  borderRadius: 8,
                  border: 'none',
                  background: '#0f172a',
                  color: '#ffffff',
                  fontSize: 11.8,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  cursor: 'pointer'
                }}
              >
                <Printer size={13.5} />
                <span>Print</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                style={{ width: 32, height: 32, borderRadius: 8, border: '1px solid #e2e8f0', background: '#f8fafc', color: '#334155', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
              >
                <X size={17} />
              </button>
            </div>
          </div>

          {uploadError && (
            <div style={{ background: '#fef2f2', border: '1.5px solid #f87171', color: '#b91c1c', borderRadius: 11, padding: '9px 12px', fontSize: 12.6, fontWeight: 700, display: 'flex', alignItems: 'flex-start', gap: 7 }}>
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{uploadError}</span>
            </div>
          )}

          {/* Class Tabs Bar (ទាំងអស់ / All + Each Class) + PC Missing Filter List Dropdown */}
          {hasClassTabs && (
            <div
              className="no-print"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: isMobile ? 0 : 8,
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: 11,
                padding: isMobile ? '3px' : '5px 6px',
                flexShrink: 0
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: isMobile ? 3 : 6,
                  overflowX: 'auto',
                  WebkitOverflowScrolling: 'touch',
                  scrollbarWidth: 'none',
                  flex: '1 1 auto',
                  minWidth: 0
                }}
              >
                {classBarItems.map((tab) => {
                  const isActive = effectiveClassId === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveClassId(tab.id)}
                      title={`${tab.label} • មានរូប ${fmtNum(tab.photoCount)} / ${fmtNum(tab.count)}`}
                      style={{
                        flexShrink: 0,
                        height: isMobile ? 30 : 33,
                        padding: isMobile ? '0 6px' : '0 12px',
                        borderRadius: 8,
                        border: isActive ? `1px solid ${currentStyleMeta.accent}` : '1px solid #e2e8f0',
                        background: isActive ? currentStyleMeta.accent : '#ffffff',
                        color: isActive ? '#ffffff' : '#334155',
                        fontSize: isMobile ? 10.6 : 12.2,
                        fontWeight: 700,
                        fontFamily: 'inherit',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: isMobile ? 3.5 : 6,
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        boxShadow: isActive ? '0 2px 6px rgba(15, 23, 42, 0.14)' : 'none',
                        transition: 'background 0.15s ease, color 0.15s ease, border-color 0.15s ease'
                      }}
                    >
                      <span>{isMobile ? tab.short : tab.label}</span>
                      <span
                        style={{
                          fontSize: isMobile ? 9.4 : 10.6,
                          fontWeight: 800,
                          padding: isMobile ? '1px 4.5px' : '1px 6px',
                          borderRadius: 999,
                          background: isActive ? 'rgba(255,255,255,0.22)' : '#f1f5f9',
                          color: isActive ? '#ffffff' : '#475569'
                        }}
                      >
                        {fmtNum(tab.count)}
                      </span>
                    </button>
                  );
                })}
              </div>

              {!isMobile && renderFilterDropdown()}
            </div>
          )}

          {/* Search Bar + Mobile Filter List + 3-Style Switcher (`ស្ដង់ដារ`, `#09 ក្ដារស្នោ Polaroid`, `#05 ជួរឈើសាលាវត្ត`) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: '1 1 210px', minWidth: 0 }}>
              <div style={{ position: 'relative', flex: '1 1 auto', minWidth: 0 }}>
                <Search size={15} color="#64748b" style={{ position: 'absolute', left: 11, top: 10, pointerEvents: 'none' }} />
                <input
                  type="text"
                  placeholder="ស្វែងរកឈ្មោះ ឬ ID សម្គាល់..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  style={{ width: '100%', height: 36, padding: '0 12px 0 34px', borderRadius: 9, border: '1.5px solid #cbd5e1', fontSize: 13, fontFamily: 'inherit', boxSizing: 'border-box', background: '#f8fafc', color: '#0f172a' }}
                />
              </div>
              {(isMobile || !hasClassTabs) && renderFilterDropdown()}
            </div>

            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                background: '#f1f5f9',
                border: '1px solid #e2e8f0',
                borderRadius: 10,
                padding: 3,
                overflowX: 'auto',
                maxWidth: '100%'
              }}
            >
              {GALLERY_STYLES.map((st) => {
                const active = galleryStyle === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => handleSelectGalleryStyle(st.id)}
                    style={{
                      padding: isMobile ? '5px 8px' : '5px 11px',
                      borderRadius: 7,
                      border: 'none',
                      background: active ? st.accent : 'transparent',
                      color: active ? '#ffffff' : '#334155',
                      fontSize: isMobile ? 11 : 11.8,
                      fontWeight: 700,
                      fontFamily: 'inherit',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {st.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scrollable Styled Board Viewport */}
          <div style={{ overflowY: 'auto', flex: '1 1 auto', minHeight: 0, padding: '2px 2px 4px' }}>
            <div ref={boardExportRef}>
              {filteredList.length === 0 ? (
                <div
                  style={{
                    padding: '44px 16px',
                    textAlign: 'center',
                    borderRadius: 12,
                    border: missingFilter !== 'all' && !search.trim() ? '1.5px dashed #86efac' : '1.5px dashed #cbd5e1',
                    background: missingFilter !== 'all' && !search.trim() ? '#f0fdf4' : '#f8fafc',
                    color: missingFilter !== 'all' && !search.trim() ? '#15803d' : '#64748b',
                    fontSize: 13.5,
                    fontWeight: 700
                  }}
                >
                  {search.trim()
                    ? 'មិនមានសមណសិស្សត្រូវនឹងពាក្យស្វែងរកទេ'
                    : missingFilter !== 'all' && activeMissingOption?.emptyMsg
                      ? activeMissingOption.emptyMsg
                      : 'មិនទាន់មានទិន្នន័យសមណសិស្សក្នុងថ្នាក់នេះទេ'}
                </div>
              ) : galleryStyle === 'corkboard' ? (
                /* =============================================================
                   #09 ក្ដារស្នោ Polaroid (Wooden Corkboard + Pushpins + Wooden Shelves)
                   ============================================================= */
                <div
                  style={{
                    background: 'linear-gradient(135deg, #8b5a2b 0%, #6b421f 100%)',
                    padding: isMobile ? 8 : 12,
                    borderRadius: 14,
                    boxSizing: 'border-box'
                  }}
                >
                  <div
                    style={{
                      backgroundColor: '#d9b282',
                      backgroundImage:
                        'radial-gradient(rgba(120,72,28,0.22) 1.4px, transparent 1.4px), radial-gradient(rgba(160,104,48,0.16) 1px, transparent 1px)',
                      backgroundSize: '18px 18px, 11px 11px',
                      backgroundPosition: '0 0, 5px 5px',
                      borderRadius: 7,
                      border: '1.5px solid #5c3a1e',
                      padding: isMobile ? '14px 8px 12px' : '18px 14px 16px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: isMobile ? 16 : 20
                    }}
                  >
                    {displaySections.map((section) => (
                      <div key={section.id} style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 14 : 18 }}>
                        {isViewingAllClasses && section.label && (
                          <div
                            className="photo-board-section-hdr"
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 8,
                              padding: '6px 12px',
                              borderRadius: 7,
                              background: 'linear-gradient(180deg, #6b3f17 0%, #4a2a0d 100%)',
                              border: '1.5px solid #3b2009',
                              boxShadow: '0 3px 6px rgba(66, 40, 14, 0.28)'
                            }}
                          >
                            <span style={{ fontFamily: MOUL_FONT, fontSize: isMobile ? 11.4 : 12.2, color: '#fef3c7' }}>
                              {section.label}
                            </span>
                            <span
                              style={{
                                fontSize: 10.5,
                                fontWeight: 800,
                                color: '#fef3c7',
                                background: 'rgba(255,255,255,0.16)',
                                padding: '2px 9px',
                                borderRadius: 999
                              }}
                            >
                              {missingFilter === 'all'
                                ? `មានរូប ${fmtNum(section.withPhotoCount)} / ${fmtNum(section.students.length)} អង្គ`
                                : `${activeMissingOption.short} ${fmtNum(section.students.length)} អង្គ`}
                            </span>
                          </div>
                        )}
                        {section.rows.map((rowStudents, rowIdx) => (
                          <div key={`${section.id}-r-${rowIdx}`} className="photo-board-row" style={{ display: 'flex', flexDirection: 'column' }}>
                            <div
                              style={{
                                display: 'grid',
                                gridTemplateColumns: `repeat(${rowChunkSize}, minmax(0, 1fr))`,
                                gap: isMobile ? 10 : 14,
                                padding: isMobile ? '0 2px' : '0 8px'
                              }}
                            >
                              {rowStudents.map((stu, cIdx) => {
                                const globalIdx = rowIdx * rowChunkSize + cIdx;
                                const stuKey = `${getStudentKey(stu)}:${globalIdx}`;
                                const tiltDeg = isMobile ? 0 : cIdx % 2 === 0 ? -1.1 : 1.1;
                                const pinColor = PUSHPIN_COLORS[globalIdx % PUSHPIN_COLORS.length];
                                return (
                                  <div
                                    key={stuKey}
                                    style={{
                                      position: 'relative',
                                      backgroundColor: '#ffffff',
                                      padding: isMobile ? '9px 7px 8px' : '10px 8px 9px',
                                      borderRadius: 4,
                                      boxShadow: '0 6px 14px rgba(66, 40, 14, 0.28)',
                                      transform: tiltDeg ? `rotate(${tiltDeg}deg)` : undefined,
                                      display: 'flex',
                                      flexDirection: 'column',
                                      alignItems: 'center',
                                      gap: 6,
                                      boxSizing: 'border-box'
                                    }}
                                  >
                                    {/* Pushpin at top center */}
                                    <span
                                      aria-hidden="true"
                                      style={{
                                        position: 'absolute',
                                        top: -6,
                                        left: '50%',
                                        transform: 'translateX(-50%)',
                                        width: 12,
                                        height: 12,
                                        borderRadius: '50%',
                                        backgroundColor: pinColor,
                                        border: '1.5px solid rgba(0,0,0,0.3)',
                                        boxShadow: '0 2px 4px rgba(0,0,0,0.32)'
                                      }}
                                    />
                                    {renderPhotoBox(stu, {
                                      width: isMobile ? 96 : 112,
                                      height: isMobile ? 116 : 134,
                                      borderRadius: 3,
                                      borderColor: '#cbd5e1'
                                    })}
                                    <div style={{ textAlign: 'center', width: '100%', minWidth: 0 }}>
                                      <div style={{ fontSize: 12.2, fontWeight: 800, color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                        {fmtNum(globalIdx + 1)}. {stu.name}
                                      </div>
                                      <div style={{ fontSize: 10.2, fontWeight: 700, color: '#92400e', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                        {stu.studentId ? `ID: ${stu.studentId}` : 'គ្មាន ID'}
                                        {isViewingAllClasses && stu.__galleryClassShort ? ` • ${stu.__galleryClassShort}` : ''}
                                      </div>
                                    </div>
                                    {renderMissingDocPill(stu)}
                                    {renderEditActionRow(stu)}
                                  </div>
                                );
                              })}
                            </div>
                            {/* Wooden Display Shelf Ledge */}
                            <div
                              style={{
                                height: 10,
                                marginTop: 7,
                                borderRadius: 3,
                                background: 'linear-gradient(180deg, #b87b42 0%, #7c4a1d 100%)',
                                border: '1px solid #5c3210',
                                boxShadow: '0 4px 6px rgba(66, 40, 14, 0.25)'
                              }}
                            />
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              ) : galleryStyle === 'monastic_rows' ? (
                /* =============================================================
                   #05 ជួរឈើសាលាវត្ត (Monastic Wooden Row Tables + Pillars + Robe Base)
                   ============================================================= */
                <div
                  style={{
                    position: 'relative',
                    backgroundColor: '#fcf7ed',
                    border: '2.5px solid #78350f',
                    borderRadius: 14,
                    padding: isMobile ? '12px 10px' : '16px 28px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: isMobile ? 16 : 20,
                    boxSizing: 'border-box'
                  }}
                >
                  {/* Decorative Wooden Temple Hall Pillars (PC) */}
                  {!isMobile &&
                    [18, 50, 82].map((pct) => (
                      <React.Fragment key={pct}>
                        <span
                          aria-hidden="true"
                          style={{
                            position: 'absolute',
                            left: 7,
                            top: `${pct}%`,
                            width: 14,
                            height: 14,
                            borderRadius: '50%',
                            backgroundColor: '#92400e',
                            border: '2px solid #451a03'
                          }}
                        />
                        <span
                          aria-hidden="true"
                          style={{
                            position: 'absolute',
                            right: 7,
                            top: `${pct}%`,
                            width: 14,
                            height: 14,
                            borderRadius: '50%',
                            backgroundColor: '#92400e',
                            border: '2px solid #451a03'
                          }}
                        />
                      </React.Fragment>
                    ))}

                  {displaySections.map((section) => (
                    <div key={section.id} style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 12 : 14 }}>
                      {isViewingAllClasses && section.label && (
                        <div
                          className="photo-board-section-hdr"
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                            padding: '6px 12px',
                            borderRadius: 8,
                            background: 'linear-gradient(90deg, #9a3412 0%, #b45309 100%)',
                            border: '1.5px solid #78350f',
                            color: '#ffffff',
                            boxShadow: '0 3px 7px rgba(120, 53, 15, 0.2)'
                          }}
                        >
                          <span style={{ fontFamily: MOUL_FONT, fontSize: isMobile ? 11.4 : 12.2 }}>
                            {section.label}
                          </span>
                          <span
                            style={{
                              fontSize: 10.4,
                              fontWeight: 800,
                              color: '#fff7ed',
                              backgroundColor: 'rgba(255,255,255,0.2)',
                              padding: '2px 9px',
                              borderRadius: 999
                            }}
                          >
                            {missingFilter === 'all'
                              ? `មានរូប ${fmtNum(section.withPhotoCount)} / ${fmtNum(section.students.length)} អង្គ`
                              : `${activeMissingOption.short} ${fmtNum(section.students.length)} អង្គ`}
                          </span>
                        </div>
                      )}
                      {section.rows.map((rowStudents, rowIdx) => (
                        <div key={`${section.id}-r-${rowIdx}`} className="photo-board-row" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                          {/* Continuous Polished Wooden Row Table Beam */}
                          <div
                            style={{
                              height: 30,
                              background: 'linear-gradient(180deg, #e9bc7d 0%, #c78942 74%, #9b6224 100%)',
                              border: '1.6px solid #4a280d',
                              borderRadius: 7,
                              padding: '0 12px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              boxShadow: '0 3px 7px rgba(74, 40, 13, 0.16)'
                            }}
                          >
                            <span style={{ fontFamily: MOUL_FONT, fontSize: 11.2, color: '#3d1d05' }}>
                              ជួរទី {fmtNum(rowIdx + 1)}
                            </span>
                            <span
                              style={{
                                fontSize: 10,
                                fontWeight: 800,
                                color: '#fff7ed',
                                backgroundColor: '#78350f',
                                padding: '1px 9px',
                                borderRadius: 999
                              }}
                            >
                              {fmtNum(rowStudents.length)} អង្គ
                            </span>
                          </div>

                          {/* Monastic Student Cards Underneath Wooden Beam */}
                          <div
                            style={{
                              display: 'grid',
                              gridTemplateColumns: `repeat(${rowChunkSize}, minmax(0, 1fr))`,
                              gap: isMobile ? 8 : 11
                            }}
                          >
                            {rowStudents.map((stu, cIdx) => {
                              const globalIdx = rowIdx * rowChunkSize + cIdx;
                              const stuKey = `${getStudentKey(stu)}:${globalIdx}`;
                              return (
                                <div
                                  key={stuKey}
                                  style={{
                                    backgroundColor: '#ffffff',
                                    borderTop: '1.4px solid #c9a675',
                                    borderLeft: '1.4px solid #c9a675',
                                    borderRight: '1.4px solid #c9a675',
                                    borderBottom: '5px solid #ea580c',
                                    borderRadius: 9,
                                    padding: '9px 7px 8px',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    gap: 6,
                                    boxShadow: '0 2px 5px rgba(74, 40, 13, 0.08)',
                                    boxSizing: 'border-box'
                                  }}
                                >
                                  {renderPhotoBox(stu, {
                                    width: isMobile ? 90 : 102,
                                    height: isMobile ? 110 : 124,
                                    borderRadius: 7,
                                    borderColor: '#d6c5a3'
                                  })}
                                  <div style={{ textAlign: 'center', width: '100%', minWidth: 0 }}>
                                    <div style={{ fontSize: 12.2, fontWeight: 800, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                      {fmtNum(globalIdx + 1)}. {stu.name}
                                    </div>
                                    <div style={{ fontSize: 10.2, fontWeight: 700, color: '#9a3412', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                      {stu.studentId ? `ID: ${stu.studentId}` : `អង្គទី ${fmtNum(globalIdx + 1)}`}
                                      {isViewingAllClasses && stu.__galleryClassShort ? ` • ${stu.__galleryClassShort}` : ''}
                                    </div>
                                  </div>
                                  {renderMissingDocPill(stu)}
                                  {renderEditActionRow(stu)}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              ) : (
                /* =============================================================
                   ស្ដង់ដារ (Original Clean Photo Grid)
                   ============================================================= */
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {displaySections.map((section) => (
                    <div key={section.id} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {isViewingAllClasses && section.label && (
                        <div
                          className="photo-board-section-hdr"
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                            padding: '6px 12px',
                            borderRadius: 9,
                            background: '#f0fdfa',
                            border: '1.5px solid #99f6e4',
                            color: '#0f766e'
                          }}
                        >
                          <span style={{ fontSize: isMobile ? 12.2 : 13, fontWeight: 800 }}>
                            {section.label}
                          </span>
                          <span
                            style={{
                              fontSize: 10.8,
                              fontWeight: 800,
                              color: '#0f766e',
                              background: '#ccfbf1',
                              padding: '2px 9px',
                              borderRadius: 999
                            }}
                          >
                            {missingFilter === 'all'
                              ? `មានរូប ${fmtNum(section.withPhotoCount)} / ${fmtNum(section.students.length)} អង្គ/នាក់`
                              : `${activeMissingOption.short} ${fmtNum(section.students.length)} អង្គ/នាក់`}
                          </span>
                        </div>
                      )}
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: isMobile ? 'repeat(2, minmax(0, 1fr))' : 'repeat(auto-fill, minmax(150px, 1fr))',
                          gap: 10
                        }}
                      >
                        {section.students.map((stu, idx) => {
                          const stuKey = `${getStudentKey(stu)}:${idx}`;
                          const hasPhoto = isValidPhotoSrc(stu.photoUrl);
                          return (
                            <div
                              key={stuKey}
                              className="photo-board-row"
                              style={{
                                background: '#f8fafc',
                                border: hasPhoto ? '1.5px solid #99f6e4' : '1px solid #e2e8f0',
                                borderRadius: 12,
                                padding: 9,
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                gap: 7
                              }}
                            >
                              {renderPhotoBox(stu, { width: 86, height: 106, borderRadius: 9, borderColor: '#0f766e' })}
                              <div style={{ textAlign: 'center', width: '100%', minWidth: 0 }}>
                                <div style={{ fontSize: 12.3, fontWeight: 800, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {fmtNum(idx + 1)}. {stu.name}
                                </div>
                                <div style={{ fontSize: 10.8, color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {stu.studentId ? `ID: ${stu.studentId}` : 'គ្មាន ID'}
                                  {isViewingAllClasses && stu.__galleryClassShort ? ` • ${stu.__galleryClassShort}` : ''}
                                </div>
                              </div>
                              {renderMissingDocPill(stu)}
                              {renderEditActionRow(stu)}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
}
