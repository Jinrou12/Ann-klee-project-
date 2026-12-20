/**
 * Central registry for additional administrative module buttons in the top Action Bar.
 * Each module acts as a real navigable appMode ready to receive real forms, tables,
 * and A4 official documents when provided.
 */
export const EXTRA_ADMIN_MODULES = [
  {
    id: 'exam_application',
    label: 'ដាក់ពាក្យប្រឡង',
    iconName: 'file-signature',
    accent: '#4f46e5',
    gradient: 'linear-gradient(135deg, #4f46e5 0%, #3730a3 100%)',
    border: '#4f46e5',
    shadow: '0 2px 6px rgba(79, 70, 229, 0.28)',
    activeGradient: 'linear-gradient(135deg, #3730a3 0%, #312e81 100%)',
    activeBorder: '#312e81',
    description: 'គ្រប់គ្រងបញ្ជី និងពាក្យសុំប្រឡងរបស់សមណសិស្ស-សិស្សប្រចាំឆ្នាំសិក្សា'
  },
  {
    id: 'hourly_teacher_report',
    label: 'របាយការណ៍គ្រូប្រាក់ម៉ោង',
    iconName: 'clock',
    accent: '#0d9488',
    gradient: 'linear-gradient(135deg, #0d9488 0%, #0f766e 100%)',
    border: '#0d9488',
    shadow: '0 2px 6px rgba(13, 148, 136, 0.28)',
    activeGradient: 'linear-gradient(135deg, #0f766e 0%, #115e59 100%)',
    activeBorder: '#115e59',
    description: 'គ្រប់គ្រងម៉ោងបង្រៀន និងរបាយការណ៍គ្រូស្ម័គ្រចិត្ត/ប្រាក់ម៉ោងប្រចាំខែ'
  },
  {
    id: 'notice_invitation',
    label: 'ជូនដំណឹង/លិខិតនិមន្តអញ្ជើញ',
    iconName: 'mail',
    accent: '#7c3aed',
    gradient: 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)',
    border: '#7c3aed',
    shadow: '0 2px 6px rgba(124, 58, 237, 0.28)',
    activeGradient: 'linear-gradient(135deg, #6d28d9 0%, #4c1d95 100%)',
    activeBorder: '#5b21b6',
    description: 'តាក់តែងសេចក្ដីជូនដំណឹង និងលិខិតនិមន្ត/អញ្ជើញចូលរួមកម្មវិធីផ្សេងៗ'
  },
  {
    id: 'history_profile',
    label: 'ប្រវត្តិរូបសិស្ស/សាលា',
    iconName: 'history',
    accent: '#475569',
    gradient: 'linear-gradient(135deg, #475569 0%, #334155 100%)',
    border: '#475569',
    shadow: '0 2px 6px rgba(51, 65, 85, 0.28)',
    activeGradient: 'linear-gradient(135deg, #334155 0%, #1e293b 100%)',
    activeBorder: '#1e293b',
    description: 'កំណត់ត្រាប្រវត្តិសាលា គណៈគ្រប់គ្រង គ្រូបង្រៀន និងសមណសិស្ស'
  },
  {
    id: 'teacher_hr_leave',
    label: 'សុំបម្រើការងារ/ពាក្យសុំច្បាប់គ្រូ',
    iconName: 'briefcase',
    accent: '#e11d48',
    gradient: 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)',
    border: '#e11d48',
    shadow: '0 2px 6px rgba(225, 29, 72, 0.28)',
    activeGradient: 'linear-gradient(135deg, #be123c 0%, #881337 100%)',
    activeBorder: '#9f1239',
    description: 'គ្រប់គ្រងពាក្យសុំបម្រើការងារ និងពាក្យសុំច្បាប់សម្រាករបស់លោកគ្រូ-អ្នកគ្រូ'
  },
  {
    id: 'meeting_minutes',
    label: 'វត្តមានប្រជុំ/កំណត់ហេតុ',
    iconName: 'clipboard-list',
    accent: '#0891b2',
    gradient: 'linear-gradient(135deg, #0891b2 0%, #155e75 100%)',
    border: '#0891b2',
    shadow: '0 2px 6px rgba(8, 145, 178, 0.28)',
    activeGradient: 'linear-gradient(135deg, #0e7490 0%, #164e63 100%)',
    activeBorder: '#155e75',
    description: 'បញ្ជីវត្តមានប្រជុំ និងកំណត់ហេតុប្រជុំប្រចាំខែ ឆមាស និងឆ្នាំសិក្សា'
  },
  {
    id: 'school_classroom_admin',
    label: 'រដ្ឋបាលសាលា/ថ្នាក់រៀន',
    iconName: 'building',
    accent: '#16a34a',
    gradient: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
    border: '#16a34a',
    shadow: '0 2px 6px rgba(22, 163, 74, 0.28)',
    activeGradient: 'linear-gradient(135deg, #15803d 0%, #166534 100%)',
    activeBorder: '#166534',
    description: 'គ្រប់គ្រងឯកសាររដ្ឋបាលសាលា បញ្ជីសារពើភណ្ឌ និងរដ្ឋបាលថ្នាក់រៀន'
  }
];

export const MODULE_BAR_ORDER_STORAGE_KEY = 'ann_klee_module_bar_order_v1';
export const HOME_APP_MODE_STORAGE_KEY = 'ann_klee_home_app_mode_v1';

export const DEFAULT_MODULE_BAR_ORDER = [
  'exam_application',
  'hourly_teacher_report',
  'history_profile',
  'teacher_hr_leave',
  'meeting_minutes',
  'school_classroom_admin',
  'notice_invitation',
  'award_ceremony',
  'admin_report'
];

export const ALL_APP_MODE_IDS = ['main', ...DEFAULT_MODULE_BAR_ORDER];

export function sanitizeHomeAppMode(rawMode) {
  return ALL_APP_MODE_IDS.includes(rawMode) ? rawMode : 'main';
}

export function loadHomeAppMode() {
  if (typeof window === 'undefined') return 'main';
  try {
    const raw = window.localStorage.getItem(HOME_APP_MODE_STORAGE_KEY);
    return sanitizeHomeAppMode(raw);
  } catch {
    return 'main';
  }
}

export function saveHomeAppMode(modeId) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HOME_APP_MODE_STORAGE_KEY, sanitizeHomeAppMode(modeId));
  } catch {
    // Ignore storage quota / private-mode errors cleanly
  }
}

export function sanitizeModuleBarOrder(savedOrder, homeMode = 'main') {
  const safeHome = sanitizeHomeAppMode(homeMode);
  const expectedIds = ALL_APP_MODE_IDS.filter((id) => id !== safeHome);
  const validSet = new Set(expectedIds);
  const cleaned = Array.isArray(savedOrder)
    ? savedOrder.filter((id, idx, arr) => validSet.has(id) && arr.indexOf(id) === idx)
    : [];
  for (const id of expectedIds) {
    if (!cleaned.includes(id)) cleaned.push(id);
  }
  return cleaned;
}

export function swapModuleIntoHomeSlot(currentOrder, draggedId, prevHomeMode = 'main') {
  const safeNewHome = sanitizeHomeAppMode(draggedId);
  const safeOldHome = sanitizeHomeAppMode(prevHomeMode);
  if (safeNewHome === safeOldHome) {
    return sanitizeModuleBarOrder(currentOrder, safeNewHome);
  }
  const base = Array.isArray(currentOrder) ? [...currentOrder] : [];
  const idx = base.indexOf(safeNewHome);
  if (idx >= 0) {
    base[idx] = safeOldHome;
  } else {
    base.push(safeOldHome);
  }
  return sanitizeModuleBarOrder(base, safeNewHome);
}

export function loadModuleBarOrder(homeMode = 'main') {
  if (typeof window === 'undefined') return sanitizeModuleBarOrder(DEFAULT_MODULE_BAR_ORDER, homeMode);
  try {
    const raw = window.localStorage.getItem(MODULE_BAR_ORDER_STORAGE_KEY);
    if (!raw) return sanitizeModuleBarOrder(DEFAULT_MODULE_BAR_ORDER, homeMode);
    return sanitizeModuleBarOrder(JSON.parse(raw), homeMode);
  } catch {
    return sanitizeModuleBarOrder(DEFAULT_MODULE_BAR_ORDER, homeMode);
  }
}

export function saveModuleBarOrder(order, homeMode = 'main') {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      MODULE_BAR_ORDER_STORAGE_KEY,
      JSON.stringify(sanitizeModuleBarOrder(order, homeMode))
    );
  } catch {
    // Ignore storage quota / private-mode errors cleanly
  }
}

export function findExtraAdminModule(modeId) {
  return EXTRA_ADMIN_MODULES.find((item) => item.id === modeId) || null;
}
