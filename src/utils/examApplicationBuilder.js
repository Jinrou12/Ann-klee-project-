import * as XLSX from 'xlsx';
import {
  EXAM_DEFAULT_HEADER,
  EXAM_DEFAULT_SIGNATURES,
  EXAM_DEFAULT_FEE_ROWS,
  INITIAL_EXAM_CANDIDATES_2026
} from './examApplicationData.js';
import {
  toKhmerDigits,
  toArabicDigits,
  parseKhmerNumber,
  formatKhmerCurrency
} from './khmerNumerals.js';
import { KHMER_SOLAR_MONTHS, getLiveTodayKhmerDates } from './khmerCalendar.js';

export const EXAM_CLASS_META = [
  { key: 'tri', label: 'ថ្នាក់ត្រី', shortLabel: 'ត្រី', accent: '#4f46e5' },
  { key: 'tho', label: 'ថ្នាក់ទោ', shortLabel: 'ទោ', accent: '#0d9488' },
  { key: 'ek', label: 'ថ្នាក់ឯក', shortLabel: 'ឯក', accent: '#d97706' }
];

export const EXAM_GENDERS = ['បព្វជិត', 'ប្រុស', 'ស្រី'];

export const EXAM_MONTH_OPTIONS = [...KHMER_SOLAR_MONTHS];

export function getExamApplicationStorageKey(year = '2026') {
  const y = String(year || '2026').replace(/[^0-9]/g, '') || '2026';
  return `exam-application-${y}`;
}

function cleanText(v) {
  return String(v ?? '')
    .replace(/[\u200B\u00A0]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeExamGender(raw) {
  const s = cleanText(raw);
  if (!s) return 'បព្វជិត';
  if (s === 'បព្វ' || s.includes('បព្វជិត') || s.includes('សមណ')) return 'បព្វជិត';
  if (s.includes('ស្រី')) return 'ស្រី';
  if (s.includes('ប្រុស')) return 'ប្រុស';
  return s;
}

export function normalizeExamBirthMonth(raw) {
  const s = cleanText(raw);
  if (!s) return '';
  if (s === 'កុម្ភះ' || s === 'កុម្ភ:' || s === 'កុម្ភៈ') return 'កុម្ភៈ';
  if (s === 'មិនា' || s === 'មីនា') return 'មីនា';
  if (s === 'ឆ្នូ' || s === 'ធ្នូ') return 'ធ្នូ';
  return s;
}

function formatGroupedCount(val, useKhmerNumerals = true) {
  const n = Math.max(0, Math.round(Number(val) || 0));
  const grouped = n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return useKhmerNumerals ? toKhmerDigits(grouped) : grouped;
}

function formatSimpleNum(raw, useKhmerNumerals = true) {
  const clean = cleanText(raw);
  if (!clean) return '';
  const arabic = toArabicDigits(clean).replace(/^\$/, '').trim();
  if (!arabic) return '';
  return useKhmerNumerals ? toKhmerDigits(arabic) : arabic;
}

export function buildDefaultExamApplicationState(year = '2026') {
  const yNum = parseInt(String(year || '2026'), 10) || 2026;
  const isDefault2026 = String(yNum) === '2026';

  const cloneList = (list) =>
    (list || []).map((item, idx) => ({
      ...item,
      id: item.id || `cand-${idx + 1}`
    }));

  const classes = isDefault2026
    ? {
        tri: cloneList(INITIAL_EXAM_CANDIDATES_2026.tri),
        tho: cloneList(INITIAL_EXAM_CANDIDATES_2026.tho),
        ek: cloneList(INITIAL_EXAM_CANDIDATES_2026.ek)
      }
    : { tri: [], tho: [], ek: [] };

  return {
    id: `admin-${getExamApplicationStorageKey(yNum)}`,
    examAppV1: true,
    year: String(yNum),
    header: {
      ...EXAM_DEFAULT_HEADER,
      academicYearLine: `សម្រាប់ឆ្នាំសិក្សា ${toKhmerDigits(yNum)} - ${toKhmerDigits(yNum + 1)}`
    },
    classes,
    feeRows: EXAM_DEFAULT_FEE_ROWS.map((r) => ({
      ...r,
      count:
        r.linkedClassKey && classes[r.linkedClassKey]
          ? classes[r.linkedClassKey].length
          : isDefault2026
            ? r.count
            : 0
    })),
    signatures: { ...EXAM_DEFAULT_SIGNATURES }
  };
}

function sanitizeCandidate(raw, classKey, idx) {
  return {
    id: raw?.id || `${classKey}-${idx + 1}-${Date.now()}`,
    name: cleanText(raw?.name),
    gender: normalizeExamGender(raw?.gender),
    birthDay: toArabicDigits(cleanText(raw?.birthDay)).replace(/[^0-9]/g, ''),
    birthMonth: normalizeExamBirthMonth(raw?.birthMonth),
    birthYear: toArabicDigits(cleanText(raw?.birthYear)).replace(/[^0-9]/g, ''),
    vassa: toArabicDigits(cleanText(raw?.vassa)).replace(/[^0-9]/g, ''),
    monkTitle: cleanText(raw?.monkTitle),
    pagoda: cleanText(raw?.pagoda),
    commune: cleanText(raw?.commune),
    district: cleanText(raw?.district),
    province: cleanText(raw?.province),
    note: cleanText(raw?.note)
  };
}

export function sortCandidatesKhmer(list = []) {
  return [...list].sort((a, b) =>
    String(a?.name || '').localeCompare(String(b?.name || ''), 'km')
  );
}

/**
 * Single-Source-of-Truth Display Model Builder for ដាក់ពាក្យប្រឡង (ធម្មវិន័យ ត្រី-ទោ-ឯក).
 * Feeds Screen Preview (PC + Mobile), Print, PDF, Word (.docx), and Excel (.xlsx).
 */
export function buildExamApplicationModel({
  year = '2026',
  adminReports = {},
  livePaliCount = null,
  useKhmerNumerals = true,
  liveDate = null
} = {}) {
  const yNum = parseInt(String(year || '2026'), 10) || 2026;
  const storageKey = getExamApplicationStorageKey(yNum);
  const defaults = buildDefaultExamApplicationState(yNum);
  const rawSaved = adminReports?.[storageKey] || null;
  const hasCustomOverride = Boolean(rawSaved && typeof rawSaved === 'object');

  const mergedHeader = {
    ...defaults.header,
    ...(rawSaved?.header || {})
  };
  const mergedSignatures = {
    ...defaults.signatures,
    ...(rawSaved?.signatures || {})
  };

  const fmtDigit = (val) => (useKhmerNumerals ? toKhmerDigits(val) : toArabicDigits(String(val ?? '')));
  const fmtCount = (n) => formatGroupedCount(n, useKhmerNumerals);
  const fmtMoney = (n) => formatKhmerCurrency(n, useKhmerNumerals);

  const classes = {};
  const summaryRows = [];
  let grandMonk = 0;
  let grandMale = 0;
  let grandFemale = 0;
  let grandTotal = 0;

  EXAM_CLASS_META.forEach((meta, classIdx) => {
    const rawList = Array.isArray(rawSaved?.classes?.[meta.key])
      ? rawSaved.classes[meta.key]
      : defaults.classes[meta.key];

    let monk = 0;
    let male = 0;
    let female = 0;

    const rows = rawList.map((item, idx) => {
      const clean = sanitizeCandidate(item, meta.key, idx);
      if (clean.gender === 'បព្វជិត') monk += 1;
      else if (clean.gender === 'ស្រី') female += 1;
      else male += 1;

      return {
        ...clean,
        index: idx + 1,
        noText: fmtDigit(idx + 1),
        birthDayText: formatSimpleNum(clean.birthDay, useKhmerNumerals),
        birthYearText: formatSimpleNum(clean.birthYear, useKhmerNumerals),
        vassaText: formatSimpleNum(clean.vassa, useKhmerNumerals)
      };
    });

    const total = rows.length;
    grandMonk += monk;
    grandMale += male;
    grandFemale += female;
    grandTotal += total;

    classes[meta.key] = {
      ...meta,
      rows,
      counts: {
        monk,
        male,
        female,
        total,
        monkText: fmtCount(monk),
        maleText: fmtCount(male),
        femaleText: fmtCount(female),
        totalText: fmtCount(total)
      }
    };

    summaryRows.push({
      id: `sum-${meta.key}`,
      classKey: meta.key,
      noText: fmtDigit(classIdx + 1),
      label: meta.label,
      monk,
      male,
      female,
      total,
      monkText: fmtCount(monk),
      maleText: fmtCount(male),
      femaleText: fmtCount(female),
      totalText: fmtCount(total),
      note: ''
    });
  });

  const summary = {
    rows: summaryRows,
    totals: {
      monk: grandMonk,
      male: grandMale,
      female: grandFemale,
      grandTotal,
      monkText: fmtCount(grandMonk),
      maleText: fmtCount(grandMale),
      femaleText: fmtCount(grandFemale),
      grandTotalText: fmtCount(grandTotal)
    }
  };

  // Build Fee Income Table (auto-syncing linked classes when syncWithClassCount !== false)
  const rawFeeRows =
    Array.isArray(rawSaved?.feeRows) && rawSaved.feeRows.length > 0
      ? rawSaved.feeRows
      : defaults.feeRows;

  let dhammaCount = 0;
  let dhammaAmount = 0;
  let dhammaUnitPrices = new Set();
  let allCount = 0;
  let allAmount = 0;
  let allUnitPrices = new Set();

  const feeRows = rawFeeRows.map((row, idx) => {
    const linkedKey = row.linkedClassKey || null;
    const isBaliRow = row.id === 'fee-bali' || (!linkedKey && (row.group === 'bali' || String(row.label || '').includes('បាលី')));
    const syncWithClassCount = Boolean(linkedKey && row.syncWithClassCount !== false);
    const liveClassCount = linkedKey && classes[linkedKey]
      ? classes[linkedKey].counts.total
      : isBaliRow && typeof livePaliCount === 'number'
        ? livePaliCount
        : 0;
    const useLiveBali = isBaliRow && typeof livePaliCount === 'number' && !row.manualCountOverride;
    const count = syncWithClassCount
      ? liveClassCount
      : useLiveBali
        ? livePaliCount
        : Math.max(0, Math.round(parseKhmerNumber(row.count)));
    const unitPrice = Math.max(0, Math.round(parseKhmerNumber(row.unitPrice)));
    const totalAmount = count * unitPrice;
    const group = row.group || (linkedKey ? 'dhamma' : 'bali');

    if (group === 'dhamma') {
      dhammaCount += count;
      dhammaAmount += totalAmount;
      if (unitPrice > 0) dhammaUnitPrices.add(unitPrice);
    }
    allCount += count;
    allAmount += totalAmount;
    if (unitPrice > 0) allUnitPrices.add(unitPrice);

    return {
      id: row.id || `fee-${idx + 1}`,
      noText: fmtDigit(idx + 1),
      label: cleanText(row.label),
      linkedClassKey: linkedKey,
      syncWithClassCount,
      liveClassCount,
      count,
      countText: fmtCount(count),
      unitPrice,
      unitPriceText: fmtMoney(unitPrice),
      totalAmount,
      totalAmountText: fmtMoney(totalAmount),
      group,
      note: cleanText(row.note)
    };
  });

  const singleDhammaUnit = dhammaUnitPrices.size === 1 ? [...dhammaUnitPrices][0] : 0;
  const singleAllUnit = allUnitPrices.size === 1 ? [...allUnitPrices][0] : 0;

  const feeIncome = {
    title: mergedHeader.feeTitle || EXAM_DEFAULT_HEADER.feeTitle,
    rows: feeRows,
    dhammaSubtotal: {
      label: 'សរុបធម្មវិន័យ ៣ ថ្នាក់',
      count: dhammaCount,
      countText: fmtCount(dhammaCount),
      unitPriceText: singleDhammaUnit > 0 ? fmtMoney(singleDhammaUnit) : '',
      totalAmount: dhammaAmount,
      totalAmountText: fmtMoney(dhammaAmount)
    },
    grandTotal: {
      label: 'សរុប បាលីរង និង ធម្មវិន័យ ៣ ថ្នាក់',
      count: allCount,
      countText: fmtCount(allCount),
      unitPriceText: singleAllUnit > 0 ? fmtMoney(singleAllUnit) : '',
      totalAmount: allAmount,
      totalAmountText: fmtMoney(allAmount)
    }
  };

  // Format academic year & dates respecting useKhmerNumerals toggle
  const header = {
    ...mergedHeader,
    academicYearLine: fmtDigit(
      mergedHeader.academicYearLine ||
        `សម្រាប់ឆ្នាំសិក្សា ${yNum} - ${yNum + 1}`
    )
  };

  const isAutoLiveDate = mergedSignatures.autoLiveDate !== false;
  const liveToday = isAutoLiveDate
    ? getLiveTodayKhmerDates(liveDate || new Date(), { useKhmerNumerals })
    : null;

  const signatures = {
    autoLiveDate: isAutoLiveDate,
    approverSeenLine: mergedSignatures.approverSeenLine || EXAM_DEFAULT_SIGNATURES.approverSeenLine,
    approverLunarDate: isAutoLiveDate ? liveToday.lunarDateText : fmtDigit(mergedSignatures.approverLunarDate || ''),
    approverSolarDate: isAutoLiveDate ? liveToday.solarDateMake : fmtDigit(mergedSignatures.approverSolarDate || ''),
    approverTitle: mergedSignatures.approverTitle || EXAM_DEFAULT_SIGNATURES.approverTitle,
    preparerLunarDate: isAutoLiveDate ? liveToday.lunarDateText : fmtDigit(mergedSignatures.preparerLunarDate || ''),
    preparerSolarDate: isAutoLiveDate ? liveToday.solarDateMake : fmtDigit(mergedSignatures.preparerSolarDate || ''),
    preparerTitle: mergedSignatures.preparerTitle || EXAM_DEFAULT_SIGNATURES.preparerTitle
  };

  return {
    storageKey,
    year: String(yNum),
    academicYearRange: `${fmtDigit(yNum)}-${fmtDigit(yNum + 1)}`,
    hasCustomOverride,
    rawSaved,
    header,
    classes,
    summary,
    feeIncome,
    signatures
  };
}

/**
 * Parse an uploaded .xlsx / .xlsm Dhamma-Vinaya Exam workbook into storage payload format.
 */
export async function importExamWorkbookFile(file, baseState) {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });

  const findSheet = (patterns) => {
    for (const name of wb.SheetNames) {
      if (patterns.some((re) => re.test(name))) return wb.Sheets[name];
    }
    return null;
  };

  const parseClassSheet = (ws, classKey) => {
    if (!ws) return null;
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true });
    // Find header row containing គោត្តនាម
    let startIdx = 0;
    for (let i = 0; i < Math.min(20, rows.length); i++) {
      const joined = rows[i].map((c) => cleanText(c)).join(' ');
      if (joined.includes('គោត្តនាម')) {
        startIdx = i + 2; // Skip 2-row merged header
        break;
      }
    }
    const list = [];
    for (let i = startIdx; i < rows.length; i++) {
      const r = rows[i] || [];
      const colA = cleanText(r[0]);
      const name = cleanText(r[1]);
      if (/បានឃើញ|ថ្ងៃចន្ទ|ថ្ងៃអង្គារ|ថ្ងៃពុធ|ថ្ងៃព្រហស្បតិ៍|ថ្ងៃសុក្រ|ថ្ងៃសៅរ៍|ថ្ងៃអាទិត្យ|ធ្វើនៅ|ព្រះគ្រូ/.test(colA)) {
        break;
      }
      if (!name || name === 'គោត្តនាម-នាម') continue;
      list.push(
        sanitizeCandidate(
          {
            id: `${classKey}-imp-${list.length + 1}`,
            name,
            gender: r[2],
            birthDay: r[3],
            birthMonth: r[4],
            birthYear: r[5],
            vassa: r[6],
            monkTitle: r[7],
            pagoda: r[8],
            commune: r[9],
            district: r[10] === 'កំពងចាម' ? 'កំពង់ចាម' : r[10],
            province: r[11],
            note: r[12]
          },
          classKey,
          list.length
        )
      );
    }
    return list;
  };

  const triSheet = findSheet([/ត្រី/]);
  const thoSheet = findSheet([/ទោ|ទៅ/]);
  const ekSheet = findSheet([/ឯក|ថ្នាក់ឯ/]);
  const feeSheet = findSheet([/ចំណូល|ចំនួនបេក្ខជន|ពាក្យ/]);

  const parsedTri = parseClassSheet(triSheet, 'tri');
  const parsedTho = parseClassSheet(thoSheet, 'tho');
  const parsedEk = parseClassSheet(ekSheet, 'ek');

  const totalImported =
    (parsedTri?.length || 0) + (parsedTho?.length || 0) + (parsedEk?.length || 0);
  if (totalImported === 0 && !feeSheet) {
    throw new Error('រកមិនឃើញតារាងបេក្ខជនប្រឡង (ថ្នាក់ត្រី / ថ្នាក់ទោ / ថ្នាក់ឯក) ក្នុងឯកសារ Excel នេះទេ។');
  }

  let nextFeeRows = [...(baseState.feeRows || EXAM_DEFAULT_FEE_ROWS)];
  if (feeSheet) {
    const fRows = XLSX.utils.sheet_to_json(feeSheet, { header: 1, defval: '', raw: true });
    const parsedFees = [];
    for (let i = 0; i < fRows.length; i++) {
      const r = fRows[i] || [];
      const desc = cleanText(r[1]);
      if (!desc || desc === 'បរិយាយ' || desc.startsWith('សរុប')) continue;
      const count = Math.max(0, Math.round(parseKhmerNumber(r[2])));
      const unitPrice = Math.max(0, Math.round(parseKhmerNumber(r[3])));
      if (!count && !unitPrice) continue;
      const linkedClassKey = /ត្រី/.test(desc)
        ? 'tri'
        : /ទោ|ទៅ/.test(desc)
          ? 'tho'
          : /ឯក/.test(desc)
            ? 'ek'
            : null;
      parsedFees.push({
        id: `fee-imp-${parsedFees.length + 1}`,
        label: desc,
        linkedClassKey,
        syncWithClassCount: Boolean(linkedClassKey),
        count,
        unitPrice: unitPrice || 20000,
        group: linkedClassKey ? 'dhamma' : 'bali',
        note: cleanText(r[5])
      });
    }
    if (parsedFees.length > 0) {
      nextFeeRows = parsedFees;
    }
  }

  return {
    ...baseState,
    classes: {
      tri: parsedTri ?? baseState.classes.tri,
      tho: parsedTho ?? baseState.classes.tho,
      ek: parsedEk ?? baseState.classes.ek
    },
    feeRows: nextFeeRows,
    importedSummary: {
      tri: parsedTri?.length ?? 0,
      tho: parsedTho?.length ?? 0,
      ek: parsedEk?.length ?? 0
    }
  };
}
