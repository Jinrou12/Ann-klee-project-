// Merged 32 Curated Classroom Floor Tile Patterns × 12 Color Palettes (Covers all 78 user-selected tiles!)
// 100% Pure CSS (linear-gradient / repeating-linear-gradient / radial-gradient)
// Guaranteed 1:1 parity across Screen, html2canvas PNG, jsPDF A4, and @media print.

export const FLOOR_TILE_GROUPS = [
  { id: 'all', label: 'ទាំងអស់' },
  { id: 'tile', label: 'ការ៉ូ & ពេជ្រ' },
  { id: 'wood_stone', label: 'ឈើ & ថ្មម៉ាប' },
  { id: 'khmer_brick', label: 'ខ្មែរ & ឥដ្ឋ' },
  { id: 'craft_nature', label: 'សិល្បៈ & ធម្មជាតិ' }
];

export const FLOOR_TILE_COLORS = [
  {
    id: 'ivory',
    label: 'ក្រែមភ្លុក',
    swatch: '#f6eedd',
    bg: '#faf7f0',
    line: 'rgba(139, 105, 66, 0.22)',
    lineStrong: 'rgba(139, 105, 66, 0.3)',
    lineSoft: 'rgba(139, 105, 66, 0.09)',
    accent: 'rgba(180, 118, 42, 0.34)',
    checkerAlt: '#f1e7d2',
    sunTint: 'rgba(254, 249, 195, 0.44)',
    washAlt: 'rgba(187, 247, 208, 0.22)',
    dark: false
  },
  {
    id: 'white',
    label: 'សស្អាត',
    swatch: '#ffffff',
    bg: '#ffffff',
    line: 'rgba(100, 116, 139, 0.2)',
    lineStrong: 'rgba(71, 85, 105, 0.28)',
    lineSoft: 'rgba(100, 116, 139, 0.08)',
    accent: 'rgba(71, 85, 105, 0.3)',
    checkerAlt: '#f1f5f9',
    sunTint: 'rgba(254, 249, 195, 0.34)',
    washAlt: 'rgba(224, 242, 254, 0.28)',
    dark: false
  },
  {
    id: 'warm_gold',
    label: 'មាសកក់ក្ដៅ',
    swatch: '#f5deb3',
    bg: '#fdf6e4',
    line: 'rgba(180, 102, 18, 0.23)',
    lineStrong: 'rgba(161, 84, 12, 0.32)',
    lineSoft: 'rgba(180, 102, 18, 0.09)',
    accent: 'rgba(217, 138, 12, 0.36)',
    checkerAlt: '#f7e6c0',
    sunTint: 'rgba(253, 224, 71, 0.34)',
    washAlt: 'rgba(254, 215, 170, 0.26)',
    dark: false
  },
  {
    id: 'mint',
    label: 'បៃតងស្រទន់',
    swatch: '#d6f5e3',
    bg: '#f0faf4',
    line: 'rgba(21, 128, 61, 0.2)',
    lineStrong: 'rgba(15, 118, 56, 0.28)',
    lineSoft: 'rgba(21, 128, 61, 0.08)',
    accent: 'rgba(16, 163, 92, 0.3)',
    checkerAlt: '#e0f4e8',
    sunTint: 'rgba(187, 247, 208, 0.36)',
    washAlt: 'rgba(254, 249, 195, 0.28)',
    dark: false
  },
  {
    id: 'bamboo',
    label: 'បៃតងឫស្សី',
    swatch: '#dff5c8',
    bg: '#f3fae9',
    line: 'rgba(77, 124, 15, 0.22)',
    lineStrong: 'rgba(63, 98, 18, 0.3)',
    lineSoft: 'rgba(77, 124, 15, 0.09)',
    accent: 'rgba(101, 163, 13, 0.32)',
    checkerAlt: '#e6f5d2',
    sunTint: 'rgba(217, 249, 157, 0.38)',
    washAlt: 'rgba(254, 243, 199, 0.26)',
    dark: false
  },
  {
    id: 'sky',
    label: 'ខៀវមេឃ',
    swatch: '#d4ecff',
    bg: '#f0f7ff',
    line: 'rgba(37, 99, 235, 0.19)',
    lineStrong: 'rgba(29, 78, 216, 0.27)',
    lineSoft: 'rgba(37, 99, 235, 0.08)',
    accent: 'rgba(14, 132, 212, 0.3)',
    checkerAlt: '#e0efff',
    sunTint: 'rgba(186, 230, 253, 0.4)',
    washAlt: 'rgba(224, 242, 254, 0.32)',
    dark: false
  },
  {
    id: 'terracotta',
    label: 'ក្រហមដុត-អង្គរ',
    swatch: '#f2d4c4',
    bg: '#f8ece4',
    line: 'rgba(154, 52, 18, 0.22)',
    lineStrong: 'rgba(124, 45, 18, 0.3)',
    lineSoft: 'rgba(154, 52, 18, 0.09)',
    accent: 'rgba(180, 62, 24, 0.32)',
    checkerAlt: '#f0dccf',
    sunTint: 'rgba(254, 215, 170, 0.38)',
    washAlt: 'rgba(253, 230, 138, 0.22)',
    dark: false
  },
  {
    id: 'blush',
    label: 'ផ្កាឈូកស្រាល',
    swatch: '#fbdce8',
    bg: '#fdf2f6',
    line: 'rgba(190, 24, 93, 0.17)',
    lineStrong: 'rgba(157, 23, 77, 0.25)',
    lineSoft: 'rgba(190, 24, 93, 0.07)',
    accent: 'rgba(219, 39, 119, 0.26)',
    checkerAlt: '#f9e3ec',
    sunTint: 'rgba(251, 207, 232, 0.34)',
    washAlt: 'rgba(254, 243, 199, 0.26)',
    dark: false
  },
  {
    id: 'lavender',
    label: 'ស្វាយឡាវេនឌ័រ',
    swatch: '#e5ddff',
    bg: '#f5f3ff',
    line: 'rgba(109, 40, 217, 0.18)',
    lineStrong: 'rgba(91, 33, 182, 0.26)',
    lineSoft: 'rgba(109, 40, 217, 0.07)',
    accent: 'rgba(124, 58, 237, 0.28)',
    checkerAlt: '#ebe6ff',
    sunTint: 'rgba(221, 214, 254, 0.36)',
    washAlt: 'rgba(224, 242, 254, 0.28)',
    dark: false
  },
  {
    id: 'slate',
    label: 'ប្រផេះទំនើប',
    swatch: '#dce3ec',
    bg: '#f1f5f9',
    line: 'rgba(71, 85, 105, 0.22)',
    lineStrong: 'rgba(51, 65, 85, 0.3)',
    lineSoft: 'rgba(71, 85, 105, 0.08)',
    accent: 'rgba(71, 85, 105, 0.3)',
    checkerAlt: '#e4eaf1',
    sunTint: 'rgba(226, 232, 240, 0.44)',
    washAlt: 'rgba(203, 213, 225, 0.26)',
    dark: false
  },
  {
    id: 'kraft',
    label: 'ត្នោតឈើ-ស្នោ',
    swatch: '#dfc296',
    bg: '#eedcc0',
    line: 'rgba(120, 72, 28, 0.25)',
    lineStrong: 'rgba(92, 51, 18, 0.34)',
    lineSoft: 'rgba(120, 72, 28, 0.1)',
    accent: 'rgba(146, 84, 26, 0.34)',
    checkerAlt: '#e4cca8',
    sunTint: 'rgba(253, 230, 138, 0.32)',
    washAlt: 'rgba(217, 179, 122, 0.24)',
    dark: false
  },
  {
    id: 'blueprint',
    label: 'ខៀវវិស្វករ (Dark)',
    swatch: '#1e3a8a',
    bg: '#1e3a8a',
    line: 'rgba(191, 219, 254, 0.28)',
    lineStrong: 'rgba(219, 234, 254, 0.38)',
    lineSoft: 'rgba(191, 219, 254, 0.11)',
    accent: 'rgba(147, 197, 253, 0.4)',
    checkerAlt: '#172e6e',
    sunTint: 'rgba(147, 197, 253, 0.18)',
    washAlt: 'rgba(96, 165, 250, 0.14)',
    dark: true
  }
];

export const FLOOR_TILE_PATTERNS = [
  { id: 'auto', group: 'tile', label: 'តាមម៉ូតដើម (ស្វ័យប្រវត្តិ)', sub: 'ប្រើផ្ទៃដើមរបស់ម៉ូតប្លង់' },
  // ការ៉ូ & ពេជ្រ
  { id: 'clean', group: 'tile', label: 'ផ្ទៃរលោងគ្មានការ៉ូ', sub: 'លុបក្រឡា (#91–#98)' },
  { id: 'square', group: 'tile', label: 'ការ៉ូការ៉េសាលារៀន', sub: 'ក្រឡាការ៉េ 28px (#01/#63)' },
  { id: 'square_fine', group: 'tile', label: 'ការ៉ូតូចម៉ដ្ឋ 18px', sub: 'ក្រឡាញឹកម៉ដ្ឋ (#06)' },
  { id: 'checker', group: 'tile', label: 'ការ៉ូឆ្លាស់ពណ៌ (Checker)', sub: 'ឆ្លាស់ស្រាល (#07–#08)' },
  { id: 'square_sun', group: 'tile', label: 'ការ៉ូការ៉េពន្លឺថ្ងៃចាំង', sub: 'ការ៉ូ + ពន្លឺ (#10/#85)' },
  { id: 'diamond', group: 'tile', label: 'ការ៉ូពេជ្រ-បញ្ឆិត ៤៥°', sub: 'បែបសាលាវត្ត (#11–#16)' },
  { id: 'diamond_dot', group: 'tile', label: 'ការ៉ូពេជ្រចំណុចផ្កាជ្រុង', sub: 'ចំណុចជ្រុងបុរាណ (#17)' },
  { id: 'harlequin', group: 'tile', label: 'ការ៉ូពេជ្រឆ្លាស់ពីរពណ៌', sub: 'Harlequin ទន់ (#18–#20)' },
  // ឈើ & ថ្មម៉ាប
  { id: 'wood_plank', group: 'wood_stone', label: 'ក្ដារឈើរៀបជួរ', sub: 'ឈើ/ឫស្សី (#22/#29)' },
  { id: 'herringbone', group: 'wood_stone', label: 'ឈើប៉ាកេជួរត្រី', sub: 'Herringbone (#25)' },
  { id: 'wood_sun', group: 'wood_stone', label: 'ក្ដារឈើពន្លឺថ្ងៃ (Anime)', sub: 'ឈើ + ពន្លឺបង្អួច (#28)' },
  { id: 'marble', group: 'wood_stone', label: 'ថ្មម៉ាបសរសៃប្រណីត', sub: 'សរសៃម៉ាប (#31–#34)' },
  { id: 'granite', group: 'wood_stone', label: 'ថ្មក្រានីត / ថ្មភក់ / Loft', sub: 'គ្រាប់ថ្មម៉ដ្ឋ (#35/#38/#39)' },
  { id: 'terrazzo', group: 'wood_stone', label: 'ថ្ម Terrazzo គ្រាប់ចម្រុះ', sub: 'គ្រាប់ថ្មសិល្បៈ (#36–#37)' },
  // ខ្មែរ & ឥដ្ឋ & វិស្វករ
  { id: 'lotus_tile', group: 'khmer_brick', label: 'ការ៉ូផ្កាចន្ទន៍សាលាវត្ត', sub: 'ផ្កាជ្រុងបុរាណ (#41–#44/#49)' },
  { id: 'krama', group: 'khmer_brick', label: 'ការ៉ូក្រមាខ្មែរ', sub: 'ក្រឡាក្រមាទន់ (#45–#46)' },
  { id: 'silk_hol', group: 'khmer_brick', label: 'ការ៉ូហូលផាមួងសូត្រ', sub: 'ត្បាញសូត្រ (#47)' },
  { id: 'temple_frame', group: 'khmer_brick', label: 'ការ៉ូក្បាច់ស៊ុមប្រាសាទ', sub: 'ក្រឡាភ្លោះអង្គរ (#50)' },
  { id: 'brick', group: 'khmer_brick', label: 'ឥដ្ឋរៀបដេញជួរ (Brick)', sub: 'Subway / ឥដ្ឋដុត (#51–#56)' },
  { id: 'laterite', group: 'khmer_brick', label: 'ឥដ្ឋថ្មបាយក្រៀមបុរាណ', sub: 'ថ្មបាយក្រៀម (#57)' },
  { id: 'cad_grid', group: 'khmer_brick', label: 'ក្រឡាវិស្វករ AutoCAD', sub: 'Major+Minor (#61–#67)' },
  // សិល្បៈ & ធម្មជាតិ
  { id: 'dots', group: 'craft_nature', label: 'ចំណុចមូលស្រទន់ (Polka)', sub: 'ចំណុចស្អាត (#71–#76/#83/#89)' },
  { id: 'crosshair', group: 'craft_nature', label: 'ចំណុចសញ្ញាបូក (+) ទំនើប', sub: 'Crosshair Minimal (#75)' },
  { id: 'watercolor', group: 'craft_nature', label: 'ក្រដាសពណ៌ទឹកស្រទន់', sub: 'Watercolor (#77)' },
  { id: 'kraft', group: 'craft_nature', label: 'ក្រដាស Kraft បុរាណ', sub: 'សាច់ក្រដាស (#78)' },
  { id: 'cork', group: 'craft_nature', label: 'ក្ដារស្នោ Corkboard', sub: 'សាច់ក្ដារស្នោ (#79)' },
  { id: 'linen', group: 'craft_nature', label: 'ក្រណាត់ Linen ត្បាញស្ដើង', sub: 'ក្រណាត់លោង (#80)' },
  { id: 'reed_mat', group: 'craft_nature', label: 'កន្ទេលកក់ត្បាញខ្មែរ', sub: 'ត្បាញកក់ជនបទ (#81)' },
  { id: 'bamboo_mat', group: 'craft_nature', label: 'កន្ទេលឫស្សីត្បាញបញ្ឆិត', sub: 'ឫស្សីត្បាញ (#82)' },
  { id: 'rice_stripes', group: 'craft_nature', label: 'ឆ្នូតវាលស្រែ / រលកទឹក', sub: 'ឆ្នូតស្រាល (#84/#87)' },
  { id: 'temple_sand', group: 'craft_nature', label: 'ដីខ្សាច់មាសវត្តអារាម', sub: 'រលកខ្សាច់ (#86)' },
  { id: 'sunbeams', group: 'craft_nature', label: 'ពន្លឺថ្ងៃព្រឹក / មេឃពពក', sub: 'ពន្លឺព្រឹកស្រទន់ (#88/#90)' }
];

export function getFloorTilePattern(patternId) {
  return FLOOR_TILE_PATTERNS.find((p) => p.id === patternId) || FLOOR_TILE_PATTERNS[0];
}

export function getFloorTileColor(colorId) {
  return FLOOR_TILE_COLORS.find((c) => c.id === colorId) || FLOOR_TILE_COLORS[0];
}

/**
 * Generates crisp, 100% html2canvas-safe & @media print-safe inline CSS background properties
 * for ANY of the 32 merged floor tile patterns in ANY of the 12 colors.
 */
export function buildFloorTileStyle(patternId, colorId = 'ivory', { stepX = 28, stepY = 28 } = {}) {
  const c = getFloorTileColor(colorId);
  const bg = c.bg;
  const line = c.line;
  const lineStrong = c.lineStrong;
  const lineSoft = c.lineSoft;
  const accent = c.accent;

  switch (patternId) {
    case 'clean':
      return {
        backgroundColor: bg,
        backgroundImage: 'none',
        backgroundSize: 'auto',
        backgroundPosition: '0 0'
      };
    case 'square':
      return {
        backgroundColor: bg,
        backgroundImage: `linear-gradient(to right, ${line} 1px, transparent 1px), linear-gradient(to bottom, ${line} 1px, transparent 1px)`,
        backgroundSize: `${stepX}px ${stepY}px`,
        backgroundPosition: '-5px -5px'
      };
    case 'square_fine':
      return {
        backgroundColor: bg,
        backgroundImage: `linear-gradient(to right, ${line} 1px, transparent 1px), linear-gradient(to bottom, ${line} 1px, transparent 1px)`,
        backgroundSize: '18px 18px',
        backgroundPosition: '-2px -2px'
      };
    case 'checker':
      return {
        backgroundColor: bg,
        backgroundImage: `linear-gradient(45deg, ${c.checkerAlt} 25%, transparent 25%), linear-gradient(-45deg, ${c.checkerAlt} 25%, transparent 25%), linear-gradient(45deg, transparent 75%, ${c.checkerAlt} 75%), linear-gradient(-45deg, transparent 75%, ${c.checkerAlt} 75%)`,
        backgroundSize: '52px 52px',
        backgroundPosition: '0 0, 0 26px, 26px -26px, -26px 0'
      };
    case 'square_sun':
      return {
        backgroundColor: bg,
        backgroundImage: `linear-gradient(115deg, ${c.sunTint} 0%, rgba(255,255,255,0) 58%), linear-gradient(to right, ${line} 1px, transparent 1px), linear-gradient(to bottom, ${line} 1px, transparent 1px)`,
        backgroundSize: `100% 100%, ${stepX}px ${stepY}px, ${stepX}px ${stepY}px`,
        backgroundPosition: '0 0, -5px -5px, -5px -5px'
      };
    case 'diamond':
      return {
        backgroundColor: bg,
        backgroundImage: `repeating-linear-gradient(45deg, ${line} 0px, ${line} 1px, transparent 1px, transparent 26px), repeating-linear-gradient(-45deg, ${line} 0px, ${line} 1px, transparent 1px, transparent 26px)`,
        backgroundSize: 'auto',
        backgroundPosition: '0 0'
      };
    case 'diamond_dot':
      return {
        backgroundColor: bg,
        backgroundImage: `radial-gradient(${accent} 2.2px, transparent 2.6px), repeating-linear-gradient(45deg, ${line} 0px, ${line} 1px, transparent 1px, transparent 26px), repeating-linear-gradient(-45deg, ${line} 0px, ${line} 1px, transparent 1px, transparent 26px)`,
        backgroundSize: '36.8px 36.8px, auto, auto',
        backgroundPosition: '0 0'
      };
    case 'harlequin':
      return {
        backgroundColor: bg,
        backgroundImage: `linear-gradient(135deg, ${c.checkerAlt} 25%, transparent 25%), linear-gradient(225deg, ${c.checkerAlt} 25%, transparent 25%), linear-gradient(45deg, ${c.checkerAlt} 25%, transparent 25%), linear-gradient(315deg, ${c.checkerAlt} 25%, transparent 25%)`,
        backgroundSize: '34px 34px',
        backgroundPosition: '17px 0, 17px 0, 0 0, 0 0'
      };
    case 'wood_plank':
      return {
        backgroundColor: bg,
        backgroundImage: `repeating-linear-gradient(0deg, ${line} 0px, ${line} 1.4px, transparent 1.4px, transparent 24px), repeating-linear-gradient(0deg, ${lineSoft} 0px, ${lineSoft} 5px, transparent 5px, transparent 48px), repeating-linear-gradient(90deg, ${line} 0px, ${line} 1px, transparent 1px, transparent 108px)`,
        backgroundSize: 'auto',
        backgroundPosition: '0 0'
      };
    case 'herringbone':
      return {
        backgroundColor: bg,
        backgroundImage: `repeating-linear-gradient(135deg, ${line} 0px, ${line} 1px, transparent 1px, transparent 16px), repeating-linear-gradient(45deg, ${lineSoft} 0px, ${lineSoft} 8px, transparent 8px, transparent 32px)`,
        backgroundSize: '32px 32px',
        backgroundPosition: '0 0'
      };
    case 'wood_sun':
      return {
        backgroundColor: bg,
        backgroundImage: `repeating-linear-gradient(118deg, ${c.sunTint} 0px, ${c.sunTint} 42px, transparent 42px, transparent 118px), repeating-linear-gradient(0deg, ${line} 0px, ${line} 1.3px, transparent 1.3px, transparent 22px)`,
        backgroundSize: 'auto',
        backgroundPosition: '0 0'
      };
    case 'marble':
      return {
        backgroundColor: bg,
        backgroundImage: `linear-gradient(128deg, transparent 24%, ${line} 26%, transparent 29%, transparent 68%, ${lineSoft} 70%, transparent 74%), linear-gradient(to right, ${lineSoft} 1px, transparent 1px), linear-gradient(to bottom, ${lineSoft} 1px, transparent 1px)`,
        backgroundSize: '170px 135px, 46px 46px, 46px 46px',
        backgroundPosition: '0 0'
      };
    case 'granite':
      return {
        backgroundColor: bg,
        backgroundImage: `radial-gradient(${line} 1px, transparent 1px), radial-gradient(${lineSoft} 1.3px, transparent 1.3px), linear-gradient(to right, ${lineSoft} 1px, transparent 1px), linear-gradient(to bottom, ${lineSoft} 1px, transparent 1px)`,
        backgroundSize: '14px 14px, 21px 21px, 48px 48px, 48px 48px',
        backgroundPosition: '0 0, 7px 9px, 0 0, 0 0'
      };
    case 'terrazzo':
      return {
        backgroundColor: bg,
        backgroundImage: `radial-gradient(rgba(234,88,12,0.26) 2.2px, transparent 2.6px), radial-gradient(rgba(16,185,129,0.24) 2px, transparent 2.4px), radial-gradient(rgba(59,130,246,0.24) 1.8px, transparent 2.2px), radial-gradient(${accent} 2.4px, transparent 2.8px)`,
        backgroundSize: '38px 38px, 44px 44px, 32px 32px, 50px 50px',
        backgroundPosition: '4px 6px, 20px 18px, 12px 26px, 28px 8px'
      };
    case 'lotus_tile':
      return {
        backgroundColor: bg,
        backgroundImage: `radial-gradient(circle at 50% 50%, ${accent} 3px, transparent 3.5px), radial-gradient(circle at 0 0, ${accent} 3px, transparent 3.5px), radial-gradient(circle at 100% 0, ${accent} 3px, transparent 3.5px), radial-gradient(circle at 0 100%, ${accent} 3px, transparent 3.5px), radial-gradient(circle at 100% 100%, ${accent} 3px, transparent 3.5px), linear-gradient(to right, ${line} 1px, transparent 1px), linear-gradient(to bottom, ${line} 1px, transparent 1px)`,
        backgroundSize: '34px 34px',
        backgroundPosition: '0 0'
      };
    case 'krama':
      return {
        backgroundColor: bg,
        backgroundImage: `repeating-linear-gradient(0deg, ${lineSoft} 0px, ${lineSoft} 10px, transparent 10px, transparent 22px), repeating-linear-gradient(90deg, ${lineSoft} 0px, ${lineSoft} 10px, transparent 10px, transparent 22px)`,
        backgroundSize: 'auto',
        backgroundPosition: '0 0'
      };
    case 'silk_hol':
      return {
        backgroundColor: bg,
        backgroundImage: `repeating-linear-gradient(45deg, ${lineSoft} 0px, ${lineSoft} 4px, transparent 4px, transparent 16px), repeating-linear-gradient(-45deg, ${line} 0px, ${line} 2.5px, transparent 2.5px, transparent 16px)`,
        backgroundSize: 'auto',
        backgroundPosition: '0 0'
      };
    case 'temple_frame':
      return {
        backgroundColor: bg,
        backgroundImage: `linear-gradient(to right, ${lineStrong} 2px, transparent 2px), linear-gradient(to bottom, ${lineStrong} 2px, transparent 2px), linear-gradient(to right, ${lineSoft} 1px, transparent 1px), linear-gradient(to bottom, ${lineSoft} 1px, transparent 1px)`,
        backgroundSize: '48px 48px, 48px 48px, 16px 16px, 16px 16px',
        backgroundPosition: '0 0'
      };
    case 'brick':
      return {
        backgroundColor: bg,
        backgroundImage: `linear-gradient(to bottom, ${line} 1.5px, transparent 1.5px), linear-gradient(to right, ${line} 1.5px, transparent 1.5px), linear-gradient(to right, ${line} 1.5px, transparent 1.5px)`,
        backgroundSize: '46px 22px, 46px 44px, 46px 44px',
        backgroundPosition: '0 0, 0 0, 23px 22px'
      };
    case 'laterite':
      return {
        backgroundColor: bg,
        backgroundImage: `radial-gradient(${line} 1.2px, transparent 1.2px), linear-gradient(to bottom, ${lineStrong} 1.5px, transparent 1.5px), linear-gradient(to right, ${line} 1.5px, transparent 1.5px)`,
        backgroundSize: '12px 12px, 52px 26px, 52px 26px',
        backgroundPosition: '0 0'
      };
    case 'cad_grid':
      return {
        backgroundColor: bg,
        backgroundImage: `linear-gradient(to right, ${lineStrong} 1px, transparent 1px), linear-gradient(to bottom, ${lineStrong} 1px, transparent 1px), linear-gradient(to right, ${lineSoft} 1px, transparent 1px), linear-gradient(to bottom, ${lineSoft} 1px, transparent 1px)`,
        backgroundSize: '64px 64px, 64px 64px, 16px 16px, 16px 16px',
        backgroundPosition: '-5px -5px'
      };
    case 'dots':
      return {
        backgroundColor: bg,
        backgroundImage: `radial-gradient(${accent} 1.6px, transparent 1.7px)`,
        backgroundSize: '18px 18px',
        backgroundPosition: '0 0'
      };
    case 'crosshair':
      return {
        backgroundColor: bg,
        backgroundImage: `linear-gradient(to right, transparent 11px, ${lineStrong} 11px, ${lineStrong} 12.5px, transparent 12.5px), linear-gradient(to bottom, transparent 11px, ${lineStrong} 11px, ${lineStrong} 12.5px, transparent 12.5px)`,
        backgroundSize: '24px 24px',
        backgroundPosition: '0 0'
      };
    case 'watercolor':
      return {
        backgroundColor: bg,
        backgroundImage: `linear-gradient(135deg, ${c.sunTint} 0%, rgba(255,255,255,0) 48%, ${c.washAlt} 100%), radial-gradient(${lineSoft} 1px, transparent 1px)`,
        backgroundSize: '100% 100%, 14px 14px',
        backgroundPosition: '0 0'
      };
    case 'kraft':
      return {
        backgroundColor: bg,
        backgroundImage: `radial-gradient(${line} 1px, transparent 1px), repeating-linear-gradient(0deg, ${lineSoft} 0px, ${lineSoft} 1px, transparent 1px, transparent 18px)`,
        backgroundSize: '13px 13px, auto',
        backgroundPosition: '0 0'
      };
    case 'cork':
      return {
        backgroundColor: bg,
        backgroundImage: `radial-gradient(${lineStrong} 1.5px, transparent 1.5px), radial-gradient(${line} 1.1px, transparent 1.1px)`,
        backgroundSize: '18px 18px, 11px 11px',
        backgroundPosition: '0 0, 5px 5px'
      };
    case 'linen':
      return {
        backgroundColor: bg,
        backgroundImage: `repeating-linear-gradient(0deg, ${lineSoft} 0px, ${lineSoft} 1px, transparent 1px, transparent 6px), repeating-linear-gradient(90deg, ${lineSoft} 0px, ${lineSoft} 1px, transparent 1px, transparent 6px)`,
        backgroundSize: 'auto',
        backgroundPosition: '0 0'
      };
    case 'reed_mat':
      return {
        backgroundColor: bg,
        backgroundImage: `repeating-linear-gradient(0deg, ${lineSoft} 0px, ${lineSoft} 3px, transparent 3px, transparent 9px), repeating-linear-gradient(90deg, ${line} 0px, ${line} 1px, transparent 1px, transparent 22px)`,
        backgroundSize: 'auto',
        backgroundPosition: '0 0'
      };
    case 'bamboo_mat':
      return {
        backgroundColor: bg,
        backgroundImage: `repeating-linear-gradient(45deg, ${lineSoft} 0px, ${lineSoft} 5px, transparent 5px, transparent 14px), repeating-linear-gradient(-45deg, ${line} 0px, ${line} 4px, transparent 4px, transparent 14px)`,
        backgroundSize: 'auto',
        backgroundPosition: '0 0'
      };
    case 'rice_stripes':
      return {
        backgroundColor: bg,
        backgroundImage: `repeating-linear-gradient(135deg, ${lineSoft} 0px, ${lineSoft} 12px, transparent 12px, transparent 26px)`,
        backgroundSize: 'auto',
        backgroundPosition: '0 0'
      };
    case 'temple_sand':
      return {
        backgroundColor: bg,
        backgroundImage: `repeating-linear-gradient(0deg, ${lineSoft} 0px, ${lineSoft} 2px, transparent 2px, transparent 12px), radial-gradient(${line} 1px, transparent 1px)`,
        backgroundSize: 'auto, 15px 15px',
        backgroundPosition: '0 0'
      };
    case 'sunbeams':
      return {
        backgroundColor: bg,
        backgroundImage: `repeating-linear-gradient(115deg, ${c.sunTint} 0px, ${c.sunTint} 36px, transparent 36px, transparent 96px)`,
        backgroundSize: 'auto',
        backgroundPosition: '0 0'
      };
    default:
      return {
        backgroundColor: bg,
        backgroundImage: `linear-gradient(to right, ${line} 1px, transparent 1px), linear-gradient(to bottom, ${line} 1px, transparent 1px)`,
        backgroundSize: `${stepX}px ${stepY}px`,
        backgroundPosition: '-5px -5px'
      };
  }
}
