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
  FileText,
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
import {
  collectImageNaturalDims,
  fixObjectFitCoverForHtml2Canvas,
  saveOrShareMobileBlob
} from '../utils/pdfExporter';

const GALLERY_STYLE_STORAGE_KEY = 'ann_klee_photo_gallery_style_v1';
const MOUL_FONT = "'Khmer OS Muol Light', 'Khmer OS Moul Light', 'Khmer OS Muol', 'Moul', serif";
const SIEMREAP_FONT = "'Kantumruy Pro', 'Khmer OS Siemreap', 'Siemreap', sans-serif";

// Pre-encoded data-URI SVGs so html2canvas (PNG/PDF) and Chrome Print render hanging cords & easel legs 1:1
// (html2canvas drops inline <svg> positioned with `transform: translateX(-50%)`)
const HANGING_CORD_SVG_DATA_URI =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 26 14" width="26" height="14">' +
      '<line x1="13" y1="2.5" x2="3" y2="14" stroke="#967038" stroke-width="1.4" />' +
      '<line x1="13" y1="2.5" x2="23" y2="14" stroke="#967038" stroke-width="1.4" />' +
      '<circle cx="13" cy="2.5" r="2.4" fill="#f0d07a" stroke="#755218" stroke-width="0.9" />' +
    '</svg>'
  );

const EASEL_LEGS_SVG_DATA_URI =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 12" width="80" height="12" preserveAspectRatio="none">' +
      '<polygon points="14,0 22,0 16,12 9,12" fill="#8f5c28" />' +
      '<polygon points="58,0 66,0 71,12 64,12" fill="#8f5c28" />' +
    '</svg>'
  );

const GALLERY_STYLES = [
  {
    id: 'hanging_glass',
    label: '#01 ព្យួរកញ្ចក់-ឈើ 3D ស្ទូឌីយោ',
    exportSuffix: '_ព្យួរកញ្ចក់3D',
    accent: '#8a5a2b',
    accentDark: '#4a2f18',
    surface: '#f8f5ef',
    chromeBg: '#efe9dd',
    chromeBorder: '#d6c7b0',
    softBg: '#f6eedf',
    textMain: '#382412',
    textMuted: '#7a624a',
    pngBg: '#236c76',
    pdfBg: '#a63e32',
    printBg: '#4a2f18'
  },
  {
    id: 'wooden_easel',
    label: '#05 ជើងទម្រឈើតាំងរូប 3D (Easel)',
    exportSuffix: '_ជើងទម្រឈើ3D',
    accent: '#3e6b58',
    accentDark: '#234235',
    surface: '#f4f7f4',
    chromeBg: '#e7efe9',
    chromeBorder: '#bed2c4',
    softBg: '#e6f3ec',
    textMain: '#1c362b',
    textMuted: '#567567',
    pngBg: '#2c6f78',
    pdfBg: '#a33f34',
    printBg: '#234235'
  },
  {
    id: 'smooth_oak_shelf',
    label: '#03 ធ្នើរឈើរលោង 3D (Soft Clay)',
    exportSuffix: '_ធ្នើរឈើ3D',
    accent: '#a46a34',
    accentDark: '#5e3916',
    surface: '#faf6ee',
    chromeBg: '#f2e8d7',
    chromeBorder: '#dbc39f',
    softBg: '#fdf2df',
    textMain: '#472c12',
    textMuted: '#826242',
    pngBg: '#266e76',
    pdfBg: '#aa4132',
    printBg: '#5e3916'
  },
  {
    id: 'monastic_arch',
    label: '#04 សាលាវត្តមរកត-មាស 3D រលោង',
    exportSuffix: '_មរកតមាស3D',
    accent: '#1d613e',
    accentDark: '#123e27',
    surface: '#f7f5ed',
    chromeBg: '#eceade',
    chromeBorder: '#cfb478',
    softBg: '#eaf5ee',
    textMain: '#153a26',
    textMuted: '#685936',
    pngBg: '#1d613e',
    pdfBg: '#a13b2d',
    printBg: '#123e27'
  }
];

function GalleryStyleThumb({ styleId, compact = false }) {
  const w = compact ? 32 : 76;
  const h = compact ? 22 : 50;
  if (styleId === 'wooden_easel') {
    return (
      <div
        aria-hidden="true"
        style={{
          width: w,
          height: h,
          borderRadius: compact ? 4 : 7,
          background: 'linear-gradient(180deg, #f1f6f2 0%, #dde9e0 100%)',
          border: `${compact ? 1.5 : 2}px solid #59826f`,
          padding: compact ? 2 : 3.5,
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: compact ? 1.5 : 2.5,
          overflow: 'hidden',
          flexShrink: 0
        }}
      >
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: compact ? 1.5 : 3.5, flex: 1 }}>
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              style={{
                background: '#ffffff',
                border: '1.2px solid #c79357',
                borderBottom: `${compact ? 2 : 3.5}px solid #a87136`,
                borderRadius: 2.5
              }}
            />
          ))}
        </div>
        <div
          style={{
            height: compact ? 3 : 5,
            borderRadius: 2,
            background: 'linear-gradient(180deg, #89b09c 0%, #4d7562 100%)'
          }}
        />
      </div>
    );
  }
  if (styleId === 'smooth_oak_shelf') {
    return (
      <div
        aria-hidden="true"
        style={{
          width: w,
          height: h,
          borderRadius: compact ? 4 : 7,
          background: 'linear-gradient(180deg, #fbf4e8 0%, #eedcc0 100%)',
          border: `${compact ? 1.5 : 2}px solid #b5824a`,
          padding: compact ? 2 : 3.5,
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: compact ? 1.5 : 2.5,
          overflow: 'hidden',
          flexShrink: 0
        }}
      >
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: compact ? 1.5 : 3.5, flex: 1 }}>
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              style={{
                background: '#ffffff',
                border: '1px solid #d9b88b',
                borderBottom: `${compact ? 1.5 : 2.5}px solid #c29158`,
                borderRadius: 3
              }}
            />
          ))}
        </div>
        <div
          style={{
            height: compact ? 3.5 : 6,
            borderRadius: 2.5,
            background: 'linear-gradient(180deg, #e4ba82 0%, #b57d40 100%)'
          }}
        />
      </div>
    );
  }
  if (styleId === 'monastic_arch') {
    return (
      <div
        aria-hidden="true"
        style={{
          width: w,
          height: h,
          borderRadius: compact ? 4 : 7,
          background: 'linear-gradient(180deg, #faf6ea 0%, #efe6cf 100%)',
          border: `${compact ? 1.5 : 2}px solid #c99e3e`,
          padding: compact ? 2 : 3.5,
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          gap: compact ? 2 : 3,
          overflow: 'hidden',
          flexShrink: 0
        }}
      >
        <div
          style={{
            height: compact ? 4 : 7,
            borderRadius: 3,
            background: 'linear-gradient(180deg, #23734a 0%, #144a2e 100%)',
            border: '0.8px solid #d9b252'
          }}
        />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: compact ? 1.5 : 3.5, flex: 1 }}>
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              style={{
                background: '#fffdf8',
                border: '1px solid #d4aa4c',
                borderTopLeftRadius: 5,
                borderTopRightRadius: 5,
                borderBottom: `${compact ? 1.5 : 2.5}px solid #1d613e`
              }}
            />
          ))}
        </div>
      </div>
    );
  }
  // hanging_glass (default)
  return (
    <div
      aria-hidden="true"
      style={{
        width: w,
        height: h,
        borderRadius: compact ? 4 : 7,
        background: 'linear-gradient(180deg, #f5f1ea 0%, #e6dfd2 100%)',
        border: `${compact ? 1.5 : 2}px solid #8a643d`,
        padding: compact ? 2 : 3.5,
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        gap: compact ? 2 : 4,
        overflow: 'hidden',
        flexShrink: 0
      }}
    >
      <div
        style={{
          height: compact ? 2.5 : 4,
          borderRadius: 99,
          background: 'linear-gradient(180deg, #f0cf80 0%, #9e7224 100%)'
        }}
      />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: compact ? 1.5 : 3.5, flex: 1 }}>
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            style={{
              background: '#ffffff',
              border: `${compact ? 1.6 : 2.4}px solid #b8814a`,
              borderRadius: 2.5,
              boxShadow: '0 1.5px 2px rgba(60,38,16,0.22)'
            }}
          />
        ))}
      </div>
    </div>
  );
}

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
  return 'hanging_glass';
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
  baseTitle = 'រូបសិស្សបច្ចុប្បន្ន',
  title = 'រូបសិស្សបច្ចុប្បន្ន',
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
  const [exportStaging, setExportStaging] = useState(false);
  const [activeClassId, setActiveClassId] = useState(() => initialClassId || 'all');
  const [missingFilter, setMissingFilter] = useState('all'); // 'all' | 'missing_photo' | 'missing_birth_cert' | 'missing_enroll_form'
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const [styleMenuOpen, setStyleMenuOpen] = useState(false);
  const prevOpenRef = useRef(false);
  const activeTargetRef = useRef(null);
  const activeUploadModeRef = useRef('portrait'); // 'portrait' | 'birthCertPhotoUrl' | 'enrollFormPhotoUrl'
  const uploadInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const boardExportRef = useRef(null);
  const exportStageRef = useRef(null);
  const filterMenuWrapRef = useRef(null);
  const styleMenuWrapRef = useRef(null);

  useEffect(() => {
    if (isOpen && !prevOpenRef.current) {
      setActiveClassId(initialClassId || 'all');
      setMissingFilter('all');
      setFilterMenuOpen(false);
      setStyleMenuOpen(false);
      setSearch('');
      setUploadError('');
      setZoomedStudent(null);
    } else if (!isOpen && prevOpenRef.current) {
      setZoomedStudent(null);
      setFilterMenuOpen(false);
      setStyleMenuOpen(false);
    }
    prevOpenRef.current = isOpen;
  }, [isOpen, initialClassId]);

  useEffect(() => {
    if (!filterMenuOpen && !styleMenuOpen) return undefined;
    const handleOutside = (e) => {
      if (filterMenuOpen && filterMenuWrapRef.current && !filterMenuWrapRef.current.contains(e.target)) {
        setFilterMenuOpen(false);
      }
      if (styleMenuOpen && styleMenuWrapRef.current && !styleMenuWrapRef.current.contains(e.target)) {
        setStyleMenuOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        setFilterMenuOpen(false);
        setStyleMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [filterMenuOpen, styleMenuOpen]);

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
    const cleanBase = baseTitle || 'រូបសិស្សបច្ចុប្បន្ន';
    if (missingFilter !== 'all' && activeMissingOption?.short) {
      return `${cleanBase} (${activeMissingOption.short})`;
    }
    return cleanBase;
  }, [baseTitle, missingFilter, activeMissingOption]);

  const exportTitle = useMemo(() => {
    const cleanBase = baseTitle || 'រូបសិស្សបច្ចុប្បន្ន';
    const withClass =
      hasClassTabs && effectiveClassId !== 'all' && activeClassTabObj?.label
        ? `${cleanBase} — ${activeClassTabObj.label}`
        : cleanBase;
    if (missingFilter !== 'all' && activeMissingOption?.label) {
      return `${withClass} (${activeMissingOption.label})`;
    }
    return withClass;
  }, [baseTitle, hasClassTabs, effectiveClassId, activeClassTabObj, missingFilter, activeMissingOption]);

  const isViewingAllClasses = hasClassTabs && effectiveClassId === 'all';

  const rowChunkSize = isMobile ? 4 : 5;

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

  // Discrete A4 Portrait Pages (794×1123px) shared 1:1 by Download PDF, Print & PNG:
  // - 5 cards per row, up to 6 rows (= 30 students) per A4 sheet (5 rows when missing-doc pills are shown)
  // - Every class starts on a fresh complete A4 page with its own closed 4-sided 3D frame (zero cut borders!)
  const discreteA4Pages = useMemo(() => {
    const EXPORT_COLS = 5;
    const MAX_ROWS_PER_PAGE = missingFilter === 'all' ? 6 : 5;
    const pages = [];
    displaySections.forEach((sec) => {
      if (!sec.students || sec.students.length === 0) return;
      const allRows = chunkList(sec.students, EXPORT_COLS);
      const rowChunks = chunkList(allRows, MAX_ROWS_PER_PAGE);
      rowChunks.forEach((pageRows, pageIdx) => {
        const startOffset = pageIdx * MAX_ROWS_PER_PAGE * EXPORT_COLS;
        const pageStudents = pageRows.flat();
        const baseLabel = sec.label || activeClassTabObj?.label || '';
        const contLabel = pageIdx > 0 && baseLabel ? `${baseLabel} (ត)` : baseLabel;
        pages.push({
          key: `${sec.id}-p${pageIdx}`,
          sectionId: sec.id,
          label: contLabel,
          short: sec.short || '',
          students: pageStudents,
          rows: pageRows,
          startOffset,
          sectionWithPhotoCount: sec.withPhotoCount,
          sectionTotalCount: sec.students.length,
          isCompact6: pageRows.length >= 6 || (pageRows.length >= 5 && missingFilter !== 'all'),
          isSpacious3: pageRows.length <= 3 && missingFilter === 'all'
        });
      });
    });
    return pages;
  }, [displaySections, missingFilter, activeClassTabObj]);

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

  const waitForImagesReady = async (rootEl, timeoutMs = 3500) => {
    if (!rootEl) return;
    const imgs = Array.from(rootEl.querySelectorAll('img'));
    if (imgs.length === 0) return;
    await Promise.race([
      Promise.all(
        imgs.map((img) => {
          if (img.complete && img.naturalWidth > 0) {
            return typeof img.decode === 'function' ? img.decode().catch(() => {}) : Promise.resolve();
          }
          return new Promise((res) => {
            img.addEventListener('load', res, { once: true });
            img.addEventListener('error', res, { once: true });
          });
        })
      ),
      new Promise((res) => setTimeout(res, timeoutMs))
    ]);
  };

  // Mount transient offscreen discrete A4 pages, wait for fonts + all portrait images, then run callback
  const withDiscreteA4Stage = async (busyTag, runner) => {
    if (exportBusy || discreteA4Pages.length === 0) return;
    setExportBusy(busyTag);
    setUploadError('');
    setExportStaging(true);
    try {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
      const stageEl = exportStageRef.current;
      if (!stageEl) throw new Error('រកមិនឃើញទំព័រ A4 សម្រាប់ Export ទេ');
      await waitForImagesReady(stageEl, 4000);
      await new Promise((r) => setTimeout(r, 80));
      await runner(stageEl);
    } catch (err) {
      setUploadError(err?.message || '⚠️ មិនអាចដំណើរការ Export បានទេ');
    } finally {
      setExportStaging(false);
      setExportBusy('');
    }
  };

  const handleDownloadBoardPng = async () => {
    await withDiscreteA4Stage('png', async (stageEl) => {
      const pageEls = Array.from(stageEl.querySelectorAll('.photo-a4-discrete-page'));
      if (pageEls.length === 0) throw new Error('រកមិនឃើញផ្ទាំងរូបថតសម្រាប់ទាញយកទេ');
      const targetEl = pageEls.length === 1 ? pageEls[0] : stageEl;
      const targetW = 794;
      const targetH =
        pageEls.length === 1
          ? Math.max(420, Math.ceil(targetEl.scrollHeight || 820))
          : Math.max(targetEl.scrollHeight || 1123, 1123);
      const baseScale = isMobile ? 1.8 : 2.15;
      const maxPixels = isMobile ? 14000000 : 42000000;
      const safeScale = Math.min(baseScale, Math.max(1, Math.sqrt(maxPixels / (targetW * targetH))));
      const dimsBySrc = collectImageNaturalDims(targetEl);

      const mod = await import('html2canvas');
      const html2canvas = mod.default || mod;
      const canvas = await html2canvas(targetEl, {
        scale: safeScale,
        useCORS: true,
        allowTaint: false,
        backgroundColor: '#ffffff',
        width: targetW,
        height: targetH,
        windowWidth: targetW,
        windowHeight: targetH,
        logging: false,
        onclone: (_doc, clonedEl) => {
          fixObjectFitCoverForHtml2Canvas(clonedEl, dimsBySrc);
        }
      });

      const styleSuffix = currentStyleMeta.exportSuffix || '_3D';
      const filename = `${String(exportTitle || 'រូបសិស្សបច្ចុប្បន្ន').replace(/[\\/:*?"<>|]/g, '_')}${styleSuffix}.png`;

      const pngBlob = await new Promise((resolve, reject) => {
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('មិនអាចបង្កើតរូបភាព PNG បានទេ'));
              return;
            }
            resolve(blob);
          },
          'image/png',
          1
        );
      });
      await saveOrShareMobileBlob(pngBlob, filename, 'image/png', isMobile);
      canvas.width = 0;
      canvas.height = 0;
    });
  };

  const handleDownloadBoardPdf = async () => {
    await withDiscreteA4Stage('pdf', async (stageEl) => {
      const pageEls = Array.from(stageEl.querySelectorAll('.photo-a4-discrete-page'));
      if (pageEls.length === 0) throw new Error('រកមិនឃើញទំព័រ A4 សម្រាប់ទាញយក PDF ទេ');

      const [h2cMod, jsPdfMod] = await Promise.all([import('html2canvas'), import('jspdf')]);
      const html2canvas = h2cMod.default || h2cMod;
      const jsPDF = jsPdfMod.jsPDF || jsPdfMod.default;
      const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
      const scale = isMobile ? 1.75 : 2.1;

      for (let i = 0; i < pageEls.length; i += 1) {
        if (i > 0) pdf.addPage();
        const pageEl = pageEls[i];
        const pageH = Math.max(1123, Math.ceil(pageEl.scrollHeight || 1123));
        const dimsBySrc = collectImageNaturalDims(pageEl);
        const canvas = await html2canvas(pageEl, {
          scale,
          useCORS: true,
          allowTaint: false,
          backgroundColor: '#ffffff',
          width: 794,
          height: pageH,
          windowWidth: 794,
          windowHeight: pageH,
          logging: false,
          onclone: (_doc, clonedEl) => {
            fixObjectFitCoverForHtml2Canvas(clonedEl, dimsBySrc);
          }
        });

        const imgData = canvas.toDataURL('image/jpeg', 0.94);
        const pageWmm = 210;
        const pageHmm = 297;
        const pad = 2;
        const maxW = pageWmm - pad * 2;
        const maxH = pageHmm - pad * 2;
        let drawW = maxW;
        let drawH = (pageH / 794) * drawW;
        if (drawH > maxH) {
          drawH = maxH;
          drawW = (794 / pageH) * drawH;
        }
        const offsetX = Math.max(pad, (pageWmm - drawW) / 2);
        const offsetY = Math.max(pad, (pageHmm - drawH) / 2);
        pdf.addImage(imgData, 'JPEG', offsetX, offsetY, drawW, drawH);
        canvas.width = 0;
        canvas.height = 0;
      }

      const styleSuffix = currentStyleMeta.exportSuffix || '_3D';
      const filename = `${String(exportTitle || 'រូបសិស្សបច្ចុប្បន្ន').replace(/[\\/:*?"<>|]/g, '_')}${styleSuffix}.pdf`;
      const pdfBlob = pdf.output('blob');
      await saveOrShareMobileBlob(pdfBlob, filename, 'application/pdf', isMobile);
    });
  };

  const handlePrintBoard = async () => {
    if (exportBusy || discreteA4Pages.length === 0) return;
    // On Mobile/iOS, clean discrete A4 PDF download/share guarantees 1:1 multi-page AirPrint without Safari clipping
    if (isMobile) {
      await handleDownloadBoardPdf();
      return;
    }

    await withDiscreteA4Stage('print', async (stageEl) => {
      const pageEls = Array.from(stageEl.querySelectorAll('.photo-a4-discrete-page'));
      if (pageEls.length === 0) return;

      const existingPortal = document.getElementById('student-photo-board-print-portal');
      if (existingPortal) existingPortal.remove();
      const existingStyle = document.getElementById('student-photo-board-print-style');
      if (existingStyle) existingStyle.remove();

      const hideBrowserMarginBoxes =
        '@top-left { content: ""; } @top-center { content: ""; } @top-right { content: ""; } ' +
        '@bottom-left { content: ""; } @bottom-center { content: ""; } @bottom-right { content: ""; }';

      const styleEl = document.createElement('style');
      styleEl.id = 'student-photo-board-print-style';
      styleEl.textContent = `
        @page { size: A4 portrait; margin: 0; ${hideBrowserMarginBoxes} }
        @page photo-gallery-a4 { size: A4 portrait; margin: 0; ${hideBrowserMarginBoxes} }
        @media screen { #student-photo-board-print-portal { display: none !important; } }
        @media print {
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            width: 210mm !important;
            background: #ffffff !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          html body > *:not(#student-photo-board-print-portal),
          html body.has-unified-print-stage > *:not(#student-photo-board-print-portal),
          html body.has-unified-print-stage > #agy-unified-print-stage {
            display: none !important;
          }
          html body > #student-photo-board-print-portal#student-photo-board-print-portal,
          html body.has-unified-print-stage > #student-photo-board-print-portal#student-photo-board-print-portal {
            display: block !important;
            visibility: visible !important;
            position: static !important;
            width: 210mm !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
          }
          #student-photo-board-print-portal,
          #student-photo-board-print-portal * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          #student-photo-board-print-portal .photo-a4-discrete-page {
            page: photo-gallery-a4;
            position: static !important;
            display: flex !important;
            flex-direction: column !important;
            width: 210mm !important;
            min-width: 0 !important;
            max-width: 210mm !important;
            height: 296.5mm !important;
            min-height: 0 !important;
            max-height: 296.5mm !important;
            padding: 8mm 9mm 9mm !important;
            box-sizing: border-box !important;
            margin: 0 auto !important;
            box-shadow: none !important;
            border-radius: 0 !important;
            overflow: hidden !important;
            transform: none !important;
            page-break-after: always !important;
            break-after: page !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
            background: #ffffff !important;
          }
          #student-photo-board-print-portal .photo-a4-discrete-page:last-child {
            page-break-after: auto !important;
            break-after: auto !important;
          }
          #student-photo-board-print-portal .no-print { display: none !important; }
        }
      `;

      const portal = document.createElement('div');
      portal.id = 'student-photo-board-print-portal';
      pageEls.forEach((pageEl) => {
        const clone = pageEl.cloneNode(true);
        clone.querySelectorAll('.no-print').forEach((n) => n.remove());
        portal.appendChild(clone);
      });

      // Override App.jsx's global beforeprint unified-stage builder while printing Student Photo Gallery
      const clearGlobalUnifiedStage = () => {
        document.body.classList.remove('has-unified-print-stage');
        const unified = document.getElementById('agy-unified-print-stage');
        if (unified) unified.remove();
        if (styleEl.parentNode) document.head.appendChild(styleEl);
      };

      document.head.appendChild(styleEl);
      document.body.appendChild(portal);
      clearGlobalUnifiedStage();
      await waitForImagesReady(portal, 1500);

      const cleanup = () => {
        portal.remove();
        styleEl.remove();
        window.removeEventListener('beforeprint', clearGlobalUnifiedStage);
        window.removeEventListener('afterprint', cleanup);
      };
      window.addEventListener('beforeprint', clearGlobalUnifiedStage);
      window.addEventListener('afterprint', cleanup);
      void document.documentElement.offsetHeight;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      window.print();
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
    if (isMobile) {
      return (
        <div className="no-print" style={{ display: 'flex', gap: 3, width: '100%' }}>
          <button
            type="button"
            disabled={Boolean(uploadingId)}
            onClick={() => triggerPick(stu, true, 'portrait')}
            aria-label="ថតរូប ៤×៦ ភ្លាម"
            title="ថតរូប ៤×៦ ភ្លាម"
            style={{
              flex: 1,
              height: 22,
              borderRadius: 5,
              border: 'none',
              background: '#0f766e',
              color: '#ffffff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 0,
              cursor: 'pointer'
            }}
          >
            <Camera size={11.5} />
          </button>
          <button
            type="button"
            disabled={Boolean(uploadingId)}
            onClick={() => triggerPick(stu, false, 'portrait')}
            aria-label="Upload រូប ៤×៦"
            title="Upload រូប ៤×៦"
            style={{
              flex: 1,
              height: 22,
              borderRadius: 5,
              border: `1px solid ${currentStyleMeta.chromeBorder}`,
              background: '#fffdf8',
              color: currentStyleMeta.textMain,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 0,
              cursor: 'pointer'
            }}
          >
            <Upload size={11.5} />
          </button>
        </div>
      );
    }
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
            border: `1px solid ${currentStyleMeta.chromeBorder}`,
            background: '#fffdf8',
            color: currentStyleMeta.textMain,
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

  const renderStylePickerDropdown = () => (
    <div
      ref={styleMenuWrapRef}
      className="no-print"
      style={{ position: 'relative', flexShrink: 0 }}
    >
      <button
        type="button"
        onClick={() => {
          setStyleMenuOpen((prev) => !prev);
          setFilterMenuOpen(false);
        }}
        aria-expanded={styleMenuOpen}
        aria-haspopup="listbox"
        aria-label="ជ្រើសម៉ូតបង្ហាញរូបសិស្ស"
        title="ប្ដូរម៉ូតផ្ទាំងរូបសិស្ស"
        style={{
          height: 32,
          padding: '0 6px',
          borderRadius: 8,
          border: `1.5px solid ${styleMenuOpen ? currentStyleMeta.accent : currentStyleMeta.chromeBorder}`,
          background: '#fffdf8',
          color: currentStyleMeta.textMain,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          cursor: 'pointer',
          boxShadow: styleMenuOpen ? '0 2px 8px rgba(124, 74, 29, 0.2)' : '0 1px 2px rgba(74, 42, 13, 0.08)'
        }}
      >
        <GalleryStyleThumb styleId={galleryStyle} compact />
        <ChevronDown
          size={13}
          color={currentStyleMeta.textMuted}
          style={{
            transform: styleMenuOpen ? 'rotate(180deg)' : 'none',
            transition: 'transform 0.15s ease'
          }}
        />
      </button>

      {styleMenuOpen && (
        <div
          role="listbox"
          aria-label="បញ្ជីម៉ូតរូបភាព 3D"
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: isMobile ? 0 : 'auto',
            right: isMobile ? 'auto' : 0,
            background: '#fffdf8',
            border: `1.5px solid ${currentStyleMeta.chromeBorder}`,
            borderRadius: 13,
            boxShadow: '0 16px 36px rgba(42, 24, 8, 0.24)',
            padding: 7,
            zIndex: 90,
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 6
          }}
        >
          {GALLERY_STYLES.map((st) => {
            const active = galleryStyle === st.id;
            return (
              <button
                key={st.id}
                type="button"
                role="option"
                aria-selected={active}
                aria-label={st.label}
                title={st.label}
                onClick={() => {
                  handleSelectGalleryStyle(st.id);
                  setStyleMenuOpen(false);
                }}
                style={{
                  position: 'relative',
                  padding: 4,
                  borderRadius: 9,
                  border: `2px solid ${active ? st.accent : '#e5d8c3'}`,
                  background: active ? st.softBg : '#ffffff',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: active ? '0 2px 8px rgba(124, 74, 29, 0.2)' : 'none'
                }}
              >
                <GalleryStyleThumb styleId={st.id} />
                {active && (
                  <span
                    style={{
                      position: 'absolute',
                      top: -5,
                      right: -5,
                      width: 17,
                      height: 17,
                      borderRadius: '50%',
                      background: st.accent,
                      color: '#ffffff',
                      border: '1.5px solid #ffffff',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: '0 1px 4px rgba(0,0,0,0.22)'
                    }}
                  >
                    <Check size={10} strokeWidth={3} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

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
            height: isMobile ? 35 : 33,
            padding: isMobile ? '0 9px' : '0 11px',
            borderRadius: isMobile ? 9 : 8,
            border: isFiltered ? '1.5px solid #dc2626' : `1px solid ${currentStyleMeta.chromeBorder}`,
            background: isFiltered ? '#fef2f2' : '#fffdf8',
            color: isFiltered ? '#b91c1c' : currentStyleMeta.textMain,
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

  const renderPhotoBox = (
    stu,
    {
      width = 86,
      height = 106,
      aspectRatio = null,
      borderRadius = 9,
      borderColor = '#0f766e',
      compact = false,
      forExport = false
    } = {}
  ) => {
    const stuKey = getStudentKey(stu);
    const isBusy = !forExport && uploadingId === stuKey;
    const hasPhoto = isValidPhotoSrc(stu.photoUrl);
    const useFluidRatio = Boolean(aspectRatio);
    const BoxTag = forExport ? 'div' : 'button';
    return (
      <BoxTag
        type={forExport ? undefined : 'button'}
        onClick={forExport ? undefined : () => setZoomedStudent(stu)}
        style={{
          width,
          ...(useFluidRatio ? { height: 0, paddingTop: '125%' } : { height, padding: 0 }),
          borderRadius,
          border: hasPhoto ? `1.5px solid ${borderColor}` : '1.5px dashed #cbd5e1',
          background: '#ffffff',
          overflow: 'hidden',
          paddingLeft: 0,
          paddingRight: 0,
          paddingBottom: 0,
          display: 'block',
          cursor: forExport ? 'default' : 'pointer',
          position: 'relative',
          color: '#94a3b8',
          flexShrink: 0,
          boxSizing: 'border-box'
        }}
        title={forExport ? undefined : 'ចុចមើលធំ'}
      >
        <span
          style={{
            position: 'absolute',
            inset: 0,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          {isBusy ? (
            <RefreshCw size={compact ? 16 : 20} color="#0f766e" />
          ) : hasPhoto ? (
            <>
              <img
                src={stu.photoUrl}
                alt={stu.name}
                crossOrigin="anonymous"
                loading={forExport ? 'eager' : 'lazy'}
                style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top center', display: 'block' }}
              />
              <span
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: 0,
                  background:
                    'linear-gradient(125deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.05) 34%, transparent 35%, transparent 100%)',
                  pointerEvents: 'none'
                }}
              />
              {!compact && !forExport && (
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
              )}
            </>
          ) : (
            <>
              <User size={compact ? 18 : forExport ? 22 : 26} />
              <span style={{ fontSize: compact ? 8.5 : 10, fontWeight: 700, marginTop: compact ? 1 : 3 }}>៤×៦</span>
            </>
          )}
        </span>
      </BoxTag>
    );
  };

  // Shared 3D Studio Board Renderer (used 1:1 on Screen AND inside every discrete 794×1123 A4 Print/PDF/PNG sheet!)
  const renderStyledBoard = (
    sectionsList,
    { forExport = false, cols = rowChunkSize, compact6 = false, spacious3 = false, showSectionHeader = isViewingAllClasses } = {}
  ) => {
    const mob = !forExport && isMobile;
    const photoCfg = forExport
      ? {
          width: compact6 ? 70 : spacious3 ? 96 : 82,
          height: compact6 ? 86 : spacious3 ? 118 : 100,
          aspectRatio: null,
          compact: false,
          forExport: true
        }
      : {
          width: mob ? '100%' : 104,
          height: mob ? undefined : 126,
          aspectRatio: mob ? '4 / 5' : null,
          compact: mob,
          forExport: false
        };
    const nameSize = forExport ? (compact6 ? 9.8 : spacious3 ? 11.2 : 10.6) : mob ? 9.4 : 12;
    const idSize = forExport ? (compact6 ? 8.4 : spacious3 ? 9.6 : 9.1) : mob ? 8.1 : 10;
    const rowGap = forExport ? (compact6 ? 7 : spacious3 ? 16 : 12) : mob ? 14 : 22;
    const cardGap = forExport ? (compact6 ? 7 : spacious3 ? 11 : 9) : mob ? 5 : 14;
    const showClassShort = !mob && !forExport && isViewingAllClasses;

    if (galleryStyle === 'wooden_easel') {
      return (
        <div
          style={{
            background: 'linear-gradient(180deg, #f4f8f5 0%, #e4efe7 100%)',
            border: '2.2px solid #6b947f',
            borderRadius: forExport ? 13 : 16,
            padding: forExport ? (compact6 ? '9px 10px 8px' : spacious3 ? '14px 14px 14px' : '12px 12px 10px') : mob ? '9px 5px 8px' : '18px 16px',
            boxShadow: forExport ? 'none' : '0 8px 20px rgba(28, 58, 44, 0.14)',
            display: 'flex',
            flexDirection: 'column',
            gap: rowGap,
            boxSizing: 'border-box'
          }}
        >
          {sectionsList.map((section) => (
            <div key={section.key || section.id} style={{ display: 'flex', flexDirection: 'column', gap: forExport ? (compact6 ? 6 : 11) : mob ? 12 : 18 }}>
              {showSectionHeader && section.label && (
                <div
                  className="photo-board-section-hdr"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: forExport ? '4px 12px' : mob ? '5px 10px' : '7px 14px',
                    borderRadius: 9,
                    background: 'linear-gradient(180deg, #3f735d 0%, #254a3a 100%)',
                    border: '1.5px solid #9cc2ae',
                    boxShadow: '0 3px 8px rgba(37, 74, 58, 0.18)'
                  }}
                >
                  <span style={{ fontFamily: MOUL_FONT, fontSize: forExport ? 11 : mob ? 11.2 : 12.2, color: '#f2fbf6' }}>
                    {section.label}
                  </span>
                  <span
                    style={{
                      fontSize: forExport ? 9.6 : mob ? 9.8 : 10.5,
                      fontWeight: 800,
                      color: '#d9f5e6',
                      background: 'rgba(255,255,255,0.16)',
                      padding: '1.5px 8px',
                      borderRadius: 999
                    }}
                  >
                    {missingFilter === 'all'
                      ? `មានរូប ${fmtNum(section.sectionWithPhotoCount ?? section.withPhotoCount)} / ${fmtNum(section.sectionTotalCount ?? section.students.length)} អង្គ`
                      : `${activeMissingOption.short} ${fmtNum(section.sectionTotalCount ?? section.students.length)} អង្គ`}
                  </span>
                </div>
              )}
              {section.rows.map((rowStudents, rowIdx) => (
                <div key={`${section.key || section.id}-r-${rowIdx}`} className="photo-board-row" style={{ display: 'flex', flexDirection: 'column' }}>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                      gap: cardGap,
                      padding: mob ? '0 1px' : '0 4px'
                    }}
                  >
                    {rowStudents.map((stu, cIdx) => {
                      const globalIdx = (section.startOffset || 0) + rowIdx * cols + cIdx;
                      const stuKey = `${getStudentKey(stu)}:${globalIdx}`;
                      return (
                        <div key={stuKey} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 0 }}>
                          <div
                            aria-hidden="true"
                            style={{
                              width: mob || compact6 ? 7 : 9,
                              height: mob || compact6 ? 4 : 7,
                              borderRadius: '3px 3px 0 0',
                              background: 'linear-gradient(90deg, #b57d42 0%, #e3b57d 50%, #9e672e 100%)',
                              border: '1px solid #7d4f20',
                              borderBottom: 'none'
                            }}
                          />
                          <div
                            style={{
                              width: '100%',
                              background: 'linear-gradient(180deg, #ffffff 0%, #faf8f3 100%)',
                              borderTop: '1.8px solid #c9965b',
                              borderLeft: '1.8px solid #c9965b',
                              borderRight: '1.8px solid #c9965b',
                              borderBottom: `${mob || compact6 ? 3.5 : 5.5}px solid #a87238`,
                              borderRadius: mob || compact6 ? 7 : 9,
                              padding: forExport ? (compact6 ? '4px 4px 4px' : '6px 5px 6px') : mob ? '4.5px 3.5px 4.5px' : '8px 6px 8px',
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              gap: forExport ? (compact6 ? 2.5 : 4) : mob ? 3.5 : 5,
                              boxShadow: '0 4px 10px rgba(38, 68, 54, 0.14)',
                              boxSizing: 'border-box',
                              minWidth: 0
                            }}
                          >
                            {renderPhotoBox(stu, {
                              ...photoCfg,
                              borderRadius: 4,
                              borderColor: '#cbd5e1'
                            })}
                            <div style={{ textAlign: 'center', width: '100%', minWidth: 0 }}>
                              <div
                                style={{
                                  fontSize: nameSize,
                                  fontWeight: 800,
                                  color: '#1c362b',
                                  lineHeight: 1.42,
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                {fmtNum(globalIdx + 1)}. {stu.name}
                              </div>
                              <div
                                style={{
                                  fontSize: idSize,
                                  fontWeight: 700,
                                  color: '#3e6b58',
                                  lineHeight: 1.32,
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                {stu.studentId ? `ID: ${stu.studentId}` : 'គ្មាន ID'}
                                {showClassShort && stu.__galleryClassShort ? ` • ${stu.__galleryClassShort}` : ''}
                              </div>
                            </div>
                            {renderMissingDocPill(stu)}
                            {!forExport && renderEditActionRow(stu)}
                          </div>
                          <img
                            src={EASEL_LEGS_SVG_DATA_URI}
                            alt=""
                            aria-hidden="true"
                            loading="eager"
                            style={{
                              width: mob ? '72%' : '68%',
                              height: mob || compact6 ? 6 : 9,
                              display: 'block',
                              flexShrink: 0,
                              pointerEvents: 'none'
                            }}
                          />
                        </div>
                      );
                    })}
                  </div>
                  <div
                    style={{
                      height: mob || compact6 ? 5.5 : 8,
                      borderRadius: 99,
                      background: 'linear-gradient(180deg, #a4c4b3 0%, #668f7a 75%, #496e5b 100%)',
                      boxShadow: '0 3px 7px rgba(34, 64, 50, 0.22)'
                    }}
                  />
                </div>
              ))}
            </div>
          ))}
        </div>
      );
    }

    if (galleryStyle === 'smooth_oak_shelf') {
      return (
        <div
          style={{
            background: 'linear-gradient(180deg, #fbf6ec 0%, #f2e6d0 100%)',
            border: '2.4px solid #c99c66',
            borderRadius: forExport ? 14 : 18,
            padding: forExport ? (compact6 ? '9px 10px 8px' : spacious3 ? '14px 14px 14px' : '12px 12px 10px') : mob ? '9px 5px 8px' : '18px 16px',
            boxShadow: forExport ? 'none' : '0 8px 20px rgba(80, 48, 16, 0.14)',
            display: 'flex',
            flexDirection: 'column',
            gap: rowGap,
            boxSizing: 'border-box'
          }}
        >
          {sectionsList.map((section) => (
            <div key={section.key || section.id} style={{ display: 'flex', flexDirection: 'column', gap: forExport ? (compact6 ? 6 : 11) : mob ? 12 : 18 }}>
              {showSectionHeader && section.label && (
                <div
                  className="photo-board-section-hdr"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: forExport ? '4px 12px' : mob ? '5px 10px' : '7px 14px',
                    borderRadius: 11,
                    background: 'linear-gradient(180deg, #fffaf0 0%, #efe0c6 100%)',
                    border: '1.8px solid #c2935c',
                    boxShadow: '0 3px 8px rgba(102, 64, 24, 0.14)'
                  }}
                >
                  <span style={{ fontFamily: MOUL_FONT, fontSize: forExport ? 11 : mob ? 11.2 : 12.2, color: '#5c3612' }}>
                    {section.label}
                  </span>
                  <span
                    style={{
                      fontSize: forExport ? 9.6 : mob ? 9.8 : 10.5,
                      fontWeight: 800,
                      color: '#ffffff',
                      background: 'linear-gradient(180deg, #c28546 0%, #925c24 100%)',
                      padding: '1.5px 9px',
                      borderRadius: 999
                    }}
                  >
                    {missingFilter === 'all'
                      ? `មានរូប ${fmtNum(section.sectionWithPhotoCount ?? section.withPhotoCount)} / ${fmtNum(section.sectionTotalCount ?? section.students.length)} អង្គ`
                      : `${activeMissingOption.short} ${fmtNum(section.sectionTotalCount ?? section.students.length)} អង្គ`}
                  </span>
                </div>
              )}
              {section.rows.map((rowStudents, rowIdx) => (
                <div key={`${section.key || section.id}-r-${rowIdx}`} className="photo-board-row" style={{ display: 'flex', flexDirection: 'column' }}>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                      gap: cardGap,
                      padding: mob ? '0 2px' : '0 6px',
                      position: 'relative',
                      zIndex: 2
                    }}
                  >
                    {rowStudents.map((stu, cIdx) => {
                      const globalIdx = (section.startOffset || 0) + rowIdx * cols + cIdx;
                      const stuKey = `${getStudentKey(stu)}:${globalIdx}`;
                      return (
                        <div
                          key={stuKey}
                          style={{
                            background: 'linear-gradient(180deg, #ffffff 0%, #fdf8ef 100%)',
                            borderTop: '1.6px solid #e0c39b',
                            borderLeft: '1.6px solid #e0c39b',
                            borderRight: '1.6px solid #e0c39b',
                            borderBottom: `${mob || compact6 ? 3.5 : 5}px solid #c49158`,
                            borderRadius: mob || compact6 ? 8 : 12,
                            padding: forExport ? (compact6 ? '4.5px 4px 4.5px' : '6px 5px 6px') : mob ? '5px 3.5px 5px' : '9px 7px 8px',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: forExport ? (compact6 ? 2.5 : 4) : mob ? 3.5 : 5.5,
                            boxShadow: '0 5px 12px rgba(92, 56, 18, 0.16)',
                            boxSizing: 'border-box',
                            minWidth: 0
                          }}
                        >
                          {renderPhotoBox(stu, {
                            ...photoCfg,
                            borderRadius: mob || compact6 ? 5 : 8,
                            borderColor: '#e4cca8'
                          })}
                          <div style={{ textAlign: 'center', width: '100%', minWidth: 0 }}>
                            <div
                              style={{
                                fontSize: nameSize,
                                fontWeight: 800,
                                color: '#452a10',
                                lineHeight: 1.42,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              {fmtNum(globalIdx + 1)}. {stu.name}
                            </div>
                            <div
                              style={{
                                fontSize: idSize,
                                fontWeight: 700,
                                color: '#a46a34',
                                lineHeight: 1.32,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              {stu.studentId ? `ID: ${stu.studentId}` : 'គ្មាន ID'}
                              {showClassShort && stu.__galleryClassShort ? ` • ${stu.__galleryClassShort}` : ''}
                            </div>
                          </div>
                          {renderMissingDocPill(stu)}
                          {!forExport && renderEditActionRow(stu)}
                        </div>
                      );
                    })}
                  </div>
                  <div style={{ marginTop: mob || compact6 ? -3 : -4, position: 'relative', zIndex: 1 }}>
                    <div
                      style={{
                        height: mob || compact6 ? 4.5 : 7,
                        margin: '0 4px',
                        borderRadius: '6px 6px 0 0',
                        background: 'linear-gradient(180deg, #f5d8ad 0%, #dfb377 100%)',
                        border: '1px solid #b5824a',
                        borderBottom: 'none'
                      }}
                    />
                    <div
                      style={{
                        height: mob || compact6 ? 6.5 : 10,
                        borderRadius: '4px 4px 8px 8px',
                        background: 'linear-gradient(180deg, #d19b5c 0%, #a86f35 72%, #84521f 100%)',
                        border: '1.2px solid #754618',
                        boxShadow: '0 5px 12px rgba(78, 46, 12, 0.24)'
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      );
    }

    if (galleryStyle === 'monastic_arch') {
      return (
        <div
          style={{
            background: 'linear-gradient(145deg, #edd28a 0%, #c99a3c 55%, #e3be68 100%)',
            padding: forExport ? 5 : mob ? 4 : 7,
            borderRadius: forExport ? 14 : 16,
            boxShadow: forExport ? 'none' : '0 8px 20px rgba(18, 62, 39, 0.2)',
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column'
          }}
        >
          <div
            style={{
              background: 'linear-gradient(180deg, #fbf8ef 0%, #f2ecdc 100%)',
              border: '1.5px solid #9e7522',
              borderRadius: 10,
              padding: forExport ? (compact6 ? '9px 10px 8px' : spacious3 ? '14px 14px 14px' : '12px 12px 10px') : mob ? '9px 5px 8px' : '16px 16px',
              display: 'flex',
              flexDirection: 'column',
              gap: rowGap
            }}
          >
            {sectionsList.map((section) => (
              <div key={section.key || section.id} style={{ display: 'flex', flexDirection: 'column', gap: forExport ? (compact6 ? 6 : 11) : mob ? 11 : 16 }}>
                {showSectionHeader && section.label && (
                  <div
                    className="photo-board-section-hdr"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: forExport ? '4px 12px' : mob ? '5px 10px' : '7px 14px',
                      borderRadius: 9,
                      background: 'linear-gradient(180deg, #26784d 0%, #154d30 80%, #0e3822 100%)',
                      border: '2px solid #e0b95c',
                      boxShadow: '0 4px 10px rgba(14, 56, 34, 0.24)'
                    }}
                  >
                    <span style={{ fontFamily: MOUL_FONT, fontSize: forExport ? 11 : mob ? 11.2 : 12.2, color: '#fef3c7' }}>
                      ✦ {section.label}
                    </span>
                    <span
                      style={{
                        fontSize: forExport ? 9.6 : mob ? 9.8 : 10.5,
                        fontWeight: 800,
                        color: '#fef08a',
                        background: 'rgba(255,255,255,0.15)',
                        border: '1px solid rgba(224,185,92,0.55)',
                        padding: '1.5px 8px',
                        borderRadius: 999
                      }}
                    >
                      {missingFilter === 'all'
                        ? `មានរូប ${fmtNum(section.sectionWithPhotoCount ?? section.withPhotoCount)} / ${fmtNum(section.sectionTotalCount ?? section.students.length)} អង្គ`
                        : `${activeMissingOption.short} ${fmtNum(section.sectionTotalCount ?? section.students.length)} អង្គ`}
                    </span>
                  </div>
                )}
                {section.rows.map((rowStudents, rowIdx) => (
                  <div
                    key={`${section.key || section.id}-r-${rowIdx}`}
                    className="photo-board-row"
                    style={{
                      display: 'grid',
                      gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                      gap: cardGap,
                      paddingTop: mob || compact6 ? 3 : 5
                    }}
                  >
                    {rowStudents.map((stu, cIdx) => {
                      const globalIdx = (section.startOffset || 0) + rowIdx * cols + cIdx;
                      const stuKey = `${getStudentKey(stu)}:${globalIdx}`;
                      return (
                        <div
                          key={stuKey}
                          style={{
                            position: 'relative',
                            background: 'linear-gradient(180deg, #ffffff 0%, #faf5e6 100%)',
                            borderTop: '1.6px solid #d4aa4c',
                            borderLeft: '1.6px solid #d4aa4c',
                            borderRight: '1.6px solid #d4aa4c',
                            borderBottom: `${mob || compact6 ? 3.5 : 5}px solid #1d613e`,
                            borderRadius: mob || compact6 ? '10px 10px 7px 7px' : '14px 14px 10px 10px',
                            padding: forExport ? (compact6 ? '5px 4px 4px' : '7px 5px 6px') : mob ? '6px 3.5px 5px' : '10px 7px 8px',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: forExport ? (compact6 ? 2.5 : 4) : mob ? 3.5 : 5.5,
                            boxShadow: '0 5px 10px rgba(22, 66, 42, 0.14)',
                            boxSizing: 'border-box',
                            minWidth: 0
                          }}
                        >
                          <span
                            aria-hidden="true"
                            style={{
                              position: 'absolute',
                              top: mob || compact6 ? -3.5 : -5,
                              left: '50%',
                              transform: 'translateX(-50%)',
                              width: mob || compact6 ? 11 : 15,
                              height: mob || compact6 ? 6.5 : 8.5,
                              borderRadius: 99,
                              background: 'linear-gradient(180deg, #f5dc8e 0%, #b88725 100%)',
                              border: '1px solid #8a6214',
                              boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
                            }}
                          />
                          {renderPhotoBox(stu, {
                            ...photoCfg,
                            borderRadius: mob || compact6 ? '6px 6px 4px 4px' : '9px 9px 5px 5px',
                            borderColor: '#cfa349'
                          })}
                          <div style={{ textAlign: 'center', width: '100%', minWidth: 0 }}>
                            <div
                              style={{
                                fontSize: nameSize,
                                fontWeight: 800,
                                color: '#143d27',
                                lineHeight: 1.42,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              {fmtNum(globalIdx + 1)}. {stu.name}
                            </div>
                            <div
                              style={{
                                fontSize: idSize,
                                fontWeight: 700,
                                color: '#9c721b',
                                lineHeight: 1.32,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              {stu.studentId ? `ID: ${stu.studentId}` : 'គ្មាន ID'}
                              {showClassShort && stu.__galleryClassShort ? ` • ${stu.__galleryClassShort}` : ''}
                            </div>
                          </div>
                          {renderMissingDocPill(stu)}
                          {!forExport && renderEditActionRow(stu)}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      );
    }

    // Default: #01 ព្យួរកញ្ចក់-ឈើ 3D ស្ទូឌីយោ (Hanging Brass Rail + Smooth Oak 3D Frames)
    return (
      <div
        style={{
          background: 'radial-gradient(ellipse at 50% 0%, #ffffff 0%, #f1ece3 65%, #e5ddd0 100%)',
          border: '2.4px solid #966c42',
          borderRadius: forExport ? 14 : 16,
          padding: forExport ? (compact6 ? '9px 10px 8px' : spacious3 ? '14px 14px 14px' : '12px 12px 10px') : mob ? '9px 5px 8px' : '18px 16px',
          boxShadow: forExport ? 'none' : '0 8px 20px rgba(48, 32, 16, 0.14)',
          display: 'flex',
          flexDirection: 'column',
          gap: rowGap,
          boxSizing: 'border-box'
        }}
      >
        {sectionsList.map((section) => (
          <div key={section.key || section.id} style={{ display: 'flex', flexDirection: 'column', gap: forExport ? (compact6 ? 6 : 11) : mob ? 12 : 18 }}>
            {showSectionHeader && section.label && (
              <div
                className="photo-board-section-hdr"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: forExport ? '4px 12px' : mob ? '5px 10px' : '7px 14px',
                  borderRadius: 9,
                  background: 'linear-gradient(180deg, #5c3e24 0%, #3b2514 100%)',
                  border: '1.5px solid #d9b264',
                  boxShadow: '0 4px 10px rgba(59, 37, 20, 0.22)'
                }}
              >
                <span style={{ fontFamily: MOUL_FONT, fontSize: forExport ? 11 : mob ? 11.2 : 12.2, color: '#fcf4e4' }}>
                  {section.label}
                </span>
                <span
                  style={{
                    fontSize: forExport ? 9.6 : mob ? 9.8 : 10.5,
                    fontWeight: 800,
                    color: '#f7dc9c',
                    background: 'rgba(255,255,255,0.14)',
                    padding: '1.5px 8px',
                    borderRadius: 999
                  }}
                >
                  {missingFilter === 'all'
                    ? `មានរូប ${fmtNum(section.sectionWithPhotoCount ?? section.withPhotoCount)} / ${fmtNum(section.sectionTotalCount ?? section.students.length)} អង្គ`
                    : `${activeMissingOption.short} ${fmtNum(section.sectionTotalCount ?? section.students.length)} អង្គ`}
                </span>
              </div>
            )}
            {section.rows.map((rowStudents, rowIdx) => (
              <div key={`${section.key || section.id}-r-${rowIdx}`} className="photo-board-row" style={{ display: 'flex', flexDirection: 'column' }}>
                <div
                  style={{
                    height: mob || compact6 ? 5 : 6.5,
                    borderRadius: 99,
                    background: 'linear-gradient(180deg, #f7e2a6 0%, #c4943a 52%, #785518 100%)',
                    boxShadow: '0 3px 6px rgba(48, 32, 16, 0.22)'
                  }}
                />
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                    gap: cardGap,
                    paddingTop: 0
                  }}
                >
                  {rowStudents.map((stu, cIdx) => {
                    const globalIdx = (section.startOffset || 0) + rowIdx * cols + cIdx;
                    const stuKey = `${getStudentKey(stu)}:${globalIdx}`;
                    return (
                      <div
                        key={stuKey}
                        style={{
                          position: 'relative',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          minWidth: 0
                        }}
                      >
                        <img
                          src={HANGING_CORD_SVG_DATA_URI}
                          alt=""
                          aria-hidden="true"
                          loading="eager"
                          width={mob || compact6 ? 18 : 24}
                          height={mob || compact6 ? 10 : 13}
                          style={{
                            display: 'block',
                            marginTop: mob || compact6 ? -2 : -3,
                            marginBottom: -1,
                            flexShrink: 0,
                            pointerEvents: 'none'
                          }}
                        />
                        <div
                          style={{
                            width: '100%',
                            background: 'linear-gradient(145deg, #dfad72 0%, #be8344 50%, #8d5924 100%)',
                            padding: forExport ? (compact6 ? 3.5 : 5) : mob ? 3.5 : 6,
                            borderRadius: mob || compact6 ? 7 : 9,
                            border: '1px solid #75491c',
                            boxShadow: '0 6px 13px rgba(58, 38, 18, 0.22)',
                            boxSizing: 'border-box'
                          }}
                        >
                          <div
                            style={{
                              background: '#ffffff',
                              borderRadius: mob || compact6 ? 4 : 5,
                              padding: forExport ? (compact6 ? '3.5px 3.5px 3.5px' : '5px 4.5px 5px') : mob ? '4px 3px 4px' : '7px 6px 7px',
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              gap: forExport ? (compact6 ? 2.5 : 4) : mob ? 3.5 : 5,
                              boxSizing: 'border-box',
                              minWidth: 0
                            }}
                          >
                            {renderPhotoBox(stu, {
                              ...photoCfg,
                              borderRadius: 3,
                              borderColor: '#cbd5e1'
                            })}
                            <div style={{ textAlign: 'center', width: '100%', minWidth: 0 }}>
                              <div
                                style={{
                                  fontSize: nameSize,
                                  fontWeight: 800,
                                  color: '#2e1f12',
                                  lineHeight: 1.42,
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                {fmtNum(globalIdx + 1)}. {stu.name}
                              </div>
                              <div
                                style={{
                                  fontSize: idSize,
                                  fontWeight: 700,
                                  color: '#8a5a2b',
                                  lineHeight: 1.32,
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                {stu.studentId ? `ID: ${stu.studentId}` : 'គ្មាន ID'}
                                {showClassShort && stu.__galleryClassShort ? ` • ${stu.__galleryClassShort}` : ''}
                              </div>
                            </div>
                            {renderMissingDocPill(stu)}
                            {!forExport && renderEditActionRow(stu)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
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
        alignItems: isMobile ? (focusStudent ? 'flex-end' : 'stretch') : 'center',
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
        /* Harmonized Warm Wood/Parchment Photo Gallery Modal (#09 Corkboard Polaroid + #05 Monastic Wood Rows) */
        <div
          style={{
            width: '100%',
            maxWidth: isMobile ? '100%' : 960,
            height: isMobile ? '100dvh' : 'auto',
            maxHeight: isMobile ? '100dvh' : '92dvh',
            background: currentStyleMeta.surface,
            color: currentStyleMeta.textMain,
            border: isMobile ? 'none' : `1.5px solid ${currentStyleMeta.chromeBorder}`,
            borderRadius: isMobile ? 0 : 18,
            padding: isMobile
              ? 'calc(10px + env(safe-area-inset-top, 0px)) 10px calc(14px + env(safe-area-inset-bottom, 0px))'
              : '16px 20px',
            boxShadow: isMobile ? 'none' : '0 24px 60px rgba(42, 24, 8, 0.42)',
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column',
            gap: isMobile ? 8 : 10
          }}
        >
          {/* Unified Warm Header Bar: Title + Visual Mode Thumb List + PNG / PDF / Print + Close */}
          <div
            style={{
              display: 'flex',
              flexDirection: isMobile ? 'column' : 'row',
              alignItems: isMobile ? 'stretch' : 'center',
              justifyContent: 'space-between',
              gap: 8,
              background: currentStyleMeta.chromeBg,
              border: `1px solid ${currentStyleMeta.chromeBorder}`,
              borderRadius: 12,
              padding: isMobile ? '8px 10px' : '9px 12px',
              flexShrink: 0
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, minWidth: 0 }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  minWidth: 0
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: 4,
                    height: isMobile ? 18 : 20,
                    borderRadius: 999,
                    background: currentStyleMeta.accent,
                    flexShrink: 0
                  }}
                />
                <div
                  style={{
                    fontFamily: MOUL_FONT,
                    fontSize: isMobile ? 13.4 : 15,
                    fontWeight: 400,
                    color: currentStyleMeta.accentDark,
                    lineHeight: 1.55,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {resolvedTitle}
                </div>
              </div>
              {isMobile && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="បិទ"
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 8,
                    border: `1px solid ${currentStyleMeta.chromeBorder}`,
                    background: '#fffdf8',
                    color: currentStyleMeta.textMain,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    flexShrink: 0
                  }}
                >
                  <X size={16} />
                </button>
              )}
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: isMobile ? 5 : 6,
                flexWrap: 'nowrap'
              }}
            >
              {renderStylePickerDropdown()}

              <button
                type="button"
                disabled={Boolean(exportBusy)}
                onClick={handleDownloadBoardPng}
                title="ទាញយកផ្ទាំងរូបថតជា PNG"
                style={{
                  flex: isMobile ? 1 : '0 0 auto',
                  height: 32,
                  padding: isMobile ? '0 8px' : '0 10px',
                  borderRadius: 8,
                  border: 'none',
                  background: currentStyleMeta.pngBg || '#1f6f78',
                  color: '#ffffff',
                  fontSize: 11.6,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4,
                  cursor: exportBusy ? 'wait' : 'pointer',
                  whiteSpace: 'nowrap'
                }}
              >
                <ImageIcon size={13.5} />
                <span>{exportBusy === 'png' ? '...' : 'PNG'}</span>
              </button>

              <button
                type="button"
                disabled={Boolean(exportBusy)}
                onClick={handleDownloadBoardPdf}
                title="ទាញយកផ្ទាំងរូបថតជា PDF A4"
                style={{
                  flex: isMobile ? 1 : '0 0 auto',
                  height: 32,
                  padding: isMobile ? '0 8px' : '0 10px',
                  borderRadius: 8,
                  border: 'none',
                  background: currentStyleMeta.pdfBg || '#a63a2b',
                  color: '#ffffff',
                  fontSize: 11.6,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4,
                  cursor: exportBusy ? 'wait' : 'pointer',
                  whiteSpace: 'nowrap'
                }}
              >
                <FileText size={13.5} />
                <span>{exportBusy === 'pdf' ? '...' : 'PDF'}</span>
              </button>

              <button
                type="button"
                disabled={Boolean(exportBusy)}
                onClick={handlePrintBoard}
                title="ព្រីនផ្ទាំងរូបថត A4"
                style={{
                  flex: isMobile ? 1 : '0 0 auto',
                  height: 32,
                  padding: isMobile ? '0 8px' : '0 10px',
                  borderRadius: 8,
                  border: 'none',
                  background: currentStyleMeta.printBg || currentStyleMeta.accentDark,
                  color: '#ffffff',
                  fontSize: 11.6,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4,
                  cursor: exportBusy ? 'wait' : 'pointer',
                  whiteSpace: 'nowrap'
                }}
              >
                <Printer size={13.5} />
                <span>{exportBusy === 'print' ? '...' : 'Print'}</span>
              </button>

              {!isMobile && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="បិទ"
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 8,
                    border: `1px solid ${currentStyleMeta.chromeBorder}`,
                    background: '#fffdf8',
                    color: currentStyleMeta.textMain,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    flexShrink: 0
                  }}
                >
                  <X size={17} />
                </button>
              )}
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
                background: currentStyleMeta.chromeBg,
                border: `1px solid ${currentStyleMeta.chromeBorder}`,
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
                        border: isActive ? `1px solid ${currentStyleMeta.accent}` : `1px solid ${currentStyleMeta.chromeBorder}`,
                        background: isActive ? currentStyleMeta.accent : '#fffdf8',
                        color: isActive ? '#ffffff' : currentStyleMeta.textMain,
                        fontSize: isMobile ? 10.6 : 12.2,
                        fontWeight: 700,
                        fontFamily: 'inherit',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: isMobile ? 3.5 : 6,
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        boxShadow: isActive ? '0 2px 6px rgba(66, 40, 14, 0.18)' : 'none',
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
                          background: isActive ? 'rgba(255,255,255,0.22)' : currentStyleMeta.chromeBg,
                          color: isActive ? '#ffffff' : currentStyleMeta.textMuted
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

          {/* Search Bar + Mobile Missing Filter Dropdown */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            <div style={{ position: 'relative', flex: '1 1 auto', minWidth: 0 }}>
              <Search size={15} color={currentStyleMeta.textMuted} style={{ position: 'absolute', left: 11, top: 10, pointerEvents: 'none' }} />
              <input
                type="text"
                placeholder="ស្វែងរកឈ្មោះ ឬ ID សម្គាល់..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{
                  width: '100%',
                  height: 35,
                  padding: '0 12px 0 34px',
                  borderRadius: 9,
                  border: `1.5px solid ${currentStyleMeta.chromeBorder}`,
                  fontSize: 13,
                  fontFamily: 'inherit',
                  boxSizing: 'border-box',
                  background: '#fffdf8',
                  color: currentStyleMeta.textMain
                }}
              />
            </div>
            {(isMobile || !hasClassTabs) && renderFilterDropdown()}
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
              ) : (
                renderStyledBoard(displaySections, {
                  forExport: false,
                  cols: rowChunkSize,
                  compact6: false,
                  showSectionHeader: isViewingAllClasses
                })
              )}
            </div>
          </div>

          {/* Transient Offscreen Discrete 794×1123 A4 Export Stage (1 Class = 1 Closed 4-Sided 3D A4 Sheet!) */}
          {exportStaging && discreteA4Pages.length > 0 && (
            <div
              ref={exportStageRef}
              aria-hidden="true"
              style={{
                position: 'fixed',
                left: -12000,
                top: 0,
                width: 794,
                background: '#ffffff',
                display: 'flex',
                flexDirection: 'column',
                gap: 16,
                pointerEvents: 'none',
                zIndex: -9999
              }}
            >
              {discreteA4Pages.map((page, pIdx) => (
                <div
                  key={page.key}
                  className="photo-a4-discrete-page"
                  style={{
                    width: 794,
                    minHeight: exportBusy === 'png' && discreteA4Pages.length === 1 ? 'auto' : 1123,
                    background: '#ffffff',
                    color: '#0f172a',
                    padding: '15px 18px 16px',
                    boxSizing: 'border-box',
                    fontFamily: SIEMREAP_FONT,
                    display: 'flex',
                    flexDirection: 'column'
                  }}
                >
                  {/* Clean Official A4 Page Header (repeated on every page with page number!) */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      paddingBottom: 7,
                      marginBottom: 8,
                      borderBottom: `2px solid ${currentStyleMeta.accent}`,
                      flexShrink: 0
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                      <img
                        src="/logo-header.png"
                        alt=""
                        width={36}
                        height={36}
                        crossOrigin="anonymous"
                        loading="eager"
                        style={{
                          borderRadius: '50%',
                          border: '1.5px solid #f59e0b',
                          background: '#ffffff',
                          padding: 2,
                          objectFit: 'contain',
                          flexShrink: 0
                        }}
                      />
                      <div style={{ lineHeight: 1.55 }}>
                        <div style={{ fontFamily: MOUL_FONT, fontSize: 10.2, color: '#0f172a', whiteSpace: 'nowrap' }}>
                          ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង
                        </div>
                        <div style={{ fontFamily: MOUL_FONT, fontSize: 9.4, color: '#92400e', whiteSpace: 'nowrap' }}>
                          ក្រុងកំពង់ចាម
                        </div>
                      </div>
                    </div>

                    <div style={{ textAlign: 'center', minWidth: 0 }}>
                      <div style={{ fontFamily: MOUL_FONT, fontSize: 12.8, color: currentStyleMeta.accentDark, whiteSpace: 'nowrap' }}>
                        {page.label ? `${baseTitle || 'រូបសិស្សបច្ចុប្បន្ន'} — ${page.label}` : exportTitle}
                      </div>
                      <div style={{ fontSize: 10.2, fontWeight: 700, color: currentStyleMeta.textMuted }}>
                        {missingFilter === 'all'
                          ? `មានរូប៖ ${fmtNum(page.sectionWithPhotoCount)} / ${fmtNum(page.sectionTotalCount)} អង្គ`
                          : `${activeMissingOption.short}៖ ${fmtNum(page.sectionTotalCount)} អង្គ`}
                      </div>
                    </div>

                    <div style={{ width: 120, textAlign: 'right', flexShrink: 0 }}>
                      <div style={{ fontSize: 10, fontWeight: 800, color: currentStyleMeta.accentDark }}>
                        ទំព័រ {fmtNum(pIdx + 1)} / {fmtNum(discreteA4Pages.length)}
                      </div>
                      <div style={{ fontSize: 9.4, fontWeight: 700, color: '#64748b' }}>
                        សរុបក្នុងទំព័រ៖ {fmtNum(page.students.length)} អង្គ
                      </div>
                    </div>
                  </div>

                  {/* Complete 4-Sided Closed 3D Frame for This Exact Page */}
                  {renderStyledBoard([page], {
                    forExport: true,
                    cols: 5,
                    compact6: page.isCompact6,
                    spacious3: page.isSpacious3,
                    showSectionHeader: Boolean(page.label)
                  })}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
}
