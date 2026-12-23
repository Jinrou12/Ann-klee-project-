// Classroom Seating Plan Engine (`ប្លង់អង្គុយ`) — Both inside Student Master Modal & Standalone `/seating/YYYY`
// Strictly isolated rows in Supabase `app_state` (`classroom_seating_config_*`, `classroom_seating_plan_*`, `classroom_seating_students_*`)
// NEVER queries or writes `id='current'` from the public link!
import { supabase } from './supabaseClient';
import { toKhmerDigits } from './khmerNumerals';
import { normalizeStudentGrade, masterGradeToProfileKey } from './studentMaster';
import { INITIAL_STUDENT_PROFILES_2026 } from './studentHistoryData';
import { fetchReturningStudentDirectory } from './studentOnlineEnroll';
import { SEATING_ROOM_STYLES } from './seatingRoomStyles';

export const SEATING_CONFIG_PREFIX = 'classroom_seating_config_';
export const SEATING_PLAN_PREFIX = 'classroom_seating_plan_';
export const SEATING_STUDENTS_PREFIX = 'classroom_seating_students_';

const LOCAL_SEATING_CFG_PREFIX = 'ann_klee_seating_cfg_v1_';
const LOCAL_SEATING_PLAN_PREFIX = 'ann_klee_seating_plan_v1_';
const LOCAL_SEATING_STUDENTS_PREFIX = 'ann_klee_seating_students_v1_';
const SEATING_BROADCAST_CHANNEL = 'ann_klee_classroom_seating_v1';

export const SEATING_CLASSES = [
  {
    gradeKey: 'k',
    masterGrade: 'មត្តេយ្យ',
    label: 'ថ្នាក់មត្តេយ្យ',
    shortLabel: 'មត្តេយ្យ',
    defaultRoomCode: 'បន្ទប់លេខ ០១',
    accent: '#be185d',
    softBg: '#fdf2f8'
  },
  {
    gradeKey: 'g1',
    masterGrade: '១',
    label: 'ថ្នាក់ទី១',
    shortLabel: 'ទី១',
    defaultRoomCode: 'បន្ទប់លេខ ០២',
    accent: '#b45309',
    softBg: '#fffbeb'
  },
  {
    gradeKey: 'g2',
    masterGrade: '២',
    label: 'ថ្នាក់ទី២',
    shortLabel: 'ទី២',
    defaultRoomCode: 'បន្ទប់លេខ ០៣',
    accent: '#4338ca',
    softBg: '#eef2ff'
  },
  {
    gradeKey: 'g3',
    masterGrade: '៣',
    label: 'ថ្នាក់ទី៣',
    shortLabel: 'ទី៣',
    defaultRoomCode: 'បន្ទប់លេខ ០៤',
    accent: '#15803d',
    softBg: '#f0fdf4'
  }
];

export const FLOOR_THEMES = [
  {
    id: 'warm_tile',
    label: 'ក្រែមស្រទន់ (ស្ដង់ដារ)',
    bg: '#faf7f0',
    gridColor: 'rgba(166, 145, 114, 0.12)',
    wallColor: '#595043',
    wallInner: '#d8ceb9',
    wallTop3d: '#fdf8ee',
    wallBottom3d: '#efe2c8',
    baseboardTop3d: '#b89468',
    baseboardBottom3d: '#8c6940'
  },
  {
    id: 'cream_wood',
    label: 'ឈើស្រាល',
    bg: '#f7efe1',
    gridColor: 'rgba(155, 116, 70, 0.14)',
    wallColor: '#5c4028',
    wallInner: '#d7be9d',
    wallTop3d: '#fdf4e3',
    wallBottom3d: '#ebd5b3',
    baseboardTop3d: '#b88a56',
    baseboardBottom3d: '#8f5f2e'
  },
  {
    id: 'clean_white',
    label: 'សស្អាត (ព្រីន)',
    bg: '#ffffff',
    gridColor: 'rgba(148, 163, 184, 0.14)',
    wallColor: '#334155',
    wallInner: '#cbd5e1',
    wallTop3d: '#ffffff',
    wallBottom3d: '#f1f5f9',
    baseboardTop3d: '#94a3b8',
    baseboardBottom3d: '#64748b'
  },
  {
    id: 'mint_stone',
    label: 'បៃតងស្រទន់',
    bg: '#f4fbf7',
    gridColor: 'rgba(15, 118, 110, 0.12)',
    wallColor: '#1f544f',
    wallInner: '#b7ddd6',
    wallTop3d: '#f2fcf8',
    wallBottom3d: '#d6f0e6',
    baseboardTop3d: '#4d9087',
    baseboardBottom3d: '#2c6b63'
  },
  {
    id: 'sky_grid',
    label: 'ខៀវស្រាល',
    bg: '#f4f8ff',
    gridColor: 'rgba(37, 99, 235, 0.12)',
    wallColor: '#2c4673',
    wallInner: '#c3d6f5',
    wallTop3d: '#f2f7ff',
    wallBottom3d: '#dae8fc',
    baseboardTop3d: '#5c7fb8',
    baseboardBottom3d: '#395a8f'
  }
];

export const ROOM_STYLES = SEATING_ROOM_STYLES;

export const ROOM_SIZE_PRESETS = [
  { id: 'small', label: 'តូច (៦ម × ៥ម)', widthM: 6, heightM: 5 },
  { id: 'medium', label: 'មធ្យម (៨ម × ៦ម)', widthM: 8, heightM: 6 },
  { id: 'large', label: 'ធំ (១០ម × ៧ម)', widthM: 10, heightM: 7 },
  { id: 'xlarge', label: 'ធំពិសេស (១២ម × ៨ម)', widthM: 12, heightM: 8 }
];

export const OBJECT_COLOR_SWATCHES = [
  '#d97706', // Warm Teak Wood
  '#b45309', // Deep Teak
  '#92400e', // Mahogany
  '#0f766e', // Teal
  '#15803d', // Emerald Green
  '#2563eb', // Royal Blue
  '#4f46e5', // Indigo
  '#be185d', // Lotus Pink
  '#475569', // Slate
  '#1e293b'  // Charcoal
];

export const FLOWER_VARIANTS = [
  { id: 'lotus', label: 'ផើងផ្កាឈូក' },
  { id: 'rose', label: 'ផើងផ្កាចម្រុះ' },
  { id: 'leaf', label: 'ដើមឈើស្លឹកបៃតង' },
  { id: 'bonsai', label: 'ដើមបុនសៃ' },
  { id: 'palm', label: 'ដើមត្នោតខ្មែរ' },
  { id: 'rice', label: 'កួរស្រូវមាស' }
];

export const DOOR_VARIANTS = [
  { id: 'swing', label: 'ទ្វារបើក (ជញ្ជាំង)' },
  { id: 'front', label: 'ទ្វារឈរ (មុខថ្នាក់)' }
];

// Round 1 — 36 Studio-Grade 3D AI Transparent PNG Object Modes (4 flagship types × 9 modes)
export const TEACHER_DESK_3D_AI_VARIANTS = [
  { id: 'ai3d_01', label: 'តុឈើស្មិត', img: '/seating-3d/teacher_desk_01.png', aspect: 1.373 },
  { id: 'ai3d_02', label: 'Laptop-ផែនដី', img: '/seating-3d/teacher_desk_02.png', aspect: 1.247 },
  { id: 'ai3d_03', label: 'តុព្រះគ្រូ-គម្ពីរ', img: '/seating-3d/teacher_desk_03.png', aspect: 1.257 },
  { id: 'ai3d_04', label: 'តុសទំនើប', img: '/seating-3d/teacher_desk_04.png', aspect: 1.122 },
  { id: 'ai3d_05', label: 'តុគ្រូ-កណ្ដឹង', img: '/seating-3d/teacher_desk_05.png', aspect: 1.185 },
  { id: 'ai3d_06', label: 'វេទិកាបង្រៀន', img: '/seating-3d/teacher_desk_06.png', aspect: 0.694 },
  { id: 'ai3d_07', label: 'តុប្រណីត-ចង្កៀង', img: '/seating-3d/teacher_desk_07.png', aspect: 1.261 },
  { id: 'ai3d_08', label: 'តុឫស្សីជនបទ', img: '/seating-3d/teacher_desk_08.png', aspect: 1.429 },
  { id: 'ai3d_09', label: 'តុបៃតងខ្ចី', img: '/seating-3d/teacher_desk_09.png', aspect: 1.35 }
];

export const ALTAR_3D_AI_VARIANTS = [
  { id: 'ai3d_01', label: 'អាសនៈឈើស្មិត', img: '/seating-3d/altar_01.png', aspect: 0.952 },
  { id: 'ai3d_02', label: 'អាសនៈមាសក្បាច់', img: '/seating-3d/altar_02.png', aspect: 0.978 },
  { id: 'ai3d_03', label: 'អាសនៈកម្រាលលឿង', img: '/seating-3d/altar_03.png', aspect: 0.964 },
  { id: 'ai3d_04', label: 'អាសនៈពន្លឺរស្មី', img: '/seating-3d/altar_04.png', aspect: 0.993 },
  { id: 'ai3d_05', label: 'អាសនៈ ៣ ថ្នាក់', img: '/seating-3d/altar_05.png', aspect: 0.964 },
  { id: 'ai3d_06', label: 'អាសនៈថ្មភក់អង្គរ', img: '/seating-3d/altar_06.png', aspect: 0.904 },
  { id: 'ai3d_07', label: 'អាសនៈស-គោមឈូក', img: '/seating-3d/altar_07.png', aspect: 0.993 },
  { id: 'ai3d_08', label: 'អាសនៈឫស្សី', img: '/seating-3d/altar_08.png', aspect: 1.023 },
  { id: 'ai3d_09', label: 'អាសនៈបៃតង-មាស', img: '/seating-3d/altar_09.png', aspect: 0.821 }
];

export const BOOKSHELF_3D_AI_VARIANTS = [
  { id: 'ai3d_01', label: 'ទូឈើ ៣ ថ្នាក់', img: '/seating-3d/bookshelf_01.png', aspect: 0.874 },
  { id: 'ai3d_02', label: 'ទូបណ្ណាល័យខ្ពស់', img: '/seating-3d/bookshelf_02.png', aspect: 0.654 },
  { id: 'ai3d_03', label: 'ទូគម្ពីរក្បាច់មាស', img: '/seating-3d/bookshelf_03.png', aspect: 0.774 },
  { id: 'ai3d_04', label: 'ទូមត្តេយ្យពណ៌', img: '/seating-3d/bookshelf_04.png', aspect: 1.184 },
  { id: 'ai3d_05', label: 'ទូកញ្ចក់ដាក់ពាន', img: '/seating-3d/bookshelf_05.png', aspect: 0.761 },
  { id: 'ai3d_06', label: 'ទូសស្កង់ឌីណាវី', img: '/seating-3d/bookshelf_06.png', aspect: 0.736 },
  { id: 'ai3d_07', label: 'ទូបិទទ្វារ ៤ ថត', img: '/seating-3d/bookshelf_07.png', aspect: 0.781 },
  { id: 'ai3d_08', label: 'ទូបៃតងបុរាណ', img: '/seating-3d/bookshelf_08.png', aspect: 0.842 },
  { id: 'ai3d_09', label: 'ធ្នើរឫស្សី ៣ ជាន់', img: '/seating-3d/bookshelf_09.png', aspect: 0.851 }
];

export const FLOWER_3D_AI_VARIANTS = [
  { id: 'ai3d_01', label: 'ផ្កាឈូក 3D', img: '/seating-3d/flower_01.png', aspect: 0.883 },
  { id: 'ai3d_02', label: 'ផ្ការំដួល 3D', img: '/seating-3d/flower_02.png', aspect: 0.817 },
  { id: 'ai3d_03', label: 'ម៉ុងស្ទែរ៉ា 3D', img: '/seating-3d/flower_03.png', aspect: 0.863 },
  { id: 'ai3d_04', label: 'បុនសៃ 3D', img: '/seating-3d/flower_04.png', aspect: 0.921 },
  { id: 'ai3d_05', label: 'ដើមដូង-ត្នោត 3D', img: '/seating-3d/flower_05.png', aspect: 0.868 },
  { id: 'ai3d_06', label: 'កួរស្រូវមាស 3D', img: '/seating-3d/flower_06.png', aspect: 0.842 },
  { id: 'ai3d_07', label: 'ផ្កាកុលាប 3D', img: '/seating-3d/flower_07.png', aspect: 0.835 },
  { id: 'ai3d_08', label: 'អណ្ដាតនាគ 3D', img: '/seating-3d/flower_08.png', aspect: 0.606 },
  { id: 'ai3d_09', label: 'ឫស្សីសំណាង 3D', img: '/seating-3d/flower_09.png', aspect: 0.546 }
];

// Round 2 — 63 Studio-Grade 3D AI Transparent PNG Object Modes (7 remaining types × 9 modes = 99 total!)
export const DOOR_3D_AI_VARIANTS = [
  { id: 'ai3d_01', label: 'ទ្វារឈើកញ្ចក់', img: '/seating-3d/door_01.png', aspect: 0.597 },
  { id: 'ai3d_02', label: 'ទ្វារភ្លោះសាលា', img: '/seating-3d/door_02.png', aspect: 0.705 },
  { id: 'ai3d_03', label: 'ទ្វារវត្តក្បាច់មាស', img: '/seating-3d/door_03.png', aspect: 0.728 },
  { id: 'ai3d_04', label: 'ទ្វារសទំនើប', img: '/seating-3d/door_04.png', aspect: 0.591 },
  { id: 'ai3d_05', label: 'ទ្វារជើងក្អែក', img: '/seating-3d/door_05.png', aspect: 0.586 },
  { id: 'ai3d_06', label: 'ទ្វារបៃតងបុរាណ', img: '/seating-3d/door_06.png', aspect: 0.586 },
  { id: 'ai3d_07', label: 'ទ្វារភ្លោះបើក', img: '/seating-3d/door_07.png', aspect: 0.746 },
  { id: 'ai3d_08', label: 'ទ្វារឫស្សីជនបទ', img: '/seating-3d/door_08.png', aspect: 0.629 },
  { id: 'ai3d_09', label: 'ទ្វារកញ្ចក់រុញ', img: '/seating-3d/door_09.png', aspect: 0.767 }
];

export const WINDOW_3D_AI_VARIANTS = [
  { id: 'ai3d_01', label: 'បង្អួចឈើ ៤ ប្រឡោះ', img: '/seating-3d/window_01.png', aspect: 0.951 },
  { id: 'ai3d_02', label: 'បង្អួចជើងក្អែក', img: '/seating-3d/window_02.png', aspect: 0.861 },
  { id: 'ai3d_03', label: 'បង្អួចវត្តក្បាច់មាស', img: '/seating-3d/window_03.png', aspect: 0.687 },
  { id: 'ai3d_04', label: 'បង្អួចអាលុយមីញ៉ូម', img: '/seating-3d/window_04.png', aspect: 0.987 },
  { id: 'ai3d_05', label: 'បង្អួចបៃតងបុរាណ', img: '/seating-3d/window_05.png', aspect: 0.885 },
  { id: 'ai3d_06', label: 'បង្អួចឈើក្រហម', img: '/seating-3d/window_06.png', aspect: 0.984 },
  { id: 'ai3d_07', label: 'បង្អួចវែង ៦ ប្រឡោះ', img: '/seating-3d/window_07.png', aspect: 1.088 },
  { id: 'ai3d_08', label: 'បង្អួចឫស្សីដំបូល', img: '/seating-3d/window_08.png', aspect: 0.915 },
  { id: 'ai3d_09', label: 'បង្អួចកញ្ចក់ស្រអាប់', img: '/seating-3d/window_09.png', aspect: 0.895 }
];

export const WHITEBOARD_3D_AI_VARIANTS = [
  { id: 'ai3d_01', label: 'ក្ដារខ្មៅស៊ុមឈើ', img: '/seating-3d/whiteboard_01.png', aspect: 1.304 },
  { id: 'ai3d_02', label: 'ក្ដារខៀវជ្រុងមាស', img: '/seating-3d/whiteboard_02.png', aspect: 1.299 },
  { id: 'ai3d_03', label: 'ក្ដារវត្តក្បាច់ខ្មែរ', img: '/seating-3d/whiteboard_03.png', aspect: 1.292 },
  { id: 'ai3d_04', label: 'ក្ដារស (Whiteboard)', img: '/seating-3d/whiteboard_04.png', aspect: 1.288, isLightSurface: true },
  { id: 'ai3d_05', label: 'ក្ដារប្រផេះទំនើប', img: '/seating-3d/whiteboard_05.png', aspect: 1.305 },
  { id: 'ai3d_06', label: 'ក្ដារខៀវស៊ុមក្រាស់', img: '/seating-3d/whiteboard_06.png', aspect: 1.293 },
  { id: 'ai3d_07', label: 'ក្ដារខៀវចាស់មាស', img: '/seating-3d/whiteboard_07.png', aspect: 1.305 },
  { id: 'ai3d_08', label: 'ក្ដារកញ្ចក់ទំនើប', img: '/seating-3d/whiteboard_08.png', aspect: 1.3, isLightSurface: true },
  { id: 'ai3d_09', label: 'ក្ដារខៀវស៊ុមឫស្សី', img: '/seating-3d/whiteboard_09.png', aspect: 1.311 }
];

export const FAN_3D_AI_VARIANTS = [
  { id: 'ai3d_01', label: 'កង្ហារឈរខៀវ-ស', img: '/seating-3d/fan_01.png', aspect: 0.547 },
  { id: 'ai3d_02', label: 'កង្ហារឈរសទំនើប', img: '/seating-3d/fan_02.png', aspect: 0.535 },
  { id: 'ai3d_03', label: 'កង្ហារទង់ដែងបុរាណ', img: '/seating-3d/fan_03.png', aspect: 0.549 },
  { id: 'ai3d_04', label: 'កង្ហារជាប់ជញ្ជាំង', img: '/seating-3d/fan_04.png', aspect: 0.706 },
  { id: 'ai3d_05', label: 'កង្ហារពិតានឈើ', img: '/seating-3d/fan_05.png', aspect: 1.841 },
  { id: 'ai3d_06', label: 'កង្ហារពិតានស', img: '/seating-3d/fan_06.png', aspect: 1.681 },
  { id: 'ai3d_07', label: 'កង្ហារដែកខ្មៅ', img: '/seating-3d/fan_07.png', aspect: 0.897 },
  { id: 'ai3d_08', label: 'កង្ហារបៃតងខ្ចី', img: '/seating-3d/fan_08.png', aspect: 0.554 },
  { id: 'ai3d_09', label: 'កង្ហារឈរស៊ីឡាំង', img: '/seating-3d/fan_09.png', aspect: 0.393 }
];

export const AC_3D_AI_VARIANTS = [
  { id: 'ai3d_01', label: 'ម៉ាស៊ីនត្រជាក់ស', img: '/seating-3d/ac_01.png', aspect: 1.986 },
  { id: 'ai3d_02', label: 'ម៉ូតកោងទំនើប', img: '/seating-3d/ac_02.png', aspect: 1.918 },
  { id: 'ai3d_03', label: 'ពណ៌ប្រាក់ប្រណីត', img: '/seating-3d/ac_03.png', aspect: 2.029 },
  { id: 'ai3d_04', label: 'ពណ៌មាសសាលាវត្ត', img: '/seating-3d/ac_04.png', aspect: 1.938 },
  { id: 'ai3d_05', label: 'ពណ៌ខ្មៅទំនើប', img: '/seating-3d/ac_05.png', aspect: 1.965 },
  { id: 'ai3d_06', label: 'ម៉ាស៊ីនត្រជាក់ឈរ', img: '/seating-3d/ac_06.png', aspect: 0.38, isStanding: true },
  { id: 'ai3d_07', label: 'ម៉ាស៊ីនពិតាន ៤ ទិស', img: '/seating-3d/ac_07.png', aspect: 1.716 },
  { id: 'ai3d_08', label: 'បៃតងខ្ចីសន្សំភ្លើង', img: '/seating-3d/ac_08.png', aspect: 1.972 },
  { id: 'ai3d_09', label: 'ស៊ុមឈើសាលា', img: '/seating-3d/ac_09.png', aspect: 1.965 }
];

export const TRASH_3D_AI_VARIANTS = [
  { id: 'ai3d_01', label: 'ធុងប្រផេះស្តង់ដារ', img: '/seating-3d/trash_01.png', aspect: 0.763 },
  { id: 'ai3d_02', label: 'ធុងសឈ្នាន់ជើង', img: '/seating-3d/trash_02.png', aspect: 0.681 },
  { id: 'ai3d_03', label: 'ធុងឈើសាលា', img: '/seating-3d/trash_03.png', aspect: 0.796 },
  { id: 'ai3d_04', label: 'ធុងបៃតងបរិស្ថាន', img: '/seating-3d/trash_04.png', aspect: 0.745 },
  { id: 'ai3d_05', label: 'ធុងខៀវកែច្នៃ', img: '/seating-3d/trash_05.png', aspect: 0.751 },
  { id: 'ai3d_06', label: 'កន្ត្រកឫស្សី-ផ្ដៅ', img: '/seating-3d/trash_06.png', aspect: 0.82 },
  { id: 'ai3d_07', label: 'ធុងអ៊ីណុក', img: '/seating-3d/trash_07.png', aspect: 0.682 },
  { id: 'ai3d_08', label: 'ធុងញែកសំរាមភ្លោះ', img: '/seating-3d/trash_08.png', aspect: 0.972 },
  { id: 'ai3d_09', label: 'កន្ត្រកសំណាញ់ខ្មៅ', img: '/seating-3d/trash_09.png', aspect: 0.789 }
];

export const PILLAR_3D_AI_VARIANTS = [
  { id: 'ai3d_01', label: 'សសរស៊ីម៉ង់ត៍ក្រែម', img: '/seating-3d/pillar_01.png', aspect: 0.392 },
  { id: 'ai3d_02', label: 'សសរឈើមូល', img: '/seating-3d/pillar_02.png', aspect: 0.345 },
  { id: 'ai3d_03', label: 'សសរវត្តក្រហម-មាស', img: '/seating-3d/pillar_03.png', aspect: 0.366 },
  { id: 'ai3d_04', label: 'សសរថ្មភក់អង្គរ', img: '/seating-3d/pillar_04.png', aspect: 0.374 },
  { id: 'ai3d_05', label: 'សសរមូលសទំនើប', img: '/seating-3d/pillar_05.png', aspect: 0.331 },
  { id: 'ai3d_06', label: 'សសរឈើជ្រុងមាស', img: '/seating-3d/pillar_06.png', aspect: 0.394 },
  { id: 'ai3d_07', label: 'សសរថ្មម៉ាបបុរាណ', img: '/seating-3d/pillar_07.png', aspect: 0.367 },
  { id: 'ai3d_08', label: 'សសរឫស្សីជនបទ', img: '/seating-3d/pillar_08.png', aspect: 0.302 },
  { id: 'ai3d_09', label: 'សសរបៃតង-មាស', img: '/seating-3d/pillar_09.png', aspect: 0.335 }
];

export const CLASSROOM_OBJECT_3D_CATALOG = {
  teacher_desk: {
    title: 'ម៉ូតតុគ្រូ 3D AI',
    classicLabel: 'តុគ្រូដើម (SVG)',
    supportsLabelToggle: true,
    syncLabelOnSelect: false,
    variants: TEACHER_DESK_3D_AI_VARIANTS
  },
  altar: {
    title: 'ម៉ូតអាសនៈព្រះ 3D AI',
    classicLabel: 'អាសនៈដើម (SVG)',
    supportsLabelToggle: true,
    syncLabelOnSelect: false,
    variants: ALTAR_3D_AI_VARIANTS
  },
  bookshelf: {
    title: 'ម៉ូតទូសៀវភៅ 3D AI',
    classicLabel: 'ទូដើម (SVG)',
    supportsLabelToggle: true,
    syncLabelOnSelect: false,
    variants: BOOKSHELF_3D_AI_VARIANTS
  },
  flower: {
    title: 'ម៉ូតរុក្ខជាតិ & ផ្កា 3D AI',
    classicLabel: null,
    supportsLabelToggle: false,
    syncLabelOnSelect: true,
    variants: FLOWER_3D_AI_VARIANTS
  },
  door: {
    title: 'ម៉ូតទ្វារ 3D AI',
    classicLabel: null,
    supportsLabelToggle: true,
    syncLabelOnSelect: false,
    variants: DOOR_3D_AI_VARIANTS
  },
  window: {
    title: 'ម៉ូតបង្អួច 3D AI',
    classicLabel: 'បង្អួចជញ្ជាំងដើម (SVG)',
    supportsLabelToggle: true,
    syncLabelOnSelect: false,
    variants: WINDOW_3D_AI_VARIANTS
  },
  whiteboard: {
    title: 'ម៉ូតក្ដារខៀន 3D AI',
    classicLabel: 'ក្ដារខៀនដើម (SVG)',
    supportsLabelToggle: true,
    syncLabelOnSelect: false,
    variants: WHITEBOARD_3D_AI_VARIANTS
  },
  fan: {
    title: 'ម៉ូតកង្ហារ 3D AI',
    classicLabel: 'កង្ហារដើម (SVG)',
    supportsLabelToggle: false,
    syncLabelOnSelect: false,
    variants: FAN_3D_AI_VARIANTS
  },
  ac: {
    title: 'ម៉ូតម៉ាស៊ីនត្រជាក់ 3D AI',
    classicLabel: 'ម៉ាស៊ីនត្រជាក់ដើម (SVG)',
    supportsLabelToggle: true,
    syncLabelOnSelect: false,
    variants: AC_3D_AI_VARIANTS
  },
  trash: {
    title: 'ម៉ូតធុងសំរាម 3D AI',
    classicLabel: 'ធុងសំរាមដើម (SVG)',
    supportsLabelToggle: true,
    syncLabelOnSelect: false,
    variants: TRASH_3D_AI_VARIANTS
  },
  pillar: {
    title: 'ម៉ូតសសរ 3D AI',
    classicLabel: 'សសរដើម (SVG)',
    supportsLabelToggle: false,
    syncLabelOnSelect: false,
    variants: PILLAR_3D_AI_VARIANTS
  }
};

export function getClassroomObject3dMeta(type, variant) {
  if (!variant || typeof variant !== 'string' || !variant.startsWith('ai3d_')) return null;
  const group = CLASSROOM_OBJECT_3D_CATALOG[type];
  if (!group) return null;
  return group.variants.find((v) => v.id === variant) || null;
}

export const STUDENT_NAME_FONTS = [
  {
    id: 'kantumruy',
    label: 'Kantumruy Pro (ដិតច្បាស់)',
    family: "'Kantumruy Pro', 'Battambang', 'Khmer OS Siemreap', sans-serif",
    weight: 700,
    lineHeight: 1.56,
    scaleFactor: 1.05
  },
  {
    id: 'battambang',
    label: 'Battambang (ដិតស្អាត)',
    family: "'Battambang', 'Khmer OS Battambang', 'Kantumruy Pro', sans-serif",
    weight: 700,
    lineHeight: 1.62,
    scaleFactor: 1.06
  },
  {
    id: 'siemreap',
    label: 'Siemreap (ស្តង់ដារ)',
    family: "'Khmer OS Siemreap', 'Siemreap', 'Kantumruy Pro', sans-serif",
    weight: 700,
    lineHeight: 1.68,
    scaleFactor: 1.0
  },
  {
    id: 'moul',
    label: 'អក្សរមូល (ផ្លូវការ)',
    family: "'Khmer OS Muol Light', 'Khmer OS Moul Light', 'Moul', serif",
    weight: 400,
    lineHeight: 1.72,
    scaleFactor: 0.88
  }
];

export const STUDENT_NAME_SIZES = [
  { id: 'normal', label: 'មធ្យម', mult: 1.0 },
  { id: 'large', label: 'ធំ', mult: 1.16 },
  { id: 'xl', label: 'ធំពិសេស', mult: 1.28 }
];

export const PALETTE_ITEMS = [
  { type: 'desk', seatCount: 2, label: 'តុសិស្ស (២ អង្គ)', shortLabel: 'តុ ២ អង្គ', w: 214, h: 84, color: '#d8ae78', category: 'desk' },
  { type: 'desk', seatCount: 1, label: 'តុសិស្ស (១ អង្គ)', shortLabel: 'តុ ១ អង្គ', w: 126, h: 84, color: '#d8ae78', category: 'desk' },
  { type: 'desk', seatCount: 3, label: 'តុសិស្ស (៣ អង្គ)', shortLabel: 'តុ ៣ អង្គ', w: 296, h: 84, color: '#d8ae78', category: 'desk' },
  { type: 'teacher_desk', singleton: true, label: 'តុគ្រូ', shortLabel: 'តុគ្រូ', w: 158, h: 88, color: '#d5a86e', category: 'front' },
  { type: 'whiteboard', singleton: true, label: 'ក្ដារខៀន', shortLabel: 'ក្ដារខៀន', w: 320, h: 66, color: '#2d5a43', category: 'front' },
  { type: 'altar', singleton: true, label: 'អាសនៈព្រះ', shortLabel: 'អាសនៈព្រះ', w: 112, h: 62, color: '#c48a29', category: 'front' },
  { type: 'flower', variant: 'leaf', label: 'ផើងដើមឈើ', shortLabel: 'ដើមឈើ', w: 50, h: 60, color: '#2e7d32', category: 'decor' },
  { type: 'flower', variant: 'lotus', label: 'ផើងផ្កាឈូក', shortLabel: 'ផ្កាឈូក', w: 52, h: 60, color: '#db2777', category: 'decor' },
  { type: 'flower', variant: 'rose', label: 'ផើងផ្កាចម្រុះ', shortLabel: 'ផ្កាចម្រុះ', w: 52, h: 60, color: '#e11d48', category: 'decor' },
  { type: 'flower', variant: 'bonsai', label: 'ដើមបុនសៃ', shortLabel: 'បុនសៃ', w: 58, h: 56, color: '#166534', category: 'decor' },
  { type: 'flower', variant: 'palm', label: 'ដើមត្នោតខ្មែរ', shortLabel: 'ដើមត្នោត', w: 62, h: 78, color: '#15803d', category: 'decor' },
  { type: 'flower', variant: 'rice', label: 'កួរស្រូវមាស', shortLabel: 'កួរស្រូវ', w: 56, h: 64, color: '#ca8a04', category: 'decor' },
  { type: 'door', variant: 'front', label: 'ទ្វារចេញ-ចូល', shortLabel: 'ទ្វារ', w: 54, h: 76, color: '#d9b07c', category: 'room' },
  { type: 'door', variant: 'swing', label: 'ទ្វារចូល', shortLabel: 'ទ្វារបើក', w: 58, h: 54, rotation: 90, color: '#d9b07c', category: 'room' },
  { type: 'window', label: 'បង្អួច', shortLabel: 'បង្អួច', w: 22, h: 112, color: '#38bdf8', category: 'room' },
  { type: 'trash', label: 'ធុងសំរាម', shortLabel: 'ធុងសំរាម', w: 46, h: 56, color: '#94a3b8', category: 'room' },
  { type: 'bookshelf', label: 'ទូសៀវភៅ', shortLabel: 'ទូសៀវភៅ', w: 104, h: 62, color: '#c9975b', category: 'room' },
  { type: 'fan', label: 'កង្ហារ', shortLabel: 'កង្ហារ', w: 50, h: 58, color: '#0284c7', category: 'room' },
  { type: 'ac', label: 'ម៉ាស៊ីនត្រជាក់', shortLabel: 'ម៉ាស៊ីនត្រជាក់', w: 112, h: 42, color: '#64748b', category: 'room' },
  { type: 'pillar', label: 'សសរថ្នាក់', shortLabel: 'សសរ', w: 36, h: 44, color: '#78716c', category: 'room' },
  { type: 'label', label: 'ផ្លូវដើរ', shortLabel: 'ស្លាកអក្សរ', w: 112, h: 32, color: '#473c33', category: 'room' }
];

export function normalizeSeatingYear(year) {
  const fallback = String(new Date().getFullYear() || 2026);
  const clean = String(year ?? '').replace(/[^0-9]/g, '');
  return clean.length === 4 ? clean : fallback;
}

export function normalizeSeatingGradeKey(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'k' || s === 'g1' || s === 'g2' || s === 'g3') return s;
  const masterNorm = normalizeStudentGrade(raw);
  const mapped = masterGradeToProfileKey(masterNorm);
  return ['k', 'g1', 'g2', 'g3'].includes(mapped) ? mapped : 'k';
}

export function getSeatingConfigRowId(year) {
  return `${SEATING_CONFIG_PREFIX}${normalizeSeatingYear(year)}`;
}

export function getSeatingPlanRowId(year) {
  return `${SEATING_PLAN_PREFIX}${normalizeSeatingYear(year)}`;
}

export function getSeatingStudentsRowId(year) {
  return `${SEATING_STUDENTS_PREFIX}${normalizeSeatingYear(year)}`;
}

/**
 * Detect standalone public classroom seating route:
 * `/seating`, `/seating/2026`, `/seating/2026/g1`, or `?class=g1&code=...`
 */
export function parsePublicSeatingRoute() {
  if (typeof window === 'undefined') return null;
  try {
    const pathname = String(window.location.pathname || '').trim();
    const params = new URLSearchParams(window.location.search || '');
    const prefillCode = String(params.get('code') || '').trim();
    const pathMatch = pathname.match(/^\/seating(?:\/(\d{4}))?(?:\/(k|g1|g2|g3))?\/?$/i);
    if (pathMatch) {
      const rawClass = pathMatch[2] || params.get('class') || '';
      return {
        formType: 'classroom_seating',
        year: normalizeSeatingYear(pathMatch[1] || params.get('year')),
        gradeKey: rawClass ? normalizeSeatingGradeKey(rawClass) : '',
        prefillCode
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function buildPublicSeatingUrl(year, { gradeKey = '', originOverride = '' } = {}) {
  const y = normalizeSeatingYear(year);
  const baseOrigin =
    originOverride ||
    (typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '');
  const cleanBase = String(baseOrigin || '').replace(/\/+$/, '');
  const base = `${cleanBase}/seating/${encodeURIComponent(y)}`;
  if (gradeKey && ['k', 'g1', 'g2', 'g3'].includes(gradeKey)) {
    return `${base}?class=${encodeURIComponent(gradeKey)}`;
  }
  return base;
}

/**
 * Full-page single A4 classroom canvas metrics for both Landscape (`1123×794`) and Portrait (`794×1123`).
 * Supports optional user-dragged `wallInsets` ({ left, right, top, bottom }), including negative outward
 * values right up to the safe printable A4 paper edge so users can expand OR shrink all 4 walls freely!
 */
export function normalizeWallInsets(
  rawInsets,
  maxCanvasW,
  maxCanvasH,
  minCanvasW = 460,
  minCanvasH = 300,
  { minInsetX = -24, minInsetTop = -18, minInsetBottom = -22 } = {}
) {
  const src = rawInsets && typeof rawInsets === 'object' ? rawInsets : {};
  let left = Math.max(minInsetX, Math.round(Number(src.left) || 0));
  let right = Math.max(minInsetX, Math.round(Number(src.right) || 0));
  let top = Math.max(minInsetTop, Math.round(Number(src.top) || 0));
  let bottom = Math.max(minInsetBottom, Math.round(Number(src.bottom) || 0));

  const maxHoriz = Math.max(0, maxCanvasW - minCanvasW);
  if (left + right > maxHoriz) {
    const excess = left + right - maxHoriz;
    const half = Math.ceil(excess / 2);
    left = Math.max(minInsetX, left - half);
    right = Math.max(minInsetX, right - (excess - (Math.max(minInsetX, left + half) - left)));
    if (left + right > maxHoriz) {
      right = Math.max(minInsetX, maxHoriz - left);
    }
  }
  const maxVert = Math.max(0, maxCanvasH - minCanvasH);
  if (top + bottom > maxVert) {
    const excess = top + bottom - maxVert;
    const half = Math.ceil(excess / 2);
    top = Math.max(minInsetTop, top - half);
    bottom = Math.max(minInsetBottom, maxVert - top);
  }
  return { left, right, top, bottom };
}

export function computeRoomCanvasMetrics(orientation = 'landscape', rawWallInsets = null) {
  const ori = orientation === 'portrait' ? 'portrait' : 'landscape';
  const maxCanvasW = ori === 'portrait' ? 742 : 1056;
  const maxCanvasH = ori === 'portrait' ? 944 : 626;
  const minCanvasW = ori === 'portrait' ? 420 : 480;
  const minCanvasH = ori === 'portrait' ? 380 : 300;
  const minInsetX = ori === 'portrait' ? -17 : -24;
  const minInsetTop = -18;
  const minInsetBottom = ori === 'portrait' ? -20 : -22;
  const sheetW = ori === 'portrait' ? 794 : 1123;
  const sheetH = ori === 'portrait' ? 1123 : 794;
  const widthM = ori === 'portrait' ? 7 : 10;
  const heightM = ori === 'portrait' ? 9 : 6;

  const wallInsets = normalizeWallInsets(rawWallInsets, maxCanvasW, maxCanvasH, minCanvasW, minCanvasH, {
    minInsetX,
    minInsetTop,
    minInsetBottom
  });
  const canvasW = maxCanvasW - wallInsets.left - wallInsets.right;
  const canvasH = maxCanvasH - wallInsets.top - wallInsets.bottom;

  return {
    orientation: ori,
    sheetW,
    sheetH,
    widthM,
    heightM,
    maxCanvasW,
    maxCanvasH,
    minCanvasW,
    minCanvasH,
    minInsetX,
    minInsetTop,
    minInsetBottom,
    wallInsets,
    isCustomWallFrame:
      wallInsets.left !== 0 || wallInsets.right !== 0 || wallInsets.top !== 0 || wallInsets.bottom !== 0,
    isExpandedToEdge:
      wallInsets.left <= minInsetX &&
      wallInsets.right <= minInsetX &&
      wallInsets.top <= minInsetTop &&
      wallInsets.bottom <= minInsetBottom,
    canvasW,
    canvasH,
    pxPerMeterX: maxCanvasW / widthM,
    pxPerMeterY: maxCanvasH / heightM
  };
}

/**
 * Wall overhang allowance so windows (`បង្អួច`) and swing doors (`ទ្វារ`) can sit embedded
 * flush right ON TOP of the double-lined classroom wall strip on all 4 sides!
 */
export function getWallFlushOverhang(item) {
  if (!item) return 0;
  if (item.type === 'window') {
    const thin = Math.min(Number(item.w) || 22, Number(item.h) || 22);
    return Math.max(6, Math.min(12, Math.round(thin / 2 - 2)));
  }
  if (item.type === 'door' && (item.variant || 'swing') === 'swing') {
    return 7;
  }
  return 0;
}

export function getItemPositionBounds(item, canvasW, canvasH) {
  const pad = getWallFlushOverhang(item);
  const w = Number(item?.w) || 40;
  const h = Number(item?.h) || 40;
  return {
    minX: -pad,
    maxX: Math.max(-pad, canvasW - w + pad),
    minY: -pad,
    maxY: Math.max(-pad, canvasH - h + pad)
  };
}

/**
 * Smart magnetic wall-snap for windows (`បង្អួច`) & swing doors (`ទ្វារ`):
 * - Lets users drag a window right onto any of the 4 walls (Left / Right / Top / Bottom)
 * - Auto-rotates window between vertical (Left/Right walls) and horizontal (Top/Bottom walls)
 *   so it seats flush inside the double-lined wall border!
 */
export function snapWallFixturePosition(item, rawX, rawY, canvasW, canvasH, { snapEnabled = true } = {}) {
  const w = Number(item.w) || 22;
  const h = Number(item.h) || 112;

  if (item.type === 'window') {
    if (getClassroomObject3dMeta('window', item.variant)) {
      const overhang = 4;
      const snapZone = 18;
      const step = snapEnabled ? 10 : 1;
      let nx = Math.round(rawX / step) * step;
      let ny = Math.round(rawY / step) * step;
      if (Math.abs(rawX) <= snapZone) nx = -overhang;
      else if (Math.abs(canvasW - (rawX + w)) <= snapZone) nx = canvasW - w + overhang;
      if (Math.abs(rawY) <= snapZone) ny = -overhang;
      else if (Math.abs(canvasH - (rawY + h)) <= snapZone) ny = canvasH - h + overhang;
      return {
        x: Math.max(-overhang, Math.min(canvasW - w + overhang, nx)),
        y: Math.max(-overhang, Math.min(canvasH - h + overhang, ny)),
        w,
        h,
        rotation: Number(item.rotation) || 0
      };
    }

    const longSide = Math.max(w, h);
    const shortSide = Math.min(w, h);
    const overhang = Math.max(6, Math.min(12, Math.round(shortSide / 2 - 2)));
    const snapZone = 22;

    const cx = rawX + w / 2;
    const cy = rawY + h / 2;
    const distLeft = Math.abs(rawX);
    const distRight = Math.abs(canvasW - (rawX + w));
    const distTop = Math.abs(rawY);
    const distBottom = Math.abs(canvasH - (rawY + h));

    const minDist = Math.min(distLeft, distRight, distTop, distBottom);
    if (minDist <= snapZone) {
      if (minDist === distLeft) {
        const ny = Math.max(12, Math.min(canvasH - longSide - 12, Math.round(cy - longSide / 2)));
        return { x: -overhang, y: ny, w: shortSide, h: longSide, rotation: 0 };
      }
      if (minDist === distRight) {
        const ny = Math.max(12, Math.min(canvasH - longSide - 12, Math.round(cy - longSide / 2)));
        return { x: canvasW - shortSide + overhang, y: ny, w: shortSide, h: longSide, rotation: 0 };
      }
      if (minDist === distTop) {
        const nx = Math.max(12, Math.min(canvasW - longSide - 12, Math.round(cx - longSide / 2)));
        return { x: nx, y: -overhang, w: longSide, h: shortSide, rotation: 0 };
      }
      const nx = Math.max(12, Math.min(canvasW - longSide - 12, Math.round(cx - longSide / 2)));
      return { x: nx, y: canvasH - shortSide + overhang, w: longSide, h: shortSide, rotation: 0 };
    }

    const step = snapEnabled ? 10 : 1;
    const sx = Math.round(rawX / step) * step;
    const sy = Math.round(rawY / step) * step;
    return {
      x: Math.max(-overhang, Math.min(canvasW - w + overhang, sx)),
      y: Math.max(-overhang, Math.min(canvasH - h + overhang, sy)),
      w,
      h,
      rotation: Number(item.rotation) || 0
    };
  }

  if (item.type === 'door' && (item.variant || 'swing') === 'swing') {
    const overhang = 7;
    const snapZone = 16;
    const step = snapEnabled ? 10 : 1;
    let nx = Math.round(rawX / step) * step;
    let ny = Math.round(rawY / step) * step;
    if (Math.abs(rawX) <= snapZone) nx = -overhang;
    else if (Math.abs(canvasW - (rawX + w)) <= snapZone) nx = canvasW - w + overhang;
    if (Math.abs(rawY) <= snapZone) ny = -overhang;
    else if (Math.abs(canvasH - (rawY + h)) <= snapZone) ny = canvasH - h + overhang;
    return {
      x: Math.max(-overhang, Math.min(canvasW - w + overhang, nx)),
      y: Math.max(-overhang, Math.min(canvasH - h + overhang, ny)),
      w,
      h,
      rotation: Number(item.rotation) || 0
    };
  }

  const step = snapEnabled ? 10 : 1;
  const sx = Math.round(rawX / step) * step;
  const sy = Math.round(rawY / step) * step;
  return {
    x: Math.max(0, Math.min(Math.max(0, canvasW - w), sx)),
    y: Math.max(0, Math.min(Math.max(0, canvasH - h), sy)),
    w,
    h,
    rotation: Number(item.rotation) || 0
  };
}

export function makeSeatingItemId(prefix = 'obj') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createDeskSeats(seatCount = 2, existingSeats = [], startNumber = 1) {
  const count = Math.max(1, Math.min(3, Number(seatCount) || 2));
  const out = [];
  for (let i = 0; i < count; i += 1) {
    const prev = Array.isArray(existingSeats) ? existingSeats[i] : null;
    out.push({
      seatNo: prev?.seatNo || startNumber + i,
      studentId: prev?.studentId || null,
      studentCode: prev?.studentCode || '',
      studentName: prev?.studentName || '',
      photoUrl: prev?.photoUrl || ''
    });
  }
  return out;
}

export function createPaletteItemInstance(template, { x = 120, y = 140, deskIndex = 1 } = {}) {
  const id = makeSeatingItemId(template.type);
  const base = {
    id,
    type: template.type,
    x: Math.round(x),
    y: Math.round(y),
    w: template.w || 120,
    h: template.h || 60,
    rotation: Number(template.rotation) || 0,
    label:
      template.type === 'desk'
        ? `តុទី ${toKhmerDigits(deskIndex)}`
        : template.type === 'label'
          ? 'ស្លាកសម្គាល់'
          : template.label,
    color: template.color || '#d97706',
    ...(template.variant ? { variant: template.variant } : {})
  };
  if (template.type === 'desk') {
    const sc = template.seatCount || 2;
    base.seatCount = sc;
    base.seats = createDeskSeats(sc, [], (deskIndex - 1) * sc + 1);
  }
  return base;
}

/**
 * Generate a balanced, realistic Cambodian monastic classroom default layout for a given class,
 * pre-filling available students into crisp rows of 2-seat desks.
 */
export function createDefaultRoomLayout(gradeKey, studentsForClass = []) {
  const gKey = normalizeSeatingGradeKey(gradeKey);
  const meta = SEATING_CLASSES.find((c) => c.gradeKey === gKey) || SEATING_CLASSES[0];
  const studentList = Array.isArray(studentsForClass) ? studentsForClass : [];
  const totalStudents = studentList.length;

  // Pick comfortable room dimensions & grid based on class size
  const widthM = totalStudents > 24 ? 10 : 8;
  const heightM = totalStudents > 24 ? 7 : 6;
  const { canvasW, canvasH } = computeRoomCanvasMetrics(widthM, heightM);

  const items = [];

  // 1. Front wall (matching Illustrated Classroom Poster style):
  // Left: Wooden Classroom Door + Gray Trash Bin
  // Center: Prominent Green Blackboard with Wooden Frame & Chalk Tray
  // Right: Teacher Desk & Chair (+ Lotus Pot / Buddha Altar)
  items.push({
    id: makeSeatingItemId('door'),
    type: 'door',
    variant: 'front',
    x: 42,
    y: 12,
    w: 52,
    h: 74,
    rotation: 0,
    label: 'ទ្វារចេញ-ចូល',
    color: '#d9b07c'
  });

  items.push({
    id: makeSeatingItemId('trash'),
    type: 'trash',
    x: 114,
    y: 34,
    w: 44,
    h: 52,
    rotation: 0,
    label: 'ធុងសំរាម',
    color: '#94a3b8'
  });

  const boardW = Math.min(340, Math.round(canvasW * 0.37));
  items.push({
    id: makeSeatingItemId('whiteboard'),
    type: 'whiteboard',
    x: Math.round((canvasW - boardW) / 2 - 12),
    y: 16,
    w: boardW,
    h: 68,
    rotation: 0,
    label: 'ក្ដារខៀន',
    color: '#2d5a43'
  });

  items.push({
    id: makeSeatingItemId('teacher_desk'),
    type: 'teacher_desk',
    x: Math.round(canvasW - 196),
    y: 18,
    w: 150,
    h: 84,
    rotation: 0,
    label: 'តុគ្រូ',
    color: '#d5a86e'
  });

  items.push({
    id: makeSeatingItemId('altar'),
    type: 'altar',
    x: 170,
    y: 22,
    w: 98,
    h: 58,
    rotation: 0,
    label: 'អាសនៈព្រះ',
    color: '#c48a29'
  });

  // 2. Left & Right Wall Windows embedded cleanly flush on the double-lined wall border!
  items.push({
    id: makeSeatingItemId('window'),
    type: 'window',
    x: -9,
    y: Math.round(canvasH * 0.25),
    w: 22,
    h: 112,
    rotation: 0,
    label: 'បង្អួច',
    color: '#38bdf8'
  });
  items.push({
    id: makeSeatingItemId('window'),
    type: 'window',
    x: -9,
    y: Math.round(canvasH * 0.56),
    w: 22,
    h: 112,
    rotation: 0,
    label: 'បង្អួច',
    color: '#38bdf8'
  });
  items.push({
    id: makeSeatingItemId('window'),
    type: 'window',
    x: canvasW - 22 + 9,
    y: Math.round(canvasH * 0.28),
    w: 22,
    h: 112,
    rotation: 0,
    label: 'បង្អួច',
    color: '#38bdf8'
  });

  // 3. Back Corner Decor: Potted Lotus + Potted Green Plant + Bookshelf
  items.push({
    id: makeSeatingItemId('bookshelf'),
    type: 'bookshelf',
    x: 38,
    y: canvasH - 64,
    w: 102,
    h: 54,
    rotation: 0,
    label: 'ទូសៀវភៅ',
    color: '#c9975b'
  });
  items.push({
    id: makeSeatingItemId('flower'),
    type: 'flower',
    variant: 'lotus',
    x: canvasW - 84,
    y: canvasH - 68,
    w: 48,
    h: 56,
    rotation: 0,
    label: 'ផ្កាឈូក',
    color: '#db2777'
  });

  // 4. Student Desks Grid (2-seat illustrated wooden benches filling the full room width cleanly!)
  const seatCount = 2;
  const neededDesks = Math.max(9, Math.ceil(Math.max(totalStudents, 16) / seatCount));
  const cols = neededDesks > 12 ? 4 : 3;
  const rows = Math.max(3, Math.ceil(neededDesks / cols));

  const marginLeft = 40;
  const marginRight = 40;
  const topStart = 114;
  const bottomLimit = canvasH - 72;
  const availW = canvasW - marginLeft - marginRight;
  const availH = bottomLimit - topStart;

  const gapX = cols >= 4 ? 16 : 22;
  const gapY = rows >= 5 ? 10 : 14;
  const deskW = Math.min(340, Math.max(168, Math.floor((availW - gapX * (cols - 1)) / cols)));
  const deskH = Math.min(118, Math.max(68, Math.floor((availH - gapY * (rows - 1)) / rows)));
  const totalGridW = cols * deskW + (cols - 1) * gapX;
  const startX = Math.round(marginLeft + (availW - totalGridW) / 2);

  let stuIdx = 0;
  let deskNum = 1;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (deskNum > neededDesks && stuIdx >= totalStudents) break;
      const seats = [];
      for (let s = 0; s < seatCount; s += 1) {
        const stu = studentList[stuIdx] || null;
        stuIdx += 1;
        seats.push({
          seatNo: (deskNum - 1) * seatCount + s + 1,
          studentId: stu?.id || null,
          studentCode: stu?.studentId || '',
          studentName: stu?.name || '',
          photoUrl: stu?.photoUrl || ''
        });
      }
      items.push({
        id: makeSeatingItemId('desk'),
        type: 'desk',
        x: Math.round(startX + c * (deskW + gapX)),
        y: Math.round(topStart + r * (deskH + gapY)),
        w: deskW,
        h: deskH,
        rotation: 0,
        label: `តុទី ${toKhmerDigits(deskNum)}`,
        color: '#d8ae78',
        seatCount,
        seats
      });
      deskNum += 1;
    }
  }

  return {
    gradeKey: gKey,
    classLabel: meta.label,
    roomTitle: `ប្លង់អង្គុយសមណសិស្ស — ${meta.label}`,
    roomCode: meta.defaultRoomCode,
    teacherName: '',
    paperOrientation: 'landscape',
    widthM,
    heightM,
    roomStyle: 'classic',
    floorTheme: 'warm_tile',
    showGrid: true,
    snapToGrid: true,
    showPhotos: true,
    showStudentIds: true,
    showSeatNumbers: true,
    showDimensions: true,
    studentNameFont: 'kantumruy',
    studentNameSize: 'large',
    items
  };
}

/**
 * Analyze all student desks in a room:
 * Detects visual rows, columns (preserving sparse column positions), tight group bounding box,
 * estimated horizontal/vertical gaps, and occupied/total seat totals.
 */
export function analyzeDeskGrid(room) {
  if (!room || !Array.isArray(room.items)) {
    return {
      count: 0,
      numRows: 0,
      maxCols: 0,
      rowBuckets: [],
      bounds: null,
      gapX: 18,
      gapY: 12,
      totalSeats: 0,
      occupiedSeats: 0
    };
  }

  const desks = room.items.filter((it) => it && it.type === 'desk');
  if (desks.length === 0) {
    return {
      count: 0,
      numRows: 0,
      maxCols: 0,
      rowBuckets: [],
      bounds: null,
      gapX: 18,
      gapY: 12,
      totalSeats: 0,
      occupiedSeats: 0
    };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let totalSeats = 0;
  let occupiedSeats = 0;

  desks.forEach((d) => {
    const x = Number(d.x) || 0;
    const y = Number(d.y) || 0;
    const w = Number(d.w) || 180;
    const h = Number(d.h) || 78;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x + w > maxX) maxX = x + w;
    if (y + h > maxY) maxY = y + h;
    if (Array.isArray(d.seats)) {
      d.seats.forEach((s) => {
        totalSeats += 1;
        if (String(s?.studentName || '').trim()) occupiedSeats += 1;
      });
    }
  });

  // 1. Cluster existing desks into visual rows by vertical center
  const avgH = desks.reduce((sum, d) => sum + (Number(d.h) || 78), 0) / desks.length;
  const rowThreshold = Math.max(34, avgH * 0.52);
  const sortedByY = [...desks].sort((a, b) => (a.y + a.h / 2) - (b.y + b.h / 2));

  const rowBuckets = [];
  sortedByY.forEach((desk) => {
    const cy = desk.y + desk.h / 2;
    const lastBucket = rowBuckets[rowBuckets.length - 1];
    if (lastBucket && Math.abs(cy - lastBucket.centerY) <= rowThreshold) {
      lastBucket.desks.push(desk);
      lastBucket.centerY =
        lastBucket.desks.reduce((s, d) => s + d.y + d.h / 2, 0) / lastBucket.desks.length;
    } else {
      rowBuckets.push({ centerY: cy, desks: [desk] });
    }
  });

  rowBuckets.forEach((b) => {
    b.desks.sort((a, c) => (a.x + a.w / 2) - (c.x + c.w / 2));
  });

  const numRows = rowBuckets.length;
  const maxCols = Math.max(1, ...rowBuckets.map((b) => b.desks.length));

  // 2. Compute canonical column center anchors from fullest rows so sparse rows stay in their exact column
  const fullRows = rowBuckets.filter((b) => b.desks.length === maxCols);
  const colAnchors = Array.from({ length: maxCols }, (_, colIdx) => {
    if (fullRows.length > 0) {
      const sumCx = fullRows.reduce((s, b) => {
        const d = b.desks[colIdx];
        return s + (d.x + d.w / 2);
      }, 0);
      return sumCx / fullRows.length;
    }
    const span = Math.max(1, maxX - minX);
    return minX + ((colIdx + 0.5) / maxCols) * span;
  });

  rowBuckets.forEach((b) => {
    if (b.desks.length === maxCols) {
      b.colIndices = b.desks.map((_, idx) => idx);
      return;
    }
    const indices = [];
    let minColAllowed = 0;
    const len = b.desks.length;
    b.desks.forEach((d, idx) => {
      const cx = d.x + d.w / 2;
      const maxColAllowed = maxCols - (len - idx);
      let bestCol = minColAllowed;
      let bestDist = Infinity;
      for (let c = minColAllowed; c <= maxColAllowed; c += 1) {
        const dist = Math.abs(cx - colAnchors[c]);
        if (dist < bestDist) {
          bestDist = dist;
          bestCol = c;
        }
      }
      indices.push(bestCol);
      minColAllowed = bestCol + 1;
    });
    b.colIndices = indices;
  });

  // 3. Estimate current horizontal & vertical gaps for live UI sliders
  const xGaps = [];
  rowBuckets.forEach((b) => {
    for (let i = 0; i < b.desks.length - 1; i += 1) {
      if (b.colIndices[i + 1] - b.colIndices[i] === 1) {
        const g = b.desks[i + 1].x - (b.desks[i].x + b.desks[i].w);
        if (g >= 0 && g <= 120) xGaps.push(g);
      }
    }
  });
  const yGaps = [];
  for (let r = 0; r < rowBuckets.length - 1; r += 1) {
    const currBottom = Math.max(...rowBuckets[r].desks.map((d) => d.y + d.h));
    const nextTop = Math.min(...rowBuckets[r + 1].desks.map((d) => d.y));
    const g = nextTop - currBottom;
    if (g >= 0 && g <= 100) yGaps.push(g);
  }

  const defaultGapX = maxCols >= 4 ? 14 : 18;
  const defaultGapY = numRows >= 5 ? 9 : 12;
  const avgGapX =
    xGaps.length > 0 ? Math.round(xGaps.reduce((s, v) => s + v, 0) / xGaps.length) : defaultGapX;
  const avgGapY =
    yGaps.length > 0 ? Math.round(yGaps.reduce((s, v) => s + v, 0) / yGaps.length) : defaultGapY;

  return {
    count: desks.length,
    numRows,
    maxCols,
    rowBuckets,
    bounds: {
      x: Math.round(minX),
      y: Math.round(minY),
      w: Math.max(40, Math.round(maxX - minX)),
      h: Math.max(40, Math.round(maxY - minY))
    },
    gapX: Math.max(6, Math.min(48, avgGapX)),
    gapY: Math.max(4, Math.min(36, avgGapY)),
    totalSeats,
    occupiedSeats
  };
}

/**
 * 1-Click Smart Auto-Balance / Fit to Room:
 * Preserves EVERY existing desk's order, label, seat count, exact row × column grid, and student assignments,
 * and resizes + spreads all desks evenly to fill the full available classroom width & height
 * so zero paper space is wasted and student photos & names become BIG and crisp for A4 printing!
 */
export function autoBalanceDesksToRoom(room, options = {}) {
  if (!room || !Array.isArray(room.items)) return room;
  const ori = room.paperOrientation === 'portrait' ? 'portrait' : 'landscape';
  const { canvasW, canvasH } = computeRoomCanvasMetrics(ori, room.wallInsets);

  const nonDesks = room.items.filter((it) => it && it.type !== 'desk');
  const grid = analyzeDeskGrid(room);
  if (grid.count === 0) return room;

  const { rowBuckets, numRows, maxCols } = grid;

  // Measure clean margins respecting side/bottom windows (including flush wall-mounted windows!) & front fixtures
  const leftWindows = nonDesks.filter((it) => it.type === 'window' && it.x < 40 && it.h >= it.w);
  const rightWindows = nonDesks.filter((it) => it.type === 'window' && it.x + it.w > canvasW - 40 && it.h >= it.w);
  const bottomWindows = nonDesks.filter((it) => it.type === 'window' && it.y + it.h > canvasH - 40 && it.w > it.h);

  const leftWinInner = leftWindows.length > 0 ? Math.max(...leftWindows.map((it) => it.x + it.w)) : 0;
  const rightWinInner =
    rightWindows.length > 0 ? Math.max(...rightWindows.map((it) => canvasW - it.x)) : 0;
  const marginLeft = leftWindows.length > 0 ? Math.max(28, Math.round(leftWinInner + 12)) : 18;
  const marginRight = rightWindows.length > 0 ? Math.max(28, Math.round(rightWinInner + 12)) : 18;

  const frontBottoms = nonDesks
    .filter((it) => it.y < 140 && ['whiteboard', 'teacher_desk', 'altar', 'door', 'trash'].includes(it.type))
    .map((it) => it.y + it.h);
  const maxFrontBottom = frontBottoms.length > 0 ? Math.max(...frontBottoms) : 94;
  const topStart = Math.max(96, Math.min(134, Math.round(maxFrontBottom + 12)));

  // Reserve clean bottom space if a wide fixture or bottom-wall horizontal window sits along the bottom edge
  const bottomWideFixtures = nonDesks.filter(
    (it) => it.y > canvasH - 100 && it.type !== 'window' && it.type !== 'flower' && it.w >= 70
  );
  const bottomWinReserve = bottomWindows.length > 0 ? 28 : 18;
  const bottomReserve =
    bottomWideFixtures.length > 0
      ? Math.max(bottomWinReserve, Math.min(64, Math.max(...bottomWideFixtures.map((it) => canvasH - it.y)) + 8))
      : bottomWinReserve;
  const bottomLimit = canvasH - bottomReserve;

  const availW = Math.max(240, canvasW - marginLeft - marginRight);
  const availH = Math.max(220, bottomLimit - topStart);

  const defaultGapX = maxCols >= 4 ? 14 : 18;
  const defaultGapY = numRows >= 5 ? 9 : 12;
  const gapX =
    typeof options.gapX === 'number' && Number.isFinite(options.gapX)
      ? Math.max(4, Math.min(56, Math.round(options.gapX)))
      : defaultGapX;
  const gapY =
    typeof options.gapY === 'number' && Number.isFinite(options.gapY)
      ? Math.max(4, Math.min(44, Math.round(options.gapY)))
      : defaultGapY;

  // Generous max caps so 2, 3, 4, or 5 rows cleanly fill the entire classroom down to the bottom edge
  const maxDeskW = ori === 'portrait' ? 380 : 480;
  const maxDeskH = ori === 'portrait' ? 240 : 210;

  const deskW = Math.min(maxDeskW, Math.max(96, Math.floor((availW - gapX * (maxCols - 1)) / maxCols)));
  const deskH = Math.min(maxDeskH, Math.max(60, Math.floor((availH - gapY * (numRows - 1)) / numRows)));

  const totalGridW = maxCols * deskW + (maxCols - 1) * gapX;
  const totalGridH = numRows * deskH + (numRows - 1) * gapY;
  const startX = Math.round(marginLeft + Math.max(0, (availW - totalGridW) / 2));
  const startY = Math.round(topStart + Math.max(0, (availH - totalGridH) / 2));

  const repositionedDesks = [];
  rowBuckets.forEach((bucket, rIdx) => {
    bucket.desks.forEach((desk, idx) => {
      const colSlot = Array.isArray(bucket.colIndices) ? bucket.colIndices[idx] : idx;
      repositionedDesks.push({
        ...desk,
        rotation: 0,
        x: Math.round(startX + colSlot * (deskW + gapX)),
        y: Math.round(startY + rIdx * (deskH + gapY)),
        w: deskW,
        h: deskH
      });
    });
  });

  return {
    ...room,
    items: [...nonDesks, ...repositionedDesks]
  };
}

/**
 * Fit & evenly align a PARTIAL selection of desks (e.g. 1 column of 4 desks or 1 row of 2 desks)
 * cleanly inside their own selected bounding box — equal width, equal height, straight alignment,
 * and even spacing — WITHOUT moving or overlapping any unselected desks or fixtures!
 */
export function autoBalanceSelectedDesks(room, selectedDeskIds = [], options = {}) {
  if (!room || !Array.isArray(room.items) || !Array.isArray(selectedDeskIds) || selectedDeskIds.length < 2) {
    return room;
  }
  const idSet = new Set(selectedDeskIds);
  const selectedDesks = room.items.filter((it) => it && it.type === 'desk' && idSet.has(it.id));
  if (selectedDesks.length < 2) return room;

  const ori = room.paperOrientation === 'portrait' ? 'portrait' : 'landscape';
  const { canvasW, canvasH } = computeRoomCanvasMetrics(ori, room.wallInsets);
  const grid = analyzeDeskGrid({ items: selectedDesks });
  if (grid.count < 2 || !grid.bounds) return room;

  const { rowBuckets, numRows, maxCols } = grid;
  const srcBounds = options.anchorBounds && options.anchorBounds.w > 0 && options.anchorBounds.h > 0
    ? options.anchorBounds
    : grid.bounds;

  const boxX = Math.max(8, Math.min(canvasW - 84, Math.round(srcBounds.x)));
  const boxY = Math.max(8, Math.min(canvasH - 56, Math.round(srcBounds.y)));
  const boxW = Math.max(76, Math.min(canvasW - boxX - 8, Math.round(srcBounds.w)));
  const boxH = Math.max(48, Math.min(canvasH - boxY - 8, Math.round(srcBounds.h)));

  const defaultGapX = maxCols >= 4 ? 14 : 18;
  const defaultGapY = numRows >= 5 ? 9 : 12;
  const reqGapX =
    typeof options.gapX === 'number' && Number.isFinite(options.gapX)
      ? Math.max(4, Math.min(56, Math.round(options.gapX)))
      : defaultGapX;
  const reqGapY =
    typeof options.gapY === 'number' && Number.isFinite(options.gapY)
      ? Math.max(4, Math.min(44, Math.round(options.gapY)))
      : defaultGapY;

  const safeGapX =
    maxCols > 1
      ? Math.min(reqGapX, Math.max(4, Math.floor((boxW - 76 * maxCols) / (maxCols - 1))))
      : 0;
  const safeGapY =
    numRows > 1
      ? Math.min(reqGapY, Math.max(4, Math.floor((boxH - 48 * numRows) / (numRows - 1))))
      : 0;

  const deskW = Math.max(76, Math.floor((boxW - safeGapX * (maxCols - 1)) / maxCols));
  const deskH = Math.max(48, Math.floor((boxH - safeGapY * (numRows - 1)) / numRows));

  const totalGridW = maxCols * deskW + (maxCols - 1) * safeGapX;
  const totalGridH = numRows * deskH + (numRows - 1) * safeGapY;
  const startX = Math.round(boxX + Math.max(0, (boxW - totalGridW) / 2));
  const startY = Math.round(boxY + Math.max(0, (boxH - totalGridH) / 2));

  const updatedById = new Map();
  rowBuckets.forEach((bucket, rIdx) => {
    bucket.desks.forEach((desk, idx) => {
      const colSlot = Array.isArray(bucket.colIndices) ? bucket.colIndices[idx] : idx;
      updatedById.set(desk.id, {
        ...desk,
        rotation: 0,
        x: Math.round(startX + colSlot * (deskW + safeGapX)),
        y: Math.round(startY + rIdx * (deskH + safeGapY)),
        w: deskW,
        h: deskH
      });
    });
  });

  return {
    ...room,
    items: room.items.map((it) => (it && updatedById.has(it.id) ? updatedById.get(it.id) : it))
  };
}

/**
 * Switch a room cleanly between A4 Landscape and A4 Portrait,
 * repositioning perimeter fixtures proportionally and auto-balancing all student desks to fill the page!
 */
export function convertRoomOrientation(room, targetOrientation) {
  const nextOri = targetOrientation === 'portrait' ? 'portrait' : 'landscape';
  const prevOri = room?.paperOrientation === 'portrait' ? 'portrait' : 'landscape';
  if (!room || prevOri === nextOri) return room;

  const fromM = computeRoomCanvasMetrics(prevOri, room.wallInsets);
  const toM = computeRoomCanvasMetrics(nextOri, null);
  const rx = toM.canvasW / fromM.canvasW;
  const ry = toM.canvasH / fromM.canvasH;

  const scaledItems = (room.items || []).map((it) => {
    if (!it || it.type === 'desk') return it;
    if (it.type === 'whiteboard') {
      const nw = nextOri === 'portrait'
        ? Math.min(250, Math.max(200, Math.round(it.w * rx)))
        : Math.min(Math.round(toM.canvasW * 0.36), Math.max(240, Math.round(it.w * rx)));
      const nh = Math.max(48, Math.min(68, it.h));
      return {
        ...it,
        w: nw,
        h: nh,
        x: Math.round((toM.canvasW - nw) / 2),
        y: 12
      };
    }
    if (it.type === 'altar') {
      const nw = Math.min(it.w, nextOri === 'portrait' ? 88 : 112);
      const boardHalf = nextOri === 'portrait' ? 128 : 185;
      const minRightX = Math.round(toM.canvasW / 2 + boardHalf + 12);
      const onRightHalf = it.x + it.w / 2 >= fromM.canvasW / 2;
      const nx = onRightHalf
        ? Math.min(Math.max(minRightX, Math.round(it.x * rx)), Math.max(12, toM.canvasW - nw - 48))
        : Math.max(12, Math.min(Math.round(it.x * rx), Math.round(toM.canvasW / 2 - boardHalf - nw - 12)));
      return { ...it, w: nw, x: nx, y: Math.max(12, Math.min(it.y, 44)) };
    }
    if (it.type === 'window') {
      const overhang = getWallFlushOverhang(it);
      const isHoriz = it.w > it.h;
      if (isHoriz) {
        const onTop = it.y + it.h / 2 < fromM.canvasH * 0.25;
        const onBottom = it.y + it.h / 2 > fromM.canvasH * 0.75;
        const ny = onTop ? -overhang : onBottom ? toM.canvasH - it.h + overhang : Math.round(it.y * ry);
        const nx = Math.min(Math.max(12, Math.round(it.x * rx)), Math.max(12, toM.canvasW - it.w - 12));
        return { ...it, x: nx, y: ny };
      }
      const onRight = it.x + it.w / 2 > fromM.canvasW * 0.75;
      const onLeft = it.x + it.w / 2 < fromM.canvasW * 0.25;
      const nx = onLeft ? -overhang : onRight ? toM.canvasW - it.w + overhang : Math.round(it.x * rx);
      const ny = Math.min(Math.max(12, Math.round(it.y * ry)), Math.max(12, toM.canvasH - it.h - 12));
      return { ...it, x: nx, y: ny };
    }
    if (it.type === 'door') {
      const onRight = it.x + it.w / 2 > fromM.canvasW * 0.65;
      const onLeft = it.x + it.w / 2 < fromM.canvasW * 0.35;
      const nx = onLeft ? 4 : onRight ? Math.max(4, toM.canvasW - it.w - 4) : Math.round(it.x * rx);
      const ny = Math.min(Math.max(10, Math.round(it.y * ry)), Math.max(10, toM.canvasH - it.h - 10));
      return { ...it, x: nx, y: ny };
    }
    if (it.type === 'teacher_desk') {
      const nw = Math.min(Math.round(toM.canvasW * 0.22), Math.max(126, it.w));
      const nx = Math.min(Math.max(12, Math.round(it.x * rx)), Math.max(12, toM.canvasW - nw - 12));
      const ny = Math.min(Math.max(12, it.y), Math.max(12, toM.canvasH - it.h - 12));
      return { ...it, w: nw, x: nx, y: ny };
    }
    const nx = Math.min(Math.max(8, Math.round(it.x * rx)), Math.max(8, toM.canvasW - it.w - 8));
    const ny = Math.min(Math.max(8, Math.round(it.y * ry)), Math.max(8, toM.canvasH - it.h - 8));
    return { ...it, x: nx, y: ny };
  });

  return autoBalanceDesksToRoom({
    ...room,
    paperOrientation: nextOri,
    wallInsets: null,
    items: scaledItems
  });
}

/**
 * Rebuild ONLY student desks in an existing room (preserving teacher desk, whiteboard, flowers, doors, etc.)
 * using custom columns × rows × seatCount, expanding desks evenly to fill the full A4 width!
 */
export function generateDeskGridForRoom(
  room,
  { cols = 3, rows = 4, seatCount = 2, studentsForClass = [], autoFill = true } = {}
) {
  const safeCols = Math.max(1, Math.min(6, Number(cols) || 3));
  const safeRows = Math.max(1, Math.min(8, Number(rows) || 4));
  const safeSeats = Math.max(1, Math.min(3, Number(seatCount) || 2));
  const ori = room?.paperOrientation === 'portrait' ? 'portrait' : 'landscape';
  const { canvasW, canvasH } = computeRoomCanvasMetrics(ori, room?.wallInsets);

  // Keep all non-desk objects intact
  const keptNonDesks = (room?.items || []).filter((it) => it && it.type !== 'desk');

  const hasLeftWin = keptNonDesks.some((it) => it.type === 'window' && it.x < 40);
  const hasRightWin = keptNonDesks.some((it) => it.type === 'window' && it.x + it.w > canvasW - 40);
  const marginLeft = hasLeftWin ? 38 : 24;
  const marginRight = hasRightWin ? 38 : 24;
  const topStart = 110;
  const bottomLimit = canvasH - 24;
  const availW = Math.max(240, canvasW - marginLeft - marginRight);
  const availH = Math.max(220, bottomLimit - topStart);

  const gapX = safeCols >= 4 ? 14 : 20;
  const gapY = safeRows >= 5 ? 9 : 14;
  const maxDeskW = ori === 'portrait' ? 290 : 350;
  const maxDeskH = ori === 'portrait' ? 176 : 132;
  const deskW = Math.min(maxDeskW, Math.max(96, Math.floor((availW - gapX * (safeCols - 1)) / safeCols)));
  const deskH = Math.min(maxDeskH, Math.max(60, Math.floor((availH - gapY * (safeRows - 1)) / safeRows)));
  const totalGridW = safeCols * deskW + (safeCols - 1) * gapX;
  const totalGridH = safeRows * deskH + (safeRows - 1) * gapY;
  const startX = Math.round(marginLeft + Math.max(0, (availW - totalGridW) / 2));
  const startY = Math.round(topStart + Math.max(0, (availH - totalGridH) / 2));

  const newDesks = [];
  let stuIdx = 0;
  let deskNum = 1;
  for (let r = 0; r < safeRows; r += 1) {
    for (let c = 0; c < safeCols; c += 1) {
      const seats = [];
      for (let s = 0; s < safeSeats; s += 1) {
        const stu = autoFill ? (studentsForClass[stuIdx] || null) : null;
        stuIdx += 1;
        seats.push({
          seatNo: (deskNum - 1) * safeSeats + s + 1,
          studentId: stu?.id || null,
          studentCode: stu?.studentId || '',
          studentName: stu?.name || '',
          photoUrl: stu?.photoUrl || ''
        });
      }
      newDesks.push({
        id: makeSeatingItemId('desk'),
        type: 'desk',
        x: Math.round(startX + c * (deskW + gapX)),
        y: Math.round(startY + r * (deskH + gapY)),
        w: deskW,
        h: deskH,
        rotation: 0,
        label: `តុទី ${toKhmerDigits(deskNum)}`,
        color: '#d8ae78',
        seatCount: safeSeats,
        seats
      });
      deskNum += 1;
    }
  }

  return {
    ...room,
    items: [...keptNonDesks, ...newDesks]
  };
}

/**
 * Keep seated students' names & photos fresh from the latest Student Master List
 * (e.g., if Admin uploaded a student's 4x6 photo or fixed a typo in their name).
 */
export function hydrateRoomWithLatestStudents(room, studentsForClass = []) {
  if (!room || !Array.isArray(room.items)) return room;
  const byId = new Map();
  const byName = new Map();
  (studentsForClass || []).forEach((s) => {
    if (!s) return;
    if (s.id) byId.set(String(s.id), s);
    const nk = String(s.name || '').trim().replace(/\s+/g, '');
    if (nk) byName.set(nk, s);
  });

  const { canvasW, canvasH } = computeRoomCanvasMetrics(
    room?.paperOrientation === 'portrait' ? 'portrait' : 'landscape'
  );

  let changed = false;
  const nextItems = room.items.map((item) => {
    if (!item) return item;

    // Auto-polish v1 legacy doors (without explicit variant) cleanly into crisp wall-hugging swing doors
    if (item.type === 'door' && !item.variant && item.w <= 60 && item.h <= 66) {
      const onLeftWall = item.x <= 24;
      const onRightWall = item.x + item.w >= canvasW - 24;
      if (onLeftWall || onRightWall) {
        changed = true;
        return {
          ...item,
          variant: 'swing',
          rotation: onLeftWall ? 270 : 90,
          w: 58,
          h: 54,
          x: onLeftWall ? 2 : Math.max(0, canvasW - 60),
          y: Math.min(Math.max(12, item.y), Math.max(12, canvasH - 60))
        };
      }
      if (Number(item.rotation) === 90 || Number(item.rotation) === 270) {
        changed = true;
        return {
          ...item,
          variant: 'front',
          rotation: 0,
          w: 52,
          h: 74,
          x: Math.min(item.x, Math.max(0, canvasW - 58)),
          y: Math.min(Math.max(10, item.y), Math.max(10, canvasH - 80))
        };
      }
    }
    if (item.type === 'whiteboard' && item.h <= 30) {
      changed = true;
      return { ...item, h: 50, y: Math.max(12, item.y) };
    }
    if (item.type === 'teacher_desk' && item.h <= 62) {
      changed = true;
      const nh = 76;
      return { ...item, h: nh, y: Math.min(item.y, Math.max(10, canvasH - nh - 8)) };
    }
    if (item.type === 'bookshelf' && item.h <= 36) {
      changed = true;
      const nh = 48;
      return { ...item, h: nh, y: Math.min(item.y, Math.max(10, canvasH - nh - 8)) };
    }

    if (item.type !== 'desk' || !Array.isArray(item.seats)) return item;
    let deskChanged = false;
    const nextSeats = item.seats.map((seat) => {
      if (!seat || (!seat.studentId && !seat.studentName)) return seat;
      const match =
        (seat.studentId && byId.get(String(seat.studentId))) ||
        (seat.studentName && byName.get(String(seat.studentName).trim().replace(/\s+/g, ''))) ||
        null;
      if (!match) return seat;
      const nextId = match.id || seat.studentId;
      const nextCode = String(match.studentId || seat.studentCode || '').trim();
      const nextName = match.name || seat.studentName;
      const nextPhoto = match.photoUrl || seat.photoUrl || '';
      if (
        nextId !== seat.studentId ||
        nextCode !== String(seat.studentCode || '') ||
        nextName !== seat.studentName ||
        nextPhoto !== seat.photoUrl
      ) {
        deskChanged = true;
        return {
          ...seat,
          studentId: nextId,
          studentCode: nextCode,
          studentName: nextName,
          photoUrl: nextPhoto
        };
      }
      return seat;
    });
    if (deskChanged) {
      changed = true;
      return { ...item, seats: nextSeats };
    }
    return item;
  });

  return changed ? { ...room, items: nextItems } : room;
}

// =========================================================================
// Cloud Config (`classroom_seating_config_<year>`)
// =========================================================================
export function getDefaultSeatingConfig(year) {
  return {
    year: normalizeSeatingYear(year),
    isOpen: true,
    allowPublicEdit: false,
    pinCode: '',
    pinScope: 'edit', // 'edit' | 'all'
    updatedAt: null
  };
}

export async function fetchSeatingConfig(year) {
  const y = normalizeSeatingYear(year);
  let localFallback = getDefaultSeatingConfig(y);
  try {
    const raw = localStorage.getItem(`${LOCAL_SEATING_CFG_PREFIX}${y}`);
    if (raw) localFallback = { ...localFallback, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  if (!supabase) return localFallback;
  try {
    const { data, error } = await supabase
      .from('app_state')
      .select('data, updated_at')
      .eq('id', getSeatingConfigRowId(y))
      .maybeSingle();
    if (error || !data?.data) return localFallback;
    const merged = {
      ...getDefaultSeatingConfig(y),
      ...data.data,
      year: y,
      isOpen: data.data.isOpen !== false,
      allowPublicEdit: Boolean(data.data.allowPublicEdit),
      pinCode: String(data.data.pinCode || '').trim(),
      pinScope: data.data.pinScope === 'all' ? 'all' : 'edit',
      updatedAt: data.data.updatedAt || data.updated_at || null
    };
    try {
      localStorage.setItem(`${LOCAL_SEATING_CFG_PREFIX}${y}`, JSON.stringify(merged));
    } catch {
      // ignore
    }
    return merged;
  } catch {
    return localFallback;
  }
}

export async function saveSeatingConfig(year, patch = {}) {
  const y = normalizeSeatingYear(year);
  const current = await fetchSeatingConfig(y);
  const nextCfg = {
    ...current,
    ...patch,
    year: y,
    isOpen: patch.isOpen !== undefined ? Boolean(patch.isOpen) : current.isOpen !== false,
    allowPublicEdit:
      patch.allowPublicEdit !== undefined ? Boolean(patch.allowPublicEdit) : Boolean(current.allowPublicEdit),
    pinCode: patch.pinCode !== undefined ? String(patch.pinCode || '').trim() : String(current.pinCode || '').trim(),
    pinScope:
      patch.pinScope !== undefined
        ? (patch.pinScope === 'all' ? 'all' : 'edit')
        : (current.pinScope === 'all' ? 'all' : 'edit'),
    updatedAt: new Date().toISOString()
  };
  try {
    localStorage.setItem(`${LOCAL_SEATING_CFG_PREFIX}${y}`, JSON.stringify(nextCfg));
  } catch {
    // ignore
  }
  if (supabase) {
    const { error } = await supabase.from('app_state').upsert(
      {
        id: getSeatingConfigRowId(y),
        data: nextCfg,
        updated_at: nextCfg.updatedAt
      },
      { onConflict: 'id' }
    );
    if (error) {
      throw new Error(error.message || 'មិនអាចរក្សាទុកការកំណត់ Link ប្លង់អង្គុយទៅ Cloud បានទេ');
    }
  }
  return nextCfg;
}

// =========================================================================
// Cloud Seating Plan (`classroom_seating_plan_<year>`)
// =========================================================================
function broadcastSeatingPlan(payload) {
  if (typeof BroadcastChannel === 'undefined') return;
  try {
    const ch = new BroadcastChannel(SEATING_BROADCAST_CHANNEL);
    ch.postMessage(payload);
    ch.close();
  } catch {
    // ignore
  }
}

export async function fetchClassroomSeatingPlan(year) {
  const y = normalizeSeatingYear(year);
  let localPlan = null;
  try {
    const raw = localStorage.getItem(`${LOCAL_SEATING_PLAN_PREFIX}${y}`);
    if (raw) localPlan = JSON.parse(raw);
  } catch {
    // ignore
  }

  if (!supabase) return localPlan;
  try {
    const { data, error } = await supabase
      .from('app_state')
      .select('data, updated_at')
      .eq('id', getSeatingPlanRowId(y))
      .maybeSingle();
    if (!error && data?.data && typeof data.data === 'object') {
      const remotePlan = {
        ...data.data,
        year: y,
        updatedAt: data.data.updatedAt || data.updated_at || null
      };
      const localTs = Date.parse(localPlan?.updatedAt || '') || 0;
      const remoteTs = Date.parse(remotePlan?.updatedAt || '') || 0;
      if (!localPlan || remoteTs >= localTs) {
        try {
          localStorage.setItem(`${LOCAL_SEATING_PLAN_PREFIX}${y}`, JSON.stringify(remotePlan));
        } catch {
          // ignore
        }
        return remotePlan;
      }
    }
  } catch {
    // fallback to local
  }
  return localPlan;
}

export async function saveClassroomSeatingPlan(year, planData, { updatedBy = 'admin' } = {}) {
  const y = normalizeSeatingYear(year);
  const nowIso = new Date().toISOString();
  const payload = {
    year: y,
    rooms: planData?.rooms || {},
    updatedBy,
    updatedAt: nowIso
  };
  try {
    localStorage.setItem(`${LOCAL_SEATING_PLAN_PREFIX}${y}`, JSON.stringify(payload));
  } catch {
    // ignore
  }
  broadcastSeatingPlan({ type: 'plan_updated', year: y, plan: payload });

  if (supabase) {
    const { error } = await supabase.from('app_state').upsert(
      {
        id: getSeatingPlanRowId(y),
        data: payload,
        updated_at: nowIso
      },
      { onConflict: 'id' }
    );
    if (error) {
      throw new Error(error.message || 'មិនអាចរក្សាទុកប្លង់អង្គុយទៅ Cloud បានទេ');
    }
  }
  return payload;
}

export function subscribeToClassroomSeatingPlan(year, onPlanChange) {
  const y = normalizeSeatingYear(year);
  const cleanups = [];

  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const ch = new BroadcastChannel(SEATING_BROADCAST_CHANNEL);
      ch.onmessage = (ev) => {
        if (ev?.data?.type === 'plan_updated' && ev.data.year === y && ev.data.plan) {
          onPlanChange?.(ev.data.plan);
        }
      };
      cleanups.push(() => ch.close());
    } catch {
      // ignore
    }
  }

  if (supabase) {
    const rowId = getSeatingPlanRowId(y);
    const channel = supabase
      .channel(`seating-plan-${y}-${Math.random().toString(36).slice(2, 7)}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'app_state', filter: `id=eq.${rowId}` },
        (payload) => {
          const rec = payload?.new?.data;
          if (rec && typeof rec === 'object') {
            const merged = {
              ...rec,
              year: y,
              updatedAt: rec.updatedAt || payload?.new?.updated_at || new Date().toISOString()
            };
            try {
              localStorage.setItem(`${LOCAL_SEATING_PLAN_PREFIX}${y}`, JSON.stringify(merged));
            } catch {
              // ignore
            }
            onPlanChange?.(merged);
          }
        }
      )
      .subscribe();
    cleanups.push(() => {
      try {
        supabase.removeChannel(channel);
      } catch {
        // ignore
      }
    });
  }

  return () => {
    cleanups.forEach((fn) => fn());
  };
}

// =========================================================================
// Public-Safe Student Roster Directory (`classroom_seating_students_<year>`)
// =========================================================================
export function groupStudentsByGradeKey(students = []) {
  const buckets = { k: [], g1: [], g2: [], g3: [] };
  (students || []).forEach((s) => {
    if (!s || !String(s.name || '').trim()) return;
    const gKey = s.gradeKey && buckets[s.gradeKey]
      ? s.gradeKey
      : normalizeSeatingGradeKey(s.grade || s.currentGradeKey);
    buckets[gKey].push({
      id: String(s.id || s.profileId || `std_${gKey}_${buckets[gKey].length + 1}`),
      studentId: String(s.studentId || '').trim(),
      name: String(s.name || '').trim(),
      gradeKey: gKey,
      grade: SEATING_CLASSES.find((c) => c.gradeKey === gKey)?.masterGrade || 'មត្តេយ្យ',
      officialGender: String(s.officialGender || s.gender || 'បព្វជិត').trim(),
      photoUrl: String(s.photoUrl || '').trim()
    });
  });
  return buckets;
}

export async function publishSeatingStudentRoster(year, students = []) {
  const y = normalizeSeatingYear(year);
  const minimal = (students || [])
    .filter((s) => s && String(s.name || '').trim())
    .map((s) => {
      const gKey = s.gradeKey || normalizeSeatingGradeKey(s.grade);
      return {
        id: String(s.id || ''),
        studentId: String(s.studentId || '').trim(),
        name: String(s.name || '').trim(),
        gradeKey: gKey,
        grade: normalizeStudentGrade(s.grade) || 'មត្តេយ្យ',
        officialGender: String(s.officialGender || s.gender || 'បព្វជិត').trim(),
        photoUrl: String(s.photoUrl || '').trim()
      };
    });

  if (minimal.length === 0) return null;
  const payload = {
    year: y,
    updatedAt: new Date().toISOString(),
    students: minimal
  };
  try {
    localStorage.setItem(`${LOCAL_SEATING_STUDENTS_PREFIX}${y}`, JSON.stringify(payload));
  } catch {
    // ignore
  }
  if (supabase) {
    try {
      await supabase.from('app_state').upsert(
        {
          id: getSeatingStudentsRowId(y),
          data: payload,
          updated_at: payload.updatedAt
        },
        { onConflict: 'id' }
      );
    } catch {
      // non-blocking
    }
  }
  return payload;
}

export async function fetchSeatingStudentRoster(year) {
  const y = normalizeSeatingYear(year);
  let localList = [];
  try {
    const raw = localStorage.getItem(`${LOCAL_SEATING_STUDENTS_PREFIX}${y}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed?.students)) localList = parsed.students;
    }
  } catch {
    // ignore
  }

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('app_state')
        .select('data')
        .eq('id', getSeatingStudentsRowId(y))
        .maybeSingle();
      if (!error && Array.isArray(data?.data?.students) && data.data.students.length > 0) {
        try {
          localStorage.setItem(`${LOCAL_SEATING_STUDENTS_PREFIX}${y}`, JSON.stringify(data.data));
        } catch {
          // ignore
        }
        return data.data.students;
      }
    } catch {
      // fallback below
    }
  }

  if (localList.length > 0) return localList;

  // Secondary fallback: returning student directory published by Online Enroll
  try {
    const enrollDir = await fetchReturningStudentDirectory(y);
    if (Array.isArray(enrollDir) && enrollDir.length > 0) {
      return enrollDir.map((r) => ({
        id: r.profileId || r.id || `dir_${r.name}`,
        studentId: r.studentId || '',
        name: r.name || '',
        gradeKey: normalizeSeatingGradeKey(r.currentGradeKey),
        grade: SEATING_CLASSES.find((c) => c.gradeKey === r.currentGradeKey)?.masterGrade || 'មត្តេយ្យ',
        officialGender: r.gender || 'បព្វជិត',
        photoUrl: r.photoUrl || ''
      }));
    }
  } catch {
    // ignore
  }

  // Final fallback: 2026 baseline seed so public page never looks empty on first visit
  const seed = [];
  ['k', 'g1', 'g2', 'g3'].forEach((gKey) => {
    (INITIAL_STUDENT_PROFILES_2026[gKey] || []).forEach((r) => {
      seed.push({
        id: r.id || `seed_${gKey}_${r.name}`,
        studentId: r.studentId || '',
        name: r.name || '',
        gradeKey: gKey,
        grade: SEATING_CLASSES.find((c) => c.gradeKey === gKey)?.masterGrade || 'មត្តេយ្យ',
        officialGender: r.gender || 'បព្វជិត',
        photoUrl: r.photoUrl || ''
      });
    });
  });
  return seed;
}
