import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import {
  Briefcase,
  Award,
  CalendarOff,
  Edit3,
  ArrowLeft,
  Link2,
  Copy,
  Check,
  ExternalLink,
  RefreshCw,
  Send,
  Camera,
  Upload,
  Trash2,
  X,
  Lock,
  Unlock
} from 'lucide-react';
import A4SheetScaler from './A4SheetScaler';
import { useRegisterMobileSubTabs } from '../utils/mobileSubTabBus';
import JoinedExportBar from './JoinedExportBar';
import RightPaperBookmarkRail from './RightPaperBookmarkRail';
import ReportSectionDrawer, { ReportEditModeBar } from './ReportSectionDrawer';
import ReportEditableZone from './ReportEditableZone';
import KhmerRichTextarea from './KhmerRichTextarea';
import KhmerInlineFormatted from './KhmerInlineFormatted';
import AdminBlueprintSheet from './AdminBlueprintSheet';
import { DOC_FONTS } from '../utils/documentTypographyStandard';
import { computePcDockedLayout } from '../utils/pcDockedLayout';
import { useDockedEditViewport } from '../utils/useDockedEditViewport';
import { toKhmerDigits } from '../utils/khmerNumerals';
import {
  cleanFillableInput,
  cleanDocNoInput,
  displayFillable,
  getBookmarkItemLabel
} from '../utils/fillableFieldHelpers';
import {
  TEACHER_ROLE_OPTIONS,
  buildTeacherApplicationBlueprint,
  buildTeacherCvBlueprint,
  buildTeacherContractBlueprint,
  buildTeacherCertificateBlueprint,
  buildTeacherLeaveBlueprint
} from '../utils/adminDocBlueprint';
import { exportAdminBlueprintToWord } from '../utils/wordExporter';
import { exportElementToPdf } from '../utils/pdfExporter';
import {
  buildPublicTeacherHrUrl,
  fetchTeacherHrConfig,
  saveTeacherHrConfig,
  deleteOnlineTeacherSubmission,
  formatLeaveDaysPhrase
} from '../utils/teacherOnlineIntake';
import {
  uploadPortrait4x6ToStorage,
  deletePhotoFromStorageByUrl
} from '../utils/photoStorageService';
import PhotoStorageAlertBanner from './PhotoStorageAlertBanner';

const MOUL_FONT = DOC_FONTS.MOUL;

const APP_EDIT_SECTIONS = [
  { id: 'personal', shortLabel: 'ព័ត៌មានផ្ទាល់ខ្លួន', label: 'ព័ត៌មានផ្ទាល់ខ្លួនគ្រូ (ឈ្មោះ ភេទ ថ្ងៃកំណើត)' },
  { id: 'birth_edu', shortLabel: 'កំណើត & វប្បធម៌', label: 'ទីកន្លែងកំណើត កម្រិតវប្បធម៌ និងអង្គភាព' },
  { id: 'contact', shortLabel: 'ទំនាក់ទំនង', label: 'អាសយដ្ឋានបច្ចុប្បន្ន និងព័ត៌មានទំនាក់ទំនង' },
  { id: 'signatures', shortLabel: 'ហត្ថលេខា', label: 'កាលបរិច្ឆេទ និងហត្ថលេខា' }
];

const CERT_EDIT_SECTIONS = [
  { id: 'header', shortLabel: 'ក្បាល & លេខលិខិត', label: 'ក្បាលឯកសារ លេខលិខិត និងអ្នកបញ្ជាក់' },
  { id: 'teacher', shortLabel: 'ព័ត៌មានគ្រូ', label: 'ព័ត៌មានផ្ទាល់ខ្លួនគ្រូ' },
  { id: 'work', shortLabel: 'តំណែង & អង្គភាព', label: 'មុខតំណែង និងអង្គភាពបម្រើការងារ' },
  { id: 'confirm', shortLabel: 'ឃ្លាបញ្ជាក់', label: 'ឃ្លាបញ្ជាក់ និងសុពលភាពលិខិត' },
  { id: 'signatures', shortLabel: 'ហត្ថលេខា', label: 'កាលបរិច្ឆេទ និងហត្ថលេខា' }
];

const LEAVE_EDIT_SECTIONS = [
  { id: 'teacher', shortLabel: 'ព័ត៌មានគ្រូ', label: 'ព័ត៌មានគ្រូសុំច្បាប់' },
  { id: 'leave_detail', shortLabel: 'រយៈពេល & មូលហេតុ', label: 'រយៈពេលឈប់សម្រាក និងមូលហេតុ' },
  { id: 'signatures', shortLabel: 'ហត្ថលេខា', label: 'កាលបរិច្ឆេទ និងហត្ថលេខា' }
];

function getTeacherHrStorageKey(year = '2026') {
  const y = String(year || '2026').replace(/[^0-9]/g, '') || '2026';
  return `teacher-hr-leave-${y}`;
}

function sanitizeTeacherRecordForEdit(type, rec) {
  if (!rec || typeof rec !== 'object') return rec;
  if (type === 'application') {
    return {
      ...rec,
      roleType: cleanFillableInput(rec.roleType || rec.position),
      nameKh: cleanFillableInput(rec.nameKh),
      nameLatin: cleanFillableInput(rec.nameLatin),
      gender: cleanFillableInput(rec.gender),
      age: cleanFillableInput(rec.age),
      dob: cleanFillableInput(rec.dob),
      birthVillage: cleanFillableInput(rec.birthVillage),
      birthCommune: cleanFillableInput(rec.birthCommune),
      birthDistrict: cleanFillableInput(rec.birthDistrict),
      birthProvince: cleanFillableInput(rec.birthProvince),
      currentAddress: cleanFillableInput(rec.currentAddress),
      education: cleanFillableInput(rec.education),
      idCardNo: cleanFillableInput(rec.idCardNo),
      phone: cleanFillableInput(rec.phone),
      email: cleanFillableInput(rec.email),
      lunarDate: cleanFillableInput(rec.lunarDate),
      solarDate: cleanFillableInput(rec.solarDate),
      directorLunarDate: cleanFillableInput(rec.directorLunarDate),
      directorSolarDate: cleanFillableInput(rec.directorSolarDate)
    };
  }
  if (type === 'certificate') {
    return {
      ...rec,
      docNoLine: cleanDocNoInput(rec.docNoLine),
      nameKh: cleanFillableInput(rec.nameKh),
      nameLatin: cleanFillableInput(rec.nameLatin),
      gender: cleanFillableInput(rec.gender),
      dob: cleanFillableInput(rec.dob),
      birthPlace: cleanFillableInput(rec.birthPlace),
      currentAddress: cleanFillableInput(rec.currentAddress),
      position: cleanFillableInput(rec.position),
      confirmParagraph: cleanFillableInput(rec.confirmParagraph),
      usageParagraph: cleanFillableInput(rec.usageParagraph),
      lunarDate: cleanFillableInput(rec.lunarDate),
      solarDate: cleanFillableInput(rec.solarDate)
    };
  }
  return {
    ...rec,
    teacherName: cleanFillableInput(rec.teacherName),
    gender: cleanFillableInput(rec.gender),
    position: cleanFillableInput(rec.position),
    subjectOrClass: cleanFillableInput(rec.subjectOrClass),
    phone: cleanFillableInput(rec.phone),
    daysCount: cleanFillableInput(rec.daysCount),
    fromDate: cleanFillableInput(rec.fromDate),
    toDate: cleanFillableInput(rec.toDate),
    reason: cleanFillableInput(rec.reason),
    approvedDaysText: cleanFillableInput(rec.approvedDaysText),
    lunarDate: cleanFillableInput(rec.lunarDate),
    solarDate: cleanFillableInput(rec.solarDate)
  };
}

function buildDefaultTeacherHrState(year = '2026') {
  const yKh = toKhmerDigits(year || '2026');
  return {
    id: `admin-${getTeacherHrStorageKey(year)}`,
    teacherHrV1: true,
    year: String(year || '2026'),
    applications: [
      {
        id: 'app-1',
        yearText: yKh,
        roleType: '',
        nameKh: '',
        nameLatin: '',
        gender: '',
        age: '',
        nationality: 'ខ្មែរ',
        dob: '',
        birthVillage: '',
        birthCommune: '',
        birthDistrict: '',
        birthProvince: '',
        currentAddress: '',
        education: '',
        idCardNo: '',
        phone: '',
        email: '',
        staffStatus: '',
        workUnit: 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង នៃមន្ទីរធម្មការនិងសាសនា ខេត្តកំពង់ចាម',
        lunarDate: '',
        solarDate: '',
        directorLunarDate: '',
        directorSolarDate: ''
      }
    ],
    certificates: [
      {
        id: 'cert-1',
        ministryLine: 'មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម',
        schoolLine: 'ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង',
        districtLine: 'ក្រុងកំពង់ចាម',
        docNoLine: '',
        certifierLine: 'នាយកសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម',
        nameKh: 'យូ ផានិត',
        nameLatin: 'YOU PHANIT',
        gender: 'ប្រុស',
        dob: '០១-កុម្ភៈ-២០០០',
        birthPlace: 'ភូមិសង្គមមានជ័យ ឃុំមេមត់ ស្រុកមេមត់ ខេត្តកំពង់ចាម',
        currentAddress: 'ភូមិបឹងបាសាក់ សង្កាត់សំបួរមាស ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម',
        position: 'គ្រូជាប់កិច្ចសន្យា',
        workUnitLine1: 'នៅសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម',
        workUnitLine2: 'នៃមន្ទីរធម្មការនិងសាសនា ខេត្តកំពង់ចាម',
        confirmParagraph: 'ពិតជាគ្រូជាប់កិច្ចសន្យារបស់មន្ទីរធម្មការនិងសាសនា ខេត្តកំពង់ចាម ពិតប្រាកដមែន។',
        usageParagraph: 'វិញ្ញាបនបត្ររដ្ឋបាលនេះត្រូវបានចេញជូនសាមីខ្លួនដើម្បីយកទៅប្រើប្រាស់ជាផ្លូវការតាមដែលអាចប្រើបាន។',
        validityParagraph: 'លិខិតបញ្ជាក់នេះមានសុពលភាពរយៈពេល ៣ខែ គិតចាប់ពីថ្ងៃចុះហត្ថលេខានេះតទៅ៕',
        lunarDate: 'ថ្ងៃពុធ ៩កើត ខែកត្តិក ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០',
        solarDate: 'កំពង់ចាម ថ្ងៃទី១៨ ខែវិច្ឆិកា ឆ្នាំ២០២៦',
        signerTitle: 'នាយកសាលា'
      }
    ],
    teacherLeaves: [
      {
        id: 'tleave-1',
        ministryLine: 'មន្ទីរធម្មការ និងសាសនាខេត្តកំពង់ចាម',
        schoolLine: 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង',
        districtLine: 'ក្រុងកំពង់ចាម',
        teacherName: '',
        gender: '',
        position: '',
        subjectOrClass: '',
        phone: '',
        daysCount: '',
        fromDate: '',
        toDate: '',
        reason: '',
        approvedDaysText: '',
        lunarDate: '',
        solarDate: ''
      }
    ]
  };
}

const getHrBookmarkLabel = (item) => getBookmarkItemLabel([item.nameKh, item.teacherName], 'ក្រដាសទទេ');

const inputStyle = { width: '100%', height: 36, padding: '0 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, fontFamily: 'inherit', boxSizing: 'border-box', background: '#ffffff', color: '#0f172a' };
const labelStyle = { display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 4 };

export default function TeacherHrLeaveView({
  activeYear = '2026',
  adminReports = {},
  useKhmerNumerals = true,
  isMobile = false,
  mobilePreviewA4 = false,
  canEdit = true,
  canDownloadPdf = true,
  canExportOffice = true,
  onPrint,
  onUpdateAdminReport,
  onBackToMain
}) {
  const [subTab, setSubTab] = useState('application'); // 'application' | 'certificate' | 'leave'
  const [appPart, setAppPart] = useState('request'); // 'request' | 'cv' | 'contract'
  const [selectedIds, setSelectedIds] = useState({ application: 'app-1', certificate: 'cert-1', leave: 'tleave-1' });
  const [isEditing, setIsEditing] = useState(false);
  const [activeEditSection, setActiveEditSection] = useState(null);
  const [editor, setEditor] = useState(null);
  const [draftBaselineJson, setDraftBaselineJson] = useState('');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const toastRef = useRef(null);
  const { viewportWidth, headerHeight } = useDockedEditViewport(isMobile);

  // Online Link Modal & Per-Tab Config State (Application / Certificate / Leave)
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkCfgs, setLinkCfgs] = useState({
    application: { isOpen: true, pinCode: '' },
    certificate: { isOpen: true, pinCode: '' },
    leave: { isOpen: true, pinCode: '' }
  });
  const [pinDrafts, setPinDrafts] = useState({ application: '', certificate: '', leave: '' });
  const [savingLinkCfg, setSavingLinkCfg] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [checkingOnline, setCheckingOnline] = useState(false);
  const [editorPhotoBusy, setEditorPhotoBusy] = useState(false);
  const editorPhotoUploadRef = useRef(null);
  const editorPhotoCameraRef = useRef(null);

  const linkCfg = linkCfgs[subTab] || { isOpen: true, pinCode: '' };
  const pinDraft = pinDrafts[subTab] ?? '';
  const publicOnlineUrl = useMemo(() => buildPublicTeacherHrUrl(subTab, activeYear), [subTab, activeYear]);
  const isLocalhostOrigin =
    typeof window !== 'undefined' && /^(localhost|127\.0\.0\.1)$/i.test(window.location?.hostname || '');

  const activeLinkMeta = useMemo(() => {
    const yKh = toKhmerDigits(activeYear);
    if (subTab === 'certificate') {
      return {
        btnPc: 'Link លិខិតបញ្ជាក់ Online',
        btnMobile: 'Link លិខិតបញ្ជាក់',
        title: 'Link ស្នើសុំលិខិតបញ្ជាក់រដ្ឋបាលគ្រូ Online',
        subtitle: 'ផ្ញើឱ្យគ្រូបំពេញលើទូរសព្ទ → រត់ចូលក្រដាសវិញ្ញាបនបត្ររដ្ឋបាលស្វ័យប្រវត្តិ',
        openHint: 'គ្រូអាចបើក Link បំពេញសំណើលិខិតបញ្ជាក់បានភ្លាម (លេខលិខិតទុកឱ្យរដ្ឋបាលចុះ)',
        tgPrefix: `សូមគោរព និងជម្រាបសួរ! សូមចុច Link ខាងក្រោមដើម្បីបំពេញសំណើសុំលិខិតបញ្ជាក់រដ្ឋបាលគ្រូ ប្រចាំឆ្នាំ${yKh} (សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង)៖`
      };
    }
    if (subTab === 'leave') {
      return {
        btnPc: 'Link សុំច្បាប់គ្រូ Online',
        btnMobile: 'Link សុំច្បាប់',
        title: 'Link ពាក្យសុំច្បាប់ឈប់សម្រាកគ្រូ Online',
        subtitle: 'ផ្ញើឱ្យគ្រូបំពេញលើទូរសព្ទ → រត់ចូលក្រដាសពាក្យសុំច្បាប់គ្រូស្វ័យប្រវត្តិ',
        openHint: 'គ្រូអាចបើក Link សុំច្បាប់ឈប់សម្រាក និងគណនាចំនួនថ្ងៃស្វ័យប្រវត្តិបានភ្លាម',
        tgPrefix: `សូមគោរព និងជម្រាបសួរ! សូមចុច Link ខាងក្រោមដើម្បីដាក់ពាក្យសុំច្បាប់ឈប់សម្រាកគ្រូ ប្រចាំឆ្នាំ${yKh} (សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង)៖`
      };
    }
    return {
      btnPc: 'Link ដាក់ពាក្យ Online',
      btnMobile: 'Link ដាក់ពាក្យ',
      title: 'Link ដាក់ពាក្យសុំបម្រើការងារ Online',
      subtitle: 'ផ្ញើឱ្យគ្រូបំពេញលើទូរសព្ទ → រត់ចូលទាំង ៣ ក្រដាសស្វ័យប្រវត្តិ',
      openHint: 'គ្រូអាចបើក Link បំពេញ និង Upload រូប ៤×៦ បានភ្លាម',
      tgPrefix: `សូមគោរព និងជម្រាបសួរ! សូមចុច Link ខាងក្រោមដើម្បីបំពេញពាក្យសុំបម្រើការងារ ប្រចាំឆ្នាំ${yKh} (សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង)៖`
    };
  }, [subTab, activeYear]);

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    if (toastRef.current) clearTimeout(toastRef.current);
    toastRef.current = setTimeout(() => setToastMsg(''), 3200);
  }, []);

  // Load Online Link open/closed status for all 3 HR tabs
  useEffect(() => {
    let alive = true;
    Promise.all([
      fetchTeacherHrConfig('application', activeYear),
      fetchTeacherHrConfig('certificate', activeYear),
      fetchTeacherHrConfig('leave', activeYear)
    ]).then(([appCfg, certCfg, leaveCfg]) => {
      if (!alive) return;
      setLinkCfgs({
        application: { isOpen: appCfg?.isOpen !== false, pinCode: appCfg?.pinCode || '' },
        certificate: { isOpen: certCfg?.isOpen !== false, pinCode: certCfg?.pinCode || '' },
        leave: { isOpen: leaveCfg?.isOpen !== false, pinCode: leaveCfg?.pinCode || '' }
      });
      setPinDrafts({
        application: appCfg?.pinCode || '',
        certificate: certCfg?.pinCode || '',
        leave: leaveCfg?.pinCode || ''
      });
    });
    return () => {
      alive = false;
    };
  }, [activeYear]);

  // Listen for real-time auto-imported online teacher submissions -> auto-select in matching tab & notify
  useEffect(() => {
    const onAutoImported = (ev) => {
      const detail = ev?.detail || {};
      const evYear = String(detail.year || '').replace(/[^0-9]/g, '');
      const curYear = String(activeYear || '2026').replace(/[^0-9]/g, '');
      if (evYear && curYear && evYear !== curYear) return;
      const targetTab =
        detail.formType === 'certificate' ? 'certificate' : detail.formType === 'leave' ? 'leave' : 'application';
      if (detail.latestId && !isEditing) {
        setSelectedIds((p) => ({ ...p, [targetTab]: detail.latestId }));
      }
      const typeLabel =
        targetTab === 'certificate'
          ? 'លិខិតបញ្ជាក់គ្រូ Online'
          : targetTab === 'leave'
            ? 'ពាក្យសុំច្បាប់គ្រូ Online'
            : 'ពាក្យសុំបម្រើការងារ Online';
      const label = detail.count > 1
        ? `ទទួល${typeLabel} ថ្មី ${toKhmerDigits(detail.count)} ច្បាប់ (រត់ចូលក្រដាសស្វ័យប្រវត្តិ!)`
        : `ទទួល${typeLabel} ថ្មី៖ ${detail.latestName || 'គ្រូថ្មី'} (រត់ចូលក្រដាសស្វ័យប្រវត្តិ!)`;
      showToast(label);
    };
    window.addEventListener('teacher-online-auto-imported', onAutoImported);
    return () => window.removeEventListener('teacher-online-auto-imported', onAutoImported);
  }, [activeYear, isEditing, showToast]);

  const handleToggleOnlineLinkOpen = async () => {
    if (!canEdit || savingLinkCfg) return;
    setSavingLinkCfg(true);
    try {
      const next = await saveTeacherHrConfig(subTab, activeYear, { isOpen: !linkCfg.isOpen, pinCode: pinDraft.trim() });
      setLinkCfgs((p) => ({ ...p, [subTab]: { isOpen: next.isOpen, pinCode: next.pinCode } }));
      showToast(next.isOpen ? 'បានបើក Link ទទួលពាក្យ Online ហើយ' : 'បានបិទ Link ទទួលពាក្យ Online បណ្ដោះអាសន្ន');
    } catch (err) {
      alert(err?.message || 'មិនអាចផ្លាស់ប្ដូរស្ថានភាព Link បានទេ');
    } finally {
      setSavingLinkCfg(false);
    }
  };

  const handleSaveOnlinePin = async () => {
    if (!canEdit || savingLinkCfg) return;
    setSavingLinkCfg(true);
    try {
      const next = await saveTeacherHrConfig(subTab, activeYear, { isOpen: linkCfg.isOpen, pinCode: pinDraft.trim() });
      setLinkCfgs((p) => ({ ...p, [subTab]: { isOpen: next.isOpen, pinCode: next.pinCode } }));
      showToast(next.pinCode ? `បានកំណត់កូដសម្ងាត់៖ ${next.pinCode}` : 'បានដកកូដសម្ងាត់ (បើកផ្ទាល់ដោយមិនបាច់កូដ)');
    } catch (err) {
      alert(err?.message || 'មិនអាចរក្សាទុកកូដសម្ងាត់បានទេ');
    } finally {
      setSavingLinkCfg(false);
    }
  };

  const handleCopyPublicLink = async () => {
    try {
      await navigator.clipboard.writeText(publicOnlineUrl);
      setCopiedLink(true);
      showToast('បានចម្លង Link Online រួចរាល់!');
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      window.prompt('សូមចម្លង Link ខាងក្រោម៖', publicOnlineUrl);
    }
  };

  const handleShareLinkTelegram = () => {
    const pinNote = linkCfg.pinCode ? `\nកូដសម្ងាត់៖ ${linkCfg.pinCode}` : '';
    const msg = `${activeLinkMeta.tgPrefix}${pinNote}`;
    const tgUrl = `https://t.me/share/url?url=${encodeURIComponent(publicOnlineUrl)}&text=${encodeURIComponent(msg)}`;
    window.open(tgUrl, '_blank', 'noopener,noreferrer');
  };

  const handleManualRefreshOnline = () => {
    setCheckingOnline(true);
    window.dispatchEvent(new Event('teacher-online-refresh-request'));
    setTimeout(() => {
      setCheckingOnline(false);
      showToast('បានផ្ទៀងផ្ទាត់ពាក្យ Online ថ្មីៗរួចរាល់');
    }, 850);
  };

  const storageKey = getTeacherHrStorageKey(activeYear);
  const defaults = useMemo(() => buildDefaultTeacherHrState(activeYear), [activeYear]);
  const rawSaved = adminReports?.[storageKey] || null;

  const state = useMemo(
    () => ({
      ...defaults,
      ...(rawSaved || {}),
      applications: Array.isArray(rawSaved?.applications) && rawSaved.applications.length > 0 ? rawSaved.applications : defaults.applications,
      certificates: Array.isArray(rawSaved?.certificates) && rawSaved.certificates.length > 0 ? rawSaved.certificates : defaults.certificates,
      teacherLeaves: Array.isArray(rawSaved?.teacherLeaves) && rawSaved.teacherLeaves.length > 0 ? rawSaved.teacherLeaves : defaults.teacherLeaves
    }),
    [defaults, rawSaved]
  );

  const handleEditorPhotoPick = async (file) => {
    if (!file) return;
    setEditorPhotoBusy(true);
    try {
      const oldUrl = editor?.form?.photoDataUrl || '';
      const savedOrigUrl =
        editor?.type === 'application' && !editor?.isNew
          ? (state.applications.find((x) => x.id === editor.form?.id)?.photoDataUrl || '')
          : '';
      const { publicUrl } = await uploadPortrait4x6ToStorage(file, {
        category: 'teachers',
        entityHint: editor?.form?.id || 'teacher'
      });
      setEditor((p) => (p ? { ...p, form: { ...p.form, photoDataUrl: publicUrl } } : p));
      // NEVER delete the saved original CV photo before Save — only clean up an unsaved temp upload!
      if (oldUrl && oldUrl !== publicUrl && oldUrl !== savedOrigUrl) {
        deletePhotoFromStorageByUrl(oldUrl).catch(() => {});
      }
      showToast('បានផ្ទុករូបថត ៤×៦ ទៅ Cloud និងដាក់លើ CV រួចរាល់');
    } catch (err) {
      alert(err?.message || '⚠️ មិនអាចផ្ទុករូបភាពទៅ Cloud បានទេ សូមពិនិត្យ Supabase Storage!');
    } finally {
      setEditorPhotoBusy(false);
    }
  };

  const activeApp = state.applications.find((x) => x.id === selectedIds.application) || state.applications[0];
  const activeCert = state.certificates.find((x) => x.id === selectedIds.certificate) || state.certificates[0];
  const activeLeave = state.teacherLeaves.find((x) => x.id === selectedIds.leave) || state.teacherLeaves[0];

  const commit = useCallback(
    (nextState, msg) => {
      if (typeof onUpdateAdminReport !== 'function') return;
      onUpdateAdminReport(storageKey, nextState);
      if (msg) showToast(msg);
    },
    [onUpdateAdminReport, storageKey, showToast]
  );

  const activeSections =
    subTab === 'application' ? APP_EDIT_SECTIONS : subTab === 'certificate' ? CERT_EDIT_SECTIONS : LEAVE_EDIT_SECTIONS;

  const liveApp = isEditing && editor?.type === 'application' ? editor.form : activeApp;
  const liveCert = isEditing && editor?.type === 'certificate' ? editor.form : activeCert;
  const liveLeave = isEditing && editor?.type === 'leave' ? editor.form : activeLeave;

  const hasUnsaved = useMemo(() => {
    if (!isEditing || !editor || !draftBaselineJson) return false;
    return JSON.stringify(editor.form) !== draftBaselineJson;
  }, [isEditing, editor, draftBaselineJson]);

  const openEditor = useCallback(
    (isNew = false, initialSection = null) => {
      if (subTab === 'application') {
        const base = isNew
          ? { ...defaults.applications[0], id: `app-${Date.now()}` }
          : sanitizeTeacherRecordForEdit('application', activeApp);
        setEditor({ type: 'application', isNew, form: base });
        setDraftBaselineJson(isNew ? '' : JSON.stringify(base));
        setIsEditing(true);
        setActiveEditSection(initialSection || (isNew ? 'personal' : null));
      } else if (subTab === 'certificate') {
        const base = isNew
          ? {
              ...defaults.certificates[0],
              id: `cert-${Date.now()}`,
              docNoLine: '',
              nameKh: '',
              nameLatin: '',
              gender: '',
              dob: '',
              birthPlace: '',
              currentAddress: '',
              position: '',
              confirmParagraph: '',
              usageParagraph: '',
              lunarDate: '',
              solarDate: ''
            }
          : sanitizeTeacherRecordForEdit('certificate', activeCert);
        setEditor({ type: 'certificate', isNew, form: base });
        setDraftBaselineJson(isNew ? '' : JSON.stringify(base));
        setIsEditing(true);
        setActiveEditSection(initialSection || (isNew ? 'teacher' : null));
      } else {
        const base = isNew
          ? { ...defaults.teacherLeaves[0], id: `tleave-${Date.now()}` }
          : sanitizeTeacherRecordForEdit('leave', activeLeave);
        setEditor({ type: 'leave', isNew, form: base });
        setDraftBaselineJson(isNew ? '' : JSON.stringify(base));
        setIsEditing(true);
        setActiveEditSection(initialSection || (isNew ? 'teacher' : null));
      }
    },
    [subTab, defaults, activeApp, activeCert, activeLeave]
  );

  const handleCreateNewSheetFromBookmark = useCallback(() => {
    if (subTab === 'application') {
      const fresh = { ...defaults.applications[0], id: `app-${Date.now()}` };
      const nextList = [fresh, ...state.applications];
      commit({ ...state, applications: nextList }, 'បានបង្កើតក្រដាសពាក្យសុំបម្រើការងារថ្មី');
      setSelectedIds((p) => ({ ...p, application: fresh.id }));
      setEditor({ type: 'application', isNew: false, form: fresh });
      setDraftBaselineJson(JSON.stringify(fresh));
      setIsEditing(true);
      setActiveEditSection(null);
    } else if (subTab === 'certificate') {
      const fresh = {
        ...defaults.certificates[0],
        id: `cert-${Date.now()}`,
        docNoLine: '',
        nameKh: '',
        nameLatin: '',
        gender: '',
        dob: '',
        birthPlace: '',
        currentAddress: '',
        position: '',
        confirmParagraph: '',
        usageParagraph: '',
        lunarDate: '',
        solarDate: ''
      };
      const nextList = [fresh, ...state.certificates];
      commit({ ...state, certificates: nextList }, 'បានបង្កើតក្រដាសលិខិតបញ្ជាក់ថ្មី');
      setSelectedIds((p) => ({ ...p, certificate: fresh.id }));
      setEditor({ type: 'certificate', isNew: false, form: fresh });
      setDraftBaselineJson(JSON.stringify(fresh));
      setIsEditing(true);
      setActiveEditSection(null);
    } else {
      const fresh = { ...defaults.teacherLeaves[0], id: `tleave-${Date.now()}` };
      const nextList = [fresh, ...state.teacherLeaves];
      commit({ ...state, teacherLeaves: nextList }, 'បានបង្កើតក្រដាសពាក្យសុំច្បាប់ថ្មី');
      setSelectedIds((p) => ({ ...p, leave: fresh.id }));
      setEditor({ type: 'leave', isNew: false, form: fresh });
      setDraftBaselineJson(JSON.stringify(fresh));
      setIsEditing(true);
      setActiveEditSection(null);
    }
  }, [subTab, defaults, state, commit]);

  const selectEditSection = useCallback(
    (sectionId) => {
      if (!editor || editor.type !== subTab) {
        openEditor(false, sectionId);
        return;
      }
      setIsEditing(true);
      setActiveEditSection(sectionId);
    },
    [editor, subTab, openEditor]
  );

  const closeEditMode = useCallback(
    (silent = false) => {
      if (!silent && hasUnsaved) {
        if (!window.confirm('បងមានការកែប្រែដែលមិនទាន់រក្សាទុក។ តើបងពិតជាចង់បិទ និងបោះបង់ការកែប្រែនេះមែនទេ?')) {
          return;
        }
      }
      setIsEditing(false);
      setActiveEditSection(null);
      setEditor(null);
      setDraftBaselineJson('');
    },
    [hasUnsaved]
  );

  const handleSaveEditor = () => {
    if (!editor) return;
    if (editor.type === 'application') {
      const prevSavedPhoto = !editor.isNew
        ? (state.applications.find((x) => x.id === editor.form.id)?.photoDataUrl || '')
        : '';
      const next = editor.isNew
        ? [editor.form, ...state.applications]
        : state.applications.map((x) => (x.id === editor.form.id ? editor.form : x));
      commit({ ...state, applications: next }, 'បានរក្សាទុកសំណុំឯកសារសុំបម្រើការងារ');
      if (prevSavedPhoto && prevSavedPhoto !== (editor.form.photoDataUrl || '')) {
        deletePhotoFromStorageByUrl(prevSavedPhoto).catch(() => {});
      }
      setSelectedIds((p) => ({ ...p, application: editor.form.id }));
    } else if (editor.type === 'certificate') {
      const next = editor.isNew
        ? [editor.form, ...state.certificates]
        : state.certificates.map((x) => (x.id === editor.form.id ? editor.form : x));
      commit({ ...state, certificates: next }, 'បានរក្សាទុកវិញ្ញាបនបត្ររដ្ឋបាល');
      setSelectedIds((p) => ({ ...p, certificate: editor.form.id }));
    } else {
      const next = editor.isNew
        ? [editor.form, ...state.teacherLeaves]
        : state.teacherLeaves.map((x) => (x.id === editor.form.id ? editor.form : x));
      commit({ ...state, teacherLeaves: next }, 'បានរក្សាទុកពាក្យសុំច្បាប់គ្រូ');
      setSelectedIds((p) => ({ ...p, leave: editor.form.id }));
    }
    setEditor((prev) => (prev ? { ...prev, isNew: false } : null));
    setDraftBaselineJson(JSON.stringify(editor.form));
    setActiveEditSection(null);
  };

  const handleSelectBookmark = useCallback(
    (id) => {
      if (isEditing) closeEditMode(true);
      setSelectedIds((p) => (p[subTab] === id ? p : { ...p, [subTab]: id }));
    },
    [isEditing, closeEditMode, subTab]
  );

  const isDrawerOpen = Boolean(canEdit && isEditing && activeEditSection && editor && !isExportingPdf);
  const pcDockedLayout = useMemo(
    () =>
      computePcDockedLayout({
        isMobile,
        enabled: isDrawerOpen,
        isWide: false,
        viewportWidth
      }),
    [isMobile, isDrawerOpen, viewportWidth]
  );

  const handleDeleteArchiveItem = (targetItem = null) => {
    const mapKey = subTab === 'application' ? 'applications' : subTab === 'certificate' ? 'certificates' : 'teacherLeaves';
    const curItem = targetItem || (subTab === 'application' ? activeApp : subTab === 'certificate' ? activeCert : activeLeave);
    if (state[mapKey].length <= 1) {
      alert('ត្រូវរក្សាទុកយ៉ាងហោចណាស់ ១ ឯកសារ!');
      return;
    }
    if (!window.confirm('តើបងពិតជាចង់លុបឯកសារនេះមែនទេ?')) return;
    const nextList = state[mapKey].filter((x) => x.id !== curItem.id);
    const dismissedKey =
      subTab === 'certificate'
        ? 'dismissedCertOnlineIds'
        : subTab === 'leave'
          ? 'dismissedLeaveOnlineIds'
          : 'dismissedOnlineIds';
    const subIdsToRemove = Array.from(
      new Set(
        [
          curItem?.onlineSubmissionId,
          ...(Array.isArray(curItem?.mergedOnlineSubIds) ? curItem.mergedOnlineSubIds : [])
        ].filter(Boolean)
      )
    );
    const nextDismissedPatch =
      subIdsToRemove.length > 0
        ? { [dismissedKey]: Array.from(new Set([...(state[dismissedKey] || []), ...subIdsToRemove])) }
        : {};
    subIdsToRemove.forEach((sid) => {
      deleteOnlineTeacherSubmission(sid).catch(() => {});
    });
    commit({ ...state, [mapKey]: nextList, ...nextDismissedPatch }, 'បានលុបឯកសាររួចរាល់');
    if (selectedIds[subTab] === curItem.id || !nextList.some((x) => x.id === selectedIds[subTab])) {
      setSelectedIds((p) => ({ ...p, [subTab]: nextList[0].id }));
    }
    if (editor?.form?.id === curItem.id) {
      closeEditMode(true);
    }
  };

  const docId = `printable-teacher-hr-${subTab}`;
  const offId = `offscreen-teacher-hr-${subTab}`;
  const fileBase =
    subTab === 'application'
      ? `ពាក្យសុំបម្រើការងារ_${appPart}_${activeYear}`
      : subTab === 'certificate'
        ? `វិញ្ញាបនបត្ររដ្ឋបាល_${activeCert.nameKh || activeYear}`
        : `ពាក្យសុំច្បាប់គ្រូ_${activeYear}`;

  const handleDownloadPdf = async () => {
    const el = document.getElementById(docId) || document.getElementById(offId);
    if (!el) return;
    setIsExportingPdf(true);
    try {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      await exportElementToPdf(el, `${fileBase}.pdf`, { isMobile });
    } catch (err) {
      alert(err?.message || 'មិនអាចបង្កើតឯកសារ PDF បានទេ!');
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Single Source of Truth Blueprint (PC Screen === Mobile A4 === Print === PDF === Word .docx)
  const activeBlueprint = useMemo(() => {
    const opts = { activeYear, useKhmerNumerals };
    if (subTab === 'certificate') return buildTeacherCertificateBlueprint(liveCert, opts);
    if (subTab === 'leave') return buildTeacherLeaveBlueprint(liveLeave, opts);
    if (appPart === 'cv') return buildTeacherCvBlueprint(liveApp, opts);
    if (appPart === 'contract') return buildTeacherContractBlueprint(liveApp, opts);
    return buildTeacherApplicationBlueprint(liveApp, opts);
  }, [subTab, appPart, liveApp, liveCert, liveLeave, activeYear, useKhmerNumerals]);

  const handleDownloadWord = async () => {
    await exportAdminBlueprintToWord(activeBlueprint, {
      fileName: `${fileBase}.docx`,
      mobileWysiwyg: isMobile
    });
  };

  const showMobileCards = isMobile && !mobilePreviewA4;
  const fmtNum = (n) => (useKhmerNumerals ? toKhmerDigits(n) : String(n));
  const currentArchiveList =
    subTab === 'application' ? state.applications : subTab === 'certificate' ? state.certificates : state.teacherLeaves;
  const onlineSubCount = currentArchiveList.filter((a) => a?.submittedVia === 'online').length;
  const hasExportBar = Boolean(canDownloadPdf || canExportOffice);

  useRegisterMobileSubTabs('teacher_hr_leave', isMobile, {
    activeId: subTab,
    tabs: [
      {
        id: 'application',
        label: 'សុំបម្រើការងារ',
        icon: Briefcase,
        iconColor: '#e11d48',
        iconBg: '#ffe4e6',
        activeGrad: 'linear-gradient(135deg, #f43f5e 0%, #be123c 100%)',
        activeBg: '#fff1f2',
        activeBorder: '#fda4af',
        glow: 'rgba(225, 29, 72, 0.3)',
        badge: null
      },
      {
        id: 'certificate',
        label: 'លិខិតបញ្ជាក់គ្រូ',
        icon: Award,
        iconColor: '#d97706',
        iconBg: '#fef3c7',
        activeGrad: 'linear-gradient(135deg, #f59e0b 0%, #b45309 100%)',
        activeBg: '#fffbeb',
        activeBorder: '#fcd34d',
        glow: 'rgba(217, 119, 6, 0.3)',
        badge: null
      },
      {
        id: 'leave',
        label: 'សុំច្បាប់គ្រូ',
        icon: CalendarOff,
        iconColor: '#0284c7',
        iconBg: '#e0f2fe',
        activeGrad: 'linear-gradient(135deg, #0ea5e9 0%, #0369a1 100%)',
        activeBg: '#f0f9ff',
        activeBorder: '#7dd3fc',
        glow: 'rgba(2, 132, 199, 0.3)',
        badge: null
      }
    ],
    onSelect: (tabId) => {
      setSubTab(tabId);
      closeEditMode(true);
    }
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 10 : 14 }}>
      <PhotoStorageAlertBanner canEdit={canEdit} isMobile={isMobile} />
      {/* Top Toolbar (Unified ExamApplicationView Gold-Standard Layout) */}
      <div
        className="no-print admin-report-paper-shift"
        style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: 16,
          padding: isMobile ? '12px' : '16px 20px',
          boxShadow: '0 2px 10px rgba(15, 23, 42, 0.05)',
          ...(pcDockedLayout.isDocked ? pcDockedLayout.boxStyle : {})
        }}
      >
        {isMobile && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'nowrap',
              gap: 8,
              paddingBottom: hasExportBar ? 10 : 0,
              marginBottom: hasExportBar ? 10 : 0,
              borderBottom: hasExportBar ? '1px solid #e2e8f0' : 'none'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0, flex: 1 }}>
              <div style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)', color: '#ffffff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Briefcase size={18} />
              </div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <h2 style={{ margin: 0, fontSize: 14.5, fontWeight: 800, color: '#0f172a', lineHeight: 1.3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  សុំបម្រើការងារ/ច្បាប់គ្រូ
                </h2>
                <div style={{ fontSize: 10.8, color: '#64748b', marginTop: 1.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  បម្រើការ ({fmtNum(state.applications.length)}) • បញ្ជាក់ ({fmtNum(state.certificates.length)}) • ច្បាប់ ({fmtNum(state.teacherLeaves.length)})
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => (isEditing ? closeEditMode(false) : openEditor(false))}
                  title={isEditing ? 'បិទ Edit Mode' : 'បំពេញ/កែព័ត៌មាន'}
                  aria-label={isEditing ? 'បិទ Edit Mode' : 'បំពេញ/កែព័ត៌មាន'}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: isEditing ? '#0f172a' : '#e11d48',
                    border: 'none',
                    color: '#ffffff',
                    width: 34,
                    height: 34,
                    padding: 0,
                    borderRadius: 9,
                    cursor: 'pointer',
                    boxShadow: isEditing ? '0 2px 6px rgba(15, 23, 42, 0.22)' : '0 2px 6px rgba(225, 29, 72, 0.25)',
                    flexShrink: 0
                  }}
                >
                  <Edit3 size={15} />
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setLinkModalOpen(true);
                  window.dispatchEvent(new Event('teacher-online-refresh-request'));
                }}
                title={activeLinkMeta.btnPc}
                aria-label={activeLinkMeta.btnPc}
                style={{
                  position: 'relative',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: linkCfg.isOpen ? 'linear-gradient(135deg, #059669 0%, #047857 100%)' : '#64748b',
                  border: 'none',
                  color: '#ffffff',
                  width: 34,
                  height: 34,
                  padding: 0,
                  borderRadius: 9,
                  cursor: 'pointer',
                  boxShadow: linkCfg.isOpen ? '0 2px 8px rgba(5, 150, 105, 0.25)' : 'none',
                  flexShrink: 0
                }}
              >
                <Link2 size={15} />
                {onlineSubCount > 0 && (
                  <span
                    style={{
                      position: 'absolute',
                      top: -4,
                      right: -4,
                      background: '#dc2626',
                      color: '#ffffff',
                      padding: '0 4px',
                      minWidth: 15,
                      height: 15,
                      lineHeight: '15px',
                      textAlign: 'center',
                      borderRadius: 999,
                      fontSize: 9.5,
                      fontWeight: 800,
                      border: '1.5px solid #ffffff'
                    }}
                  >
                    {fmtNum(onlineSubCount)}
                  </span>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Row 1: 3 Full-Width Segmented Mode Tabs (PC only; Mobile uses fixed Bottom Navigation Bar) */}
        {!isMobile && (
        <div
          role="tablist"
          aria-label="ផ្នែកឯកសារគ្រូ"
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr 1fr',
            gap: isMobile ? 6 : 10,
            paddingBottom: 12,
            borderBottom: '1px solid #e2e8f0'
          }}
        >
          {[
            { id: 'application', label: isMobile ? 'សុំបម្រើការងារ' : 'ពាក្យសុំបម្រើការងារ (៣ ទម្រង់)', icon: Briefcase },
            { id: 'certificate', label: isMobile ? 'លិខិតបញ្ជាក់គ្រូ' : 'លិខិតបញ្ជាក់រដ្ឋបាលគ្រូ', icon: Award },
            { id: 'leave', label: isMobile ? 'សុំច្បាប់គ្រូ' : 'ពាក្យសុំច្បាប់គ្រូ', icon: CalendarOff }
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setSubTab(tab.id);
                  closeEditMode(true);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: isMobile ? 4 : 7,
                  height: isMobile ? 36 : 40,
                  padding: isMobile ? '0 5px' : '0 14px',
                  borderRadius: 11,
                  border: `1.5px solid ${active ? '#be123c' : '#cbd5e1'}`,
                  background: active ? 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)' : '#f8fafc',
                  color: active ? '#ffffff' : '#1e293b',
                  fontSize: isMobile ? 11.4 : 13.5,
                  fontWeight: 800,
                  fontFamily: 'inherit',
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                  boxShadow: active ? '0 3px 9px rgba(225, 29, 72, 0.25)' : 'none'
                }}
              >
                <Icon size={isMobile ? 13.5 : 15} style={{ flexShrink: 0 }} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
        )}

        {/* Row 2 (Centered): Clean Actions + Online Apply Link (PC) + Joined Export Pill Strip */}
        {(!isMobile || hasExportBar) && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexWrap: isMobile ? 'nowrap' : 'wrap',
              gap: isMobile ? 5 : 10,
              marginTop: isMobile ? 0 : 11,
              width: isMobile ? '100%' : undefined
            }}
          >
            {!isMobile && canEdit && (
              <button
                type="button"
                onClick={() => (isEditing ? closeEditMode(false) : openEditor(false))}
                title={isEditing ? 'បិទ Edit Mode' : 'បំពេញ/កែព័ត៌មាន'}
                aria-label={isEditing ? 'បិទ Edit Mode' : 'បំពេញ/កែព័ត៌មាន'}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  background: isEditing ? '#0f172a' : '#e11d48',
                  border: 'none',
                  color: '#ffffff',
                  padding: '8px 14px',
                  borderRadius: 8,
                  fontSize: 12.5,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                  flexShrink: 0
                }}
              >
                <Edit3 size={14} />
                <span>{isEditing ? 'បិទ Edit Mode' : 'បំពេញ/កែព័ត៌មាន'}</span>
              </button>
            )}

            {!isMobile && (
              <button
                type="button"
                onClick={() => {
                  setLinkModalOpen(true);
                  window.dispatchEvent(new Event('teacher-online-refresh-request'));
                }}
                title={activeLinkMeta.btnPc}
                aria-label={activeLinkMeta.btnPc}
                style={{
                  position: 'relative',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  background: linkCfg.isOpen ? 'linear-gradient(135deg, #059669 0%, #047857 100%)' : '#64748b',
                  border: 'none',
                  color: '#ffffff',
                  padding: '8px 14px',
                  borderRadius: 8,
                  fontSize: 12.5,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                  boxShadow: linkCfg.isOpen ? '0 2px 8px rgba(5, 150, 105, 0.25)' : 'none',
                  flexShrink: 0
                }}
              >
                <span
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: '50%',
                    background: linkCfg.isOpen ? '#86efac' : '#cbd5e1',
                    flexShrink: 0
                  }}
                />
                <Link2 size={14} />
                <span>{activeLinkMeta.btnPc}</span>
                {onlineSubCount > 0 && (
                  <span
                    style={{
                      background: 'rgba(255,255,255,0.24)',
                      padding: '1px 6px',
                      borderRadius: 999,
                      fontSize: 11,
                      fontWeight: 800
                    }}
                  >
                    {fmtNum(onlineSubCount)}
                  </span>
                )}
              </button>
            )}

            <JoinedExportBar
              isMobile={isMobile}
              compactMobileRow={isMobile}
              canExportOffice={canExportOffice}
              canDownloadPdf={canDownloadPdf}
              onDownloadWord={handleDownloadWord}
              onDownloadPdf={handleDownloadPdf}
              onPrint={onPrint}
              isExportingPdf={isExportingPdf}
              reportTitle={fileBase}
            />
          </div>
        )}

        {/* Row 3 (Centered): Sub-Form Pills for the 3 forms inside Application */}
        {subTab === 'application' && (
          <div
            style={
              isMobile
                ? {
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gap: 5,
                    marginTop: 9,
                    paddingTop: 9,
                    borderTop: '1px dashed #e2e8f0'
                  }
                : {
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 7,
                    flexWrap: 'wrap',
                    marginTop: 11,
                    paddingTop: 11,
                    borderTop: '1px dashed #e2e8f0'
                  }
            }
          >
            {[
              { id: 'request', label: '១. ពាក្យសុំបម្រើការងារ', mobileLabel: '១. ពាក្យសុំ' },
              { id: 'cv', label: '២. ប្រវត្តិរូបសង្ខេប (CV)', mobileLabel: '២. ប្រវត្តិរូប (CV)' },
              { id: 'contract', label: '៣. កិច្ចសន្យាបម្រើការងារ', mobileLabel: '៣. កិច្ចសន្យា' }
            ].map((p) => {
              const active = appPart === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setAppPart(p.id)}
                  style={{
                    padding: isMobile ? '6px 3px' : '7px 14px',
                    borderRadius: isMobile ? 9 : 10,
                    border: `1.5px solid ${active ? '#be123c' : '#cbd5e1'}`,
                    background: active ? 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)' : '#f8fafc',
                    color: active ? '#ffffff' : '#1e293b',
                    fontSize: isMobile ? 11.2 : 12.4,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    cursor: 'pointer'
                  }}
                >
                  {isMobile ? p.mobileLabel : p.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Image-2 Gold-Standard Edit Mode Bar + Docked Section Drawer */}
      {canEdit && isEditing && !isExportingPdf && (
        <>
          <ReportEditModeBar
            sections={activeSections}
            activeSectionId={activeEditSection}
            onSelectSection={selectEditSection}
            onCloseEditMode={(silent = false) => closeEditMode(silent)}
            isMobile={isMobile}
            savedToastText={toastMsg}
            theme="amber"
            supportsReorder={false}
            headerHeight={headerHeight}
            pcLayoutStyle={pcDockedLayout.isDocked ? pcDockedLayout.boxStyle : null}
            compact={pcDockedLayout.isDocked}
          />
          <ReportSectionDrawer
            isOpen={isDrawerOpen}
            isMobile={isMobile}
            sections={activeSections}
            activeSectionId={activeEditSection}
            onSelectSection={selectEditSection}
            onSave={handleSaveEditor}
            onCancel={() => {
              if (hasUnsaved && !window.confirm('បោះបង់ការកែប្រែដែលមិនទាន់រក្សាទុក?')) return;
              if (editor?.isNew) {
                closeEditMode(true);
              } else {
                const base =
                  subTab === 'application' ? { ...activeApp } : subTab === 'certificate' ? { ...activeCert } : { ...activeLeave };
                setEditor({ type: subTab, isNew: false, form: base });
                setDraftBaselineJson(JSON.stringify(base));
                setActiveEditSection(null);
              }
            }}
            theme="amber"
            headerHeight={headerHeight}
            drawerWidthPx={pcDockedLayout.isDocked ? pcDockedLayout.drawerWidth : null}
            hasUnsavedChanges={hasUnsaved}
          >
            {/* Application (3-in-1) Sections */}
            {editor?.type === 'application' && activeEditSection === 'personal' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {/* 4x6 Portrait Photo Control inside Editor */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 10, borderRadius: 10, border: '1px solid #e2e8f0', background: '#f8fafc' }}>
                  <div style={{ width: 52, height: 64, borderRadius: 6, border: '1px solid #94a3b8', background: '#ffffff', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, color: '#64748b', flexShrink: 0 }}>
                    {editor.form.photoDataUrl ? (
                      <img src={editor.form.photoDataUrl} alt="៤×៦" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      'រូប ៤×៦'
                    )}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 5 }}>រូបថត ៤×៦ (ដាក់លើ CV)</div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        disabled={editorPhotoBusy}
                        onClick={() => editorPhotoCameraRef.current?.click()}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 4, height: 30, padding: '0 9px', borderRadius: 7, border: 'none', background: '#e11d48', color: '#ffffff', fontSize: 11.8, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
                      >
                        <Camera size={13} /> ថតភ្លាម
                      </button>
                      <button
                        type="button"
                        disabled={editorPhotoBusy}
                        onClick={() => editorPhotoUploadRef.current?.click()}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 4, height: 30, padding: '0 9px', borderRadius: 7, border: '1px solid #cbd5e1', background: '#ffffff', color: '#0f172a', fontSize: 11.8, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
                      >
                        <Upload size={13} /> Upload
                      </button>
                      {editor.form.photoDataUrl && (
                        <button
                          type="button"
                          onClick={() => setEditor((p) => ({ ...p, form: { ...p.form, photoDataUrl: '' } }))}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 3, height: 30, padding: '0 8px', borderRadius: 7, border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', fontSize: 11.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
                        >
                          <Trash2 size={12} /> លុប
                        </button>
                      )}
                    </div>
                    <input
                      ref={editorPhotoCameraRef}
                      type="file"
                      accept="image/*"
                      capture="user"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) handleEditorPhotoPick(f);
                      }}
                    />
                    <input
                      ref={editorPhotoUploadRef}
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) handleEditorPhotoPick(f);
                      }}
                    />
                  </div>
                </div>
                <div>
                  <label style={labelStyle}>មុខតំណែងស្នើបម្រើការងារ (ទុកទទេ = ចេញចំណុច....)</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 6 }}>
                    {TEACHER_ROLE_OPTIONS.map((opt) => {
                      const active = (editor.form.roleType || '') === opt.fullLabel;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setEditor((p) => ({
                              ...p,
                              form: { ...p.form, roleType: active ? '' : opt.fullLabel }
                            }))
                          }
                          style={{
                            padding: '4px 9px',
                            borderRadius: 999,
                            border: `1.5px solid ${active ? '#be123c' : '#cbd5e1'}`,
                            background: active ? '#fff1f2' : '#f8fafc',
                            color: active ? '#be123c' : '#334155',
                            fontSize: 11.6,
                            fontWeight: 700,
                            fontFamily: 'inherit',
                            cursor: 'pointer'
                          }}
                        >
                          {opt.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    placeholder="ជ្រើសខាងលើ ឬវាយផ្ទាល់ (ទុកទទេ = ចេញចំណុច....)"
                    value={editor.form.roleType || ''}
                    onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, roleType: e.target.value } }))}
                    style={inputStyle}
                  />
                </div>
                <div><label style={labelStyle}>គោត្តនាម-នាម (ខ្មែរ)</label><input type="text" placeholder="វាយឈ្មោះគ្រូ (ទុកទទេ = ចេញចំណុច....)" value={editor.form.nameKh || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, nameKh: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>អក្សរពុម្ពឡាតាំង</label><input type="text" placeholder="ឧ. SOK DARA" value={editor.form.nameLatin || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, nameLatin: e.target.value } }))} style={inputStyle} /></div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  <div><label style={labelStyle}>ភេទ</label><input type="text" placeholder="បព្វជិត / ប្រុស / ស្រី" value={editor.form.gender || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, gender: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>អាយុ</label><input type="text" placeholder="ឧ. ២៥" value={editor.form.age || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, age: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>សញ្ជាតិ</label><input type="text" placeholder="ខ្មែរ" value={editor.form.nationality || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, nationality: e.target.value } }))} style={inputStyle} /></div>
                </div>
                <div><label style={labelStyle}>ថ្ងៃខែឆ្នាំកំណើត</label><input type="text" placeholder="ឧ. ០១ / កុម្ភៈ / ២០០០" value={editor.form.dob || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, dob: e.target.value } }))} style={inputStyle} /></div>
              </div>
            )}
            {editor?.type === 'application' && activeEditSection === 'birth_edu' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div><label style={labelStyle}>ភូមិកំណើត</label><input type="text" placeholder="ឈ្មោះភូមិ" value={editor.form.birthVillage || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, birthVillage: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>ឃុំ/សង្កាត់កំណើត</label><input type="text" placeholder="ឈ្មោះឃុំ/សង្កាត់" value={editor.form.birthCommune || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, birthCommune: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>ស្រុក/ក្រុងកំណើត</label><input type="text" placeholder="ឈ្មោះស្រុក/ក្រុង" value={editor.form.birthDistrict || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, birthDistrict: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>ខេត្តកំណើត</label><input type="text" placeholder="ឧ. កំពង់ចាម" value={editor.form.birthProvince || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, birthProvince: e.target.value } }))} style={inputStyle} /></div>
                </div>
                <div><label style={labelStyle}>កម្រិតវប្បធម៌</label><input type="text" placeholder="ឧ. បរិញ្ញាបត្រ / ពុទ្ធិកមធ្យមសិក្សា" value={editor.form.education || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, education: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>លេខអត្តសញ្ញាណប័ណ្ណ/ឆាយា</label><input type="text" placeholder="វាយលេខអត្តសញ្ញាណប័ណ្ណ ឬឆាយា" value={editor.form.idCardNo || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, idCardNo: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ស្ថានភាពគ្រូ</label><input type="text" placeholder="ថ្មី / ចាស់" value={editor.form.staffStatus || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, staffStatus: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>អង្គភាពបំពេញការងារ</label><input type="text" placeholder="អង្គភាពបំពេញការងារ" value={editor.form.workUnit || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, workUnit: e.target.value } }))} style={inputStyle} /></div>
              </div>
            )}
            {editor?.type === 'application' && activeEditSection === 'contact' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div><label style={labelStyle}>អាសយដ្ឋានបច្ចុប្បន្ន</label><input type="text" placeholder="ឧ. ភូមិបឹងបាសាក់ សង្កាត់សំបួរមាស ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម" value={editor.form.currentAddress || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, currentAddress: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>លេខទូរស័ព្ទ</label><input type="text" placeholder="ឧ. 012 345 678" value={editor.form.phone || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, phone: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>អ៊ីម៉ែល</label><input type="text" placeholder="ឧ. teacher@gmail.com" value={editor.form.email || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, email: e.target.value } }))} style={inputStyle} /></div>
              </div>
            )}
            {editor?.type === 'application' && activeEditSection === 'signatures' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div><label style={labelStyle}>ថ្ងៃចន្ទគតិ (សាមីខ្លួន)</label><input type="text" placeholder="ទុកទទេ = ចេញបន្ទាត់ចំណុចស្វ័យប្រវត្តិ" value={editor.form.lunarDate || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, lunarDate: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ថ្ងៃសុរិយគតិ (សាមីខ្លួន)</label><input type="text" placeholder="ឧ. ធ្វើនៅថ្ងៃទី១៥ ខែមេសា ឆ្នាំ២០២៦" value={editor.form.solarDate || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, solarDate: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ថ្ងៃចន្ទគតិ (នាយកសាលា)</label><input type="text" placeholder="ទុកទទេ = ចេញបន្ទាត់ចំណុចស្វ័យប្រវត្តិ" value={editor.form.directorLunarDate || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, directorLunarDate: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ថ្ងៃសុរិយគតិ (នាយកសាលា)</label><input type="text" placeholder="ឧ. កំពង់ចាម ថ្ងៃទី១៦ ខែមេសា ឆ្នាំ២០២៦" value={editor.form.directorSolarDate || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, directorSolarDate: e.target.value } }))} style={inputStyle} /></div>
              </div>
            )}

            {/* Certificate Sections */}
            {editor?.type === 'certificate' && activeEditSection === 'header' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div><label style={labelStyle}>មន្ទីរ / ស្ថាប័ន</label><input type="text" value={editor.form.ministryLine || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, ministryLine: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ឈ្មោះសាលា</label><input type="text" value={editor.form.schoolLine || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, schoolLine: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ក្រុង / ខេត្ត</label><input type="text" value={editor.form.districtLine || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, districtLine: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>លេខលិខិត (វាយតែលេខ ឧ. ០១២/២៦)</label><input type="text" placeholder="ទុកទទេ = លេខ៖ .....................ព.ប.ហ.ណ" value={editor.form.docNoLine || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, docNoLine: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>អ្នកបញ្ជាក់ (ខាងក្រោមចំណងជើង)</label><input type="text" value={editor.form.certifierLine || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, certifierLine: e.target.value } }))} style={inputStyle} /></div>
              </div>
            )}
            {editor?.type === 'certificate' && activeEditSection === 'teacher' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div><label style={labelStyle}>គោត្តនាម-នាម (ខ្មែរ)</label><input type="text" placeholder="វាយឈ្មោះគ្រូ" value={editor.form.nameKh || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, nameKh: e.target.value } }))} style={inputStyle} /></div>
                <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 0.8fr', gap: 8 }}>
                  <div><label style={labelStyle}>អក្សរឡាតាំង</label><input type="text" placeholder="ឧ. YOU PHANIT" value={editor.form.nameLatin || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, nameLatin: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>ភេទ</label><input type="text" placeholder="ប្រុស / ស្រី / បព្វជិត" value={editor.form.gender || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, gender: e.target.value } }))} style={inputStyle} /></div>
                </div>
                <div><label style={labelStyle}>ថ្ងៃខែឆ្នាំកំណើត</label><input type="text" placeholder="ឧ. ០១-កុម្ភៈ-២០០០" value={editor.form.dob || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, dob: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ទីកន្លែងកំណើត</label><input type="text" placeholder="ភូមិ ឃុំ ស្រុក ខេត្ត" value={editor.form.birthPlace || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, birthPlace: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>អាសយដ្ឋានបច្ចុប្បន្ន</label><input type="text" placeholder="ភូមិ ឃុំ/សង្កាត់ ក្រុង ខេត្ត" value={editor.form.currentAddress || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, currentAddress: e.target.value } }))} style={inputStyle} /></div>
              </div>
            )}
            {editor?.type === 'certificate' && activeEditSection === 'work' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  <label style={labelStyle}>មុខតំណែង</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 6 }}>
                    {TEACHER_ROLE_OPTIONS.map((opt) => {
                      const active = (editor.form.position || '') === opt.fullLabel;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setEditor((p) => ({
                              ...p,
                              form: {
                                ...p.form,
                                position: opt.fullLabel,
                                confirmParagraph: `ពិតជា${opt.fullLabel}របស់មន្ទីរធម្មការនិងសាសនា ខេត្តកំពង់ចាម ពិតប្រាកដមែន។`
                              }
                            }))
                          }
                          style={{
                            padding: '4px 9px',
                            borderRadius: 999,
                            border: `1.5px solid ${active ? '#be123c' : '#cbd5e1'}`,
                            background: active ? '#fff1f2' : '#f8fafc',
                            color: active ? '#be123c' : '#334155',
                            fontSize: 11.6,
                            fontWeight: 700,
                            fontFamily: 'inherit',
                            cursor: 'pointer'
                          }}
                        >
                          {opt.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                  <input type="text" placeholder="ឧ. គ្រូបង្រៀនកិច្ចសន្យា (ទុកទទេ = ចេញចំណុច....)" value={editor.form.position || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, position: e.target.value } }))} style={inputStyle} />
                </div>
                <div><label style={labelStyle}>អង្គភាព (បន្ទាត់ទី ១)</label><input type="text" value={editor.form.workUnitLine1 || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, workUnitLine1: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>អង្គភាព (បន្ទាត់ទី ២)</label><input type="text" value={editor.form.workUnitLine2 || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, workUnitLine2: e.target.value } }))} style={inputStyle} /></div>
              </div>
            )}
            {editor?.type === 'certificate' && activeEditSection === 'confirm' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <label style={labelStyle}>ឃ្លាបញ្ជាក់</label>
                  <KhmerRichTextarea rows={3} placeholder="ឧ. ពិតជាគ្រូជាប់កិច្ចសន្យារបស់មន្ទីរធម្មការ... (ទុកទទេ = ចេញចំណុច....)" value={editor.form.confirmParagraph || ''} onChange={(val) => setEditor((p) => ({ ...p, form: { ...p.form, confirmParagraph: val } }))} />
                </div>
                <div>
                  <label style={labelStyle}>គោលបំណងប្រើប្រាស់</label>
                  <KhmerRichTextarea rows={3} placeholder="ឧ. វិញ្ញាបនបត្ររដ្ឋបាលនេះត្រូវបានចេញជូនសាមីខ្លួន... (ទុកទទេ = ចេញចំណុច....)" value={editor.form.usageParagraph || ''} onChange={(val) => setEditor((p) => ({ ...p, form: { ...p.form, usageParagraph: val } }))} />
                </div>
                <div>
                  <label style={labelStyle}>សុពលភាពលិខិត</label>
                  <KhmerRichTextarea rows={2} value={editor.form.validityParagraph || ''} onChange={(val) => setEditor((p) => ({ ...p, form: { ...p.form, validityParagraph: val } }))} />
                </div>
              </div>
            )}
            {editor?.type === 'certificate' && activeEditSection === 'signatures' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div><label style={labelStyle}>ថ្ងៃចន្ទគតិ</label><input type="text" placeholder="ឧ. ថ្ងៃពុធ ៩កើត ខែកត្តិក..." value={editor.form.lunarDate || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, lunarDate: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ថ្ងៃសុរិយគតិ</label><input type="text" placeholder="ឧ. កំពង់ចាម ថ្ងៃទី១៨ ខែវិច្ឆិកា ឆ្នាំ២០២៦" value={editor.form.solarDate || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, solarDate: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>តួនាទីអ្នកចុះហត្ថលេខា</label><input type="text" value={editor.form.signerTitle || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, signerTitle: e.target.value } }))} style={inputStyle} /></div>
              </div>
            )}

            {/* Leave Sections */}
            {editor?.type === 'leave' && activeEditSection === 'teacher' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 8 }}>
                  <div><label style={labelStyle}>ឈ្មោះគ្រូសុំច្បាប់</label><input type="text" placeholder="វាយឈ្មោះគ្រូ" value={editor.form.teacherName || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, teacherName: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>ភេទ</label><input type="text" placeholder="បព្វជិត / ប្រុស / ស្រី" value={editor.form.gender || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, gender: e.target.value } }))} style={inputStyle} /></div>
                </div>
                <div>
                  <label style={labelStyle}>មុខតំណែង</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 6 }}>
                    {TEACHER_ROLE_OPTIONS.map((opt) => {
                      const active = (editor.form.position || '') === opt.fullLabel;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setEditor((p) => ({ ...p, form: { ...p.form, position: opt.fullLabel } }))}
                          style={{
                            padding: '4px 9px',
                            borderRadius: 999,
                            border: `1.5px solid ${active ? '#be123c' : '#cbd5e1'}`,
                            background: active ? '#fff1f2' : '#f8fafc',
                            color: active ? '#be123c' : '#334155',
                            fontSize: 11.6,
                            fontWeight: 700,
                            fontFamily: 'inherit',
                            cursor: 'pointer'
                          }}
                        >
                          {opt.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                  <input type="text" placeholder="ឧ. គ្រូបង្រៀនក្របខណ្ឌ" value={editor.form.position || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, position: e.target.value } }))} style={inputStyle} />
                </div>
                <div><label style={labelStyle}>មុខវិជ្ជា / ថ្នាក់បង្រៀន</label><input type="text" placeholder="ឧ. បង្រៀនថ្នាក់ទី១" value={editor.form.subjectOrClass || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, subjectOrClass: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>លេខទូរស័ព្ទ</label><input type="text" placeholder="ឧ. 012 345 678" value={editor.form.phone || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, phone: e.target.value } }))} style={inputStyle} /></div>
              </div>
            )}
            {editor?.type === 'leave' && activeEditSection === 'leave_detail' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div><label style={labelStyle}>ចំនួនថ្ងៃ</label><input type="text" placeholder="ឧ. ០២, ១.៥, កន្លះថ្ងៃ, ១ថ្ងៃកន្លះ" value={editor.form.daysCount || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, daysCount: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ចាប់ពីថ្ងៃ</label><input type="text" placeholder="ឧ. ថ្ងៃទី១៥ ខែសីហា ឆ្នាំ២០២៦" value={editor.form.fromDate || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, fromDate: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ដល់ថ្ងៃ</label><input type="text" placeholder="ឧ. ថ្ងៃទី១៦ ខែសីហា ឆ្នាំ២០២៦" value={editor.form.toDate || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, toDate: e.target.value } }))} style={inputStyle} /></div>
                <div>
                  <label style={labelStyle}>មូលហេតុសុំច្បាប់</label>
                  <KhmerRichTextarea rows={4} placeholder="វាយមូលហេតុសុំច្បាប់ (ទុកទទេ = ចេញបន្ទាត់ចំណុច....)" value={editor.form.reason || ''} onChange={(val) => setEditor((p) => ({ ...p, form: { ...p.form, reason: val } }))} />
                </div>
              </div>
            )}
            {editor?.type === 'leave' && activeEditSection === 'signatures' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div><label style={labelStyle}>ថ្ងៃចន្ទគតិ</label><input type="text" placeholder="ទុកទទេ = ចេញបន្ទាត់ចំណុចស្វ័យប្រវត្តិ" value={editor.form.lunarDate || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, lunarDate: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ថ្ងៃសុរិយគតិ</label><input type="text" placeholder="ឧ. កំពង់ចាម ថ្ងៃទី១៤ ខែសីហា ឆ្នាំ២០២៦" value={editor.form.solarDate || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, solarDate: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>អនុញ្ញាតច្បាប់ចំនួន (...ថ្ងៃ)</label><input type="text" placeholder="ឧ. ២ (ទុកទទេ = .........)" value={editor.form.approvedDaysText || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, approvedDaysText: e.target.value } }))} style={inputStyle} /></div>
              </div>
            )}
          </ReportSectionDrawer>
        </>
      )}

      {/* Mobile Bookmark Strip (3D Romduol A tucked cleanly under top edge of Cards / A4 Preview) */}
      {isMobile && (
        <RightPaperBookmarkRail
          isMobile
          variant="romduol-3d"
          items={currentArchiveList}
          activeId={(subTab === 'application' ? activeApp : subTab === 'certificate' ? activeCert : activeLeave)?.id || ''}
          onSelect={handleSelectBookmark}
          onAddNew={canEdit ? handleCreateNewSheetFromBookmark : null}
          onDelete={canEdit ? handleDeleteArchiveItem : null}
          canEdit={canEdit}
          useKhmerNumerals={useKhmerNumerals}
          accent="rose"
          addLabel="+ ក្រដាសថ្មី"
          getLabel={getHrBookmarkLabel}
        />
      )}

      {/* Main Content */}
      {showMobileCards ? (
        <>
          <div className="no-print teacher-hr-romduol-mobile-body" style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 14, display: 'flex', flexDirection: 'column', gap: 8, marginBottom: isMobile && isDrawerOpen ? '52vh' : 0 }}>
            {subTab === 'application' && (
              <>
                <div style={{ fontFamily: MOUL_FONT, fontSize: 14, color: '#be123c', textAlign: 'center' }}>
                  {appPart === 'request'
                    ? liveApp.roleType
                      ? `ពាក្យសុំបម្រើការងារ (${liveApp.roleType})`
                      : 'ពាក្យសុំបម្រើការងារ'
                    : appPart === 'cv'
                      ? 'ប្រវត្តិរូបសង្ខេប (CV)'
                      : 'កិច្ចសន្យាបម្រើការងារ'}
                </div>
                <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="personal" label="ព័ត៌មានផ្ទាល់ខ្លួន" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                    {liveApp.photoDataUrl && (
                      <img
                        src={liveApp.photoDataUrl}
                        alt="រូបថត ៤×៦"
                        style={{ width: 52, height: 64, objectFit: 'cover', borderRadius: 7, border: '1px solid #cbd5e1', flexShrink: 0 }}
                      />
                    )}
                    <div style={{ fontSize: 13, color: '#1e293b', lineHeight: 1.75, minWidth: 0 }}>
                      <div>
                        <strong>ឈ្មោះ៖</strong> {displayFillable(liveApp.nameKh, '— មិនទាន់បំពេញ —')} {liveApp.nameLatin ? `(${liveApp.nameLatin})` : ''}
                        {liveApp.submittedVia === 'online' && (
                          <span style={{ marginLeft: 6, padding: '1px 7px', borderRadius: 999, background: '#dcfce7', color: '#15803d', fontSize: 10.5, fontWeight: 800 }}>
                            Online
                          </span>
                        )}
                      </div>
                      <div><strong>មុខតំណែង៖</strong> {displayFillable(liveApp.roleType, '— មិនទាន់ជ្រើស —')}</div>
                      <div><strong>ភេទ៖</strong> {displayFillable(liveApp.gender, '—')} • <strong>ថ្ងៃកំណើត៖</strong> {displayFillable(liveApp.dob, '—')}</div>
                    </div>
                  </div>
                </ReportEditableZone>
                <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="birth_edu" label="កំណើត & វប្បធម៌" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                  <div style={{ fontSize: 13, color: '#1e293b', lineHeight: 1.75 }}>
                    <div><strong>កម្រិតវប្បធម៌៖</strong> {displayFillable(liveApp.education, '—')}</div>
                  </div>
                </ReportEditableZone>
                <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="contact" label="ទំនាក់ទំនង" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                  <div style={{ fontSize: 13, color: '#1e293b', lineHeight: 1.75 }}>
                    <div><strong>អាសយដ្ឋាន៖</strong> {displayFillable(liveApp.currentAddress, '—')}</div>
                    <div><strong>ទូរស័ព្ទ៖</strong> {displayFillable(liveApp.phone, '—')}</div>
                  </div>
                </ReportEditableZone>
              </>
            )}
            {subTab === 'certificate' && (
              <>
                <div style={{ fontFamily: MOUL_FONT, fontSize: 14.5, color: '#be123c', textAlign: 'center' }}>វិញ្ញាបនបត្ររដ្ឋបាល</div>
                <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="teacher" label="ព័ត៌មានគ្រូ" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                  <div style={{ fontSize: 13, color: '#1e293b', lineHeight: 1.75 }}>
                    <div>
                      <strong>ឈ្មោះ៖</strong> {displayFillable(liveCert.nameKh, '— មិនទាន់បំពេញ —')} {liveCert.nameLatin ? `(${liveCert.nameLatin})` : ''} • {displayFillable(liveCert.gender, '—')}
                      {liveCert.submittedVia === 'online' && (
                        <span style={{ marginLeft: 6, padding: '1px 7px', borderRadius: 999, background: '#dcfce7', color: '#15803d', fontSize: 10.5, fontWeight: 800 }}>
                          Online
                        </span>
                      )}
                    </div>
                    <div><strong>ថ្ងៃកំណើត៖</strong> {displayFillable(liveCert.dob, '—')}</div>
                    <div><strong>ទីកន្លែងកំណើត៖</strong> {displayFillable(liveCert.birthPlace, '—')}</div>
                    <div><strong>អាសយដ្ឋាន៖</strong> {displayFillable(liveCert.currentAddress, '—')}</div>
                  </div>
                </ReportEditableZone>
                <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="work" label="តំណែង & អង្គភាព" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                  <div style={{ fontSize: 13, color: '#1e293b', lineHeight: 1.75 }}>
                    <div><strong>មុខតំណែង៖</strong> {displayFillable(liveCert.position, '—')}</div>
                  </div>
                </ReportEditableZone>
              </>
            )}
            {subTab === 'leave' && (
              <>
                <div style={{ fontFamily: MOUL_FONT, fontSize: 14.5, color: '#be123c', textAlign: 'center' }}>ពាក្យសុំច្បាប់ឈប់សម្រាក</div>
                <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="teacher" label="ព័ត៌មានគ្រូ" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                  <div style={{ fontSize: 13, color: '#1e293b', lineHeight: 1.75 }}>
                    <div>
                      <strong>គ្រូ៖</strong> {displayFillable(liveLeave.teacherName, '— មិនទាន់បំពេញ —')} ({displayFillable(liveLeave.position, '—')})
                      {liveLeave.submittedVia === 'online' && (
                        <span style={{ marginLeft: 6, padding: '1px 7px', borderRadius: 999, background: '#dcfce7', color: '#15803d', fontSize: 10.5, fontWeight: 800 }}>
                          Online
                        </span>
                      )}
                    </div>
                  </div>
                </ReportEditableZone>
                <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="leave_detail" label="រយៈពេល & មូលហេតុ" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                  <div style={{ fontSize: 13, color: '#1e293b', lineHeight: 1.75 }}>
                    <div><strong>រយៈពេល៖</strong> {formatLeaveDaysPhrase(liveLeave.daysCount) || displayFillable(liveLeave.daysCount, '—')} ({displayFillable(liveLeave.fromDate, '—')} → {displayFillable(liveLeave.toDate, '—')})</div>
                    <div><strong>មូលហេតុ៖</strong> <KhmerInlineFormatted text={displayFillable(liveLeave.reason, '—')} /></div>
                  </div>
                </ReportEditableZone>
              </>
            )}
          </div>
          <div className="offscreen-print-container" aria-hidden="true">
            <AdminBlueprintSheet id={offId} blueprint={activeBlueprint} />
          </div>
        </>
      ) : (
        <div
          className="admin-report-paper-shift teacher-hr-romduol-paper-host teacher-hr-romduol-mobile-body"
          style={{
            paddingBottom: isMobile && isDrawerOpen ? '52vh' : 0,
            ...(pcDockedLayout.isDocked ? pcDockedLayout.boxStyle : {})
          }}
        >
          <A4SheetScaler
            orientation="portrait"
            rightOverlay={
              !isMobile && !isExportingPdf ? (
                <RightPaperBookmarkRail
                  variant="romduol-3d"
                  items={currentArchiveList}
                  activeId={(subTab === 'application' ? activeApp : subTab === 'certificate' ? activeCert : activeLeave)?.id || ''}
                  onSelect={handleSelectBookmark}
                  onAddNew={canEdit ? handleCreateNewSheetFromBookmark : null}
                  onDelete={canEdit ? handleDeleteArchiveItem : null}
                  canEdit={canEdit}
                  isDrawerOpen={isDrawerOpen}
                  useKhmerNumerals={useKhmerNumerals}
                  accent="rose"
                  addLabel="+ ក្រដាសថ្មី"
                  getLabel={getHrBookmarkLabel}
                />
              ) : null
            }
          >
            <AdminBlueprintSheet
              id={docId}
              blueprint={activeBlueprint}
              editMode={canEdit && isEditing && !isExportingPdf}
              canEdit={canEdit && !isExportingPdf}
              activeEditSection={activeEditSection}
              onSelectEditSection={selectEditSection}
              isMobile={isMobile}
            />
          </A4SheetScaler>
        </div>
      )}

      {/* Online Application Share Link Modal (PC + Mobile /mp) */}
      {linkModalOpen && (
        <div
          className="no-print"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLinkModalOpen(false);
          }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 2100,
            background: 'rgba(15, 23, 42, 0.58)',
            display: 'flex',
            alignItems: isMobile ? 'flex-end' : 'center',
            justifyContent: 'center',
            padding: isMobile ? 0 : 16
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: isMobile ? '100%' : 500,
              background: '#ffffff',
              color: '#0f172a',
              borderRadius: isMobile ? '20px 20px 0 0' : 18,
              padding: isMobile ? '18px 16px 26px' : '22px 22px',
              boxShadow: '0 24px 60px rgba(15, 23, 42, 0.35)',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
              maxHeight: '90dvh',
              overflowY: 'auto'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg, #059669 0%, #047857 100%)', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Link2 size={18} />
                </div>
                <div>
                  <div style={{ fontSize: 15.5, fontWeight: 800, color: '#0f172a' }}>
                    {activeLinkMeta.title}
                  </div>
                  <div style={{ fontSize: 12, color: '#64748b' }}>
                    {activeLinkMeta.subtitle}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLinkModalOpen(false)}
                style={{ width: 34, height: 34, borderRadius: 9, border: '1px solid #e2e8f0', background: '#f8fafc', color: '#334155', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Open/Close Toggle */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                padding: '12px 14px',
                borderRadius: 12,
                background: linkCfg.isOpen ? '#ecfdf5' : '#fef2f2',
                border: `1.5px solid ${linkCfg.isOpen ? '#6ee7b7' : '#fecaca'}`
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                {linkCfg.isOpen ? <Unlock size={18} color="#059669" /> : <Lock size={18} color="#dc2626" />}
                <div>
                  <div style={{ fontSize: 13.5, fontWeight: 800, color: linkCfg.isOpen ? '#065f46' : '#991b1b' }}>
                    {linkCfg.isOpen ? 'កំពុងបើកទទួលពាក្យ Online' : 'បានបិទ Link បណ្ដោះអាសន្ន'}
                  </div>
                  <div style={{ fontSize: 11.8, color: '#475569' }}>
                    {linkCfg.isOpen ? activeLinkMeta.openHint : 'គ្រូដែលបើក Link នឹងឃើញសារថាប្រព័ន្ធបានបិទ'}
                  </div>
                </div>
              </div>
              {canEdit && (
                <button
                  type="button"
                  disabled={savingLinkCfg}
                  onClick={handleToggleOnlineLinkOpen}
                  style={{
                    height: 34,
                    padding: '0 12px',
                    borderRadius: 9,
                    border: 'none',
                    background: linkCfg.isOpen ? '#dc2626' : '#059669',
                    color: '#ffffff',
                    fontSize: 12.2,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {linkCfg.isOpen ? 'បិទ Link' : 'បើក Link'}
                </button>
              )}
            </div>

            {/* Shareable Link Box */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <label style={{ fontSize: 12.5, fontWeight: 700, color: '#334155' }}>
                តំណភ្ជាប់ផ្ញើឱ្យគ្រូ (ឆ្នាំ {fmtNum(activeYear)})៖
              </label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  type="text"
                  readOnly
                  value={publicOnlineUrl}
                  onFocus={(e) => e.target.select()}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    height: 40,
                    padding: '0 11px',
                    borderRadius: 10,
                    border: '1.5px solid #cbd5e1',
                    background: '#f8fafc',
                    color: '#0f172a',
                    fontSize: 13,
                    fontFamily: 'monospace'
                  }}
                />
                <button
                  type="button"
                  onClick={handleCopyPublicLink}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    height: 40,
                    padding: '0 14px',
                    borderRadius: 10,
                    border: 'none',
                    background: copiedLink ? '#059669' : '#0f172a',
                    color: '#ffffff',
                    fontSize: 12.8,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {copiedLink ? <Check size={15} /> : <Copy size={15} />}
                  <span>{copiedLink ? 'បានចម្លង!' : 'ចម្លង Link'}</span>
                </button>
              </div>

              {isLocalhostOrigin && (
                <div style={{ fontSize: 11.8, color: '#b45309', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 9, padding: '7px 10px', lineHeight: 1.5 }}>
                  💡 កំពុងបើកលើ <code>localhost</code> (សាកល្បងលើម៉ាស៊ីននេះ) — ពេលផ្ញើឱ្យគ្រូនៅខាងក្រៅ សូមចម្លង Link ពីគេហទំព័រ Online (Vercel) របស់បង។
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 2 }}>
                <button
                  type="button"
                  onClick={handleShareLinkTelegram}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    height: 40,
                    borderRadius: 10,
                    border: 'none',
                    background: '#0284c7',
                    color: '#ffffff',
                    fontSize: 13,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  <Send size={15} /> ផ្ញើតាម Telegram
                </button>
                <button
                  type="button"
                  onClick={() => window.open(publicOnlineUrl, '_blank', 'noopener,noreferrer')}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    height: 40,
                    borderRadius: 10,
                    border: '1.5px solid #cbd5e1',
                    background: '#ffffff',
                    color: '#0f172a',
                    fontSize: 13,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  <ExternalLink size={15} /> បើកសាកល្បង
                </button>
              </div>
            </div>

            {/* Optional PIN Lock */}
            {canEdit && (
              <div style={{ paddingTop: 10, borderTop: '1px dashed #e2e8f0', display: 'flex', flexDirection: 'column', gap: 7 }}>
                <label style={{ fontSize: 12.5, fontWeight: 700, color: '#334155' }}>
                  កូដសម្ងាត់ខ្លីការពារ Spam (ជម្រើស — ទុកទទេ = បើកផ្ទាល់)៖
                </label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    type="text"
                    placeholder="ឧ. 2026 (ឬទុកទទេ)"
                    value={pinDraft}
                    onChange={(e) => setPinDrafts((p) => ({ ...p, [subTab]: e.target.value }))}
                    style={{ ...inputStyle, height: 38, flex: 1 }}
                  />
                  <button
                    type="button"
                    disabled={savingLinkCfg}
                    onClick={handleSaveOnlinePin}
                    style={{
                      height: 38,
                      padding: '0 14px',
                      borderRadius: 8,
                      border: 'none',
                      background: '#e11d48',
                      color: '#ffffff',
                      fontSize: 12.5,
                      fontWeight: 700,
                      fontFamily: 'inherit',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    រក្សាទុកកូដ
                  </button>
                </div>
              </div>
            )}

            {/* Auto-Sync Status Footer */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingTop: 10, borderTop: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: 12.5, color: '#475569' }}>
                បានទទួលតាម Online៖{' '}
                <strong style={{ color: '#059669' }}>
                  {fmtNum(currentArchiveList.filter((a) => a?.submittedVia === 'online').length)} ច្បាប់
                </strong>
              </div>
              <button
                type="button"
                disabled={checkingOnline}
                onClick={handleManualRefreshOnline}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  height: 34,
                  padding: '0 12px',
                  borderRadius: 8,
                  border: '1px solid #cbd5e1',
                  background: '#f8fafc',
                  color: '#0f172a',
                  fontSize: 12.2,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: 'pointer'
                }}
              >
                <RefreshCw size={13.5} />
                <span>{checkingOnline ? 'កំពុងឆែក...' : 'ឆែកពាក្យថ្មីឥឡូវ'}</span>
              </button>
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
