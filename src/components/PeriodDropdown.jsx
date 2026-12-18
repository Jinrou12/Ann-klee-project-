import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, CalendarRange, ChevronDown, Check, Sparkles, BookOpen } from 'lucide-react';
import { KHMER_SOLAR_MONTHS } from '../utils/khmerCalendar';
import { toKhmerDigits } from '../utils/khmerNumerals';
import { SEMESTER_1_MONTH_NUMS, SEMESTER_2_MONTH_NUMS } from '../utils/summaryAnalytics';
import { getHourlyTeacherMonthHours } from '../utils/hourlyTeacherAnalytics';

/**
 * Modern Custom Period Dropdown (Shared across PC & Mobile /mp)
 * Supports:
 * - Full Academic Year (ពេញមួយឆ្នាំសិក្សា - ១០ ខែសិក្សា ដកខែមីនា និងខែមេសា)
 * - Semester 1 (ឆមាសទី ១៖ ឧសភា - តុលា)
 * - Semester 2 (ឆមាសទី ២៖ វិច្ឆិកា - កុម្ភៈ)
 * - Individual Academic Months (ឧសភា..តុលា និង វិច្ឆិកា..កុម្ភៈ)
 */
export default function PeriodDropdown({
  periodMode = 'month',
  setPeriodMode,
  selectedYear = '2026',
  selectedMonth = '2026-07',
  onSelectMonth,
  allLeaves = {},
  allFinance = {},
  allIdCards = {},
  allAdminReports = {},
  sectionMode = 'students',
  fmtNum,
  useKhmerNumerals = true,
  isMobile = false,
  enableMultiPeriod = true,
  latestMonthKey = '',
  isMonthLocked = null,
  compactTrigger = false,
  compactMobileInline = false,
  variant = 'default'
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [popoverCoords, setPopoverCoords] = useState(null);
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);
  const isHeaderVariant = variant === 'header';

  const formatNum = useCallback(
    (n) => {
      if (typeof fmtNum === 'function') return fmtNum(n);
      return useKhmerNumerals ? toKhmerDigits(n) : String(n);
    },
    [fmtNum, useKhmerNumerals]
  );

  const effectivePeriodMode = enableMultiPeriod ? periodMode : 'month';

  const isFinance = sectionMode === 'finance';
  const isIdCards = sectionMode === 'idcards';
  const isHourly = sectionMode === 'hourly';
  const accentColor = isFinance || isHourly ? '#0f766e' : isIdCards ? '#1d4ed8' : '#b45309';
  const accentSoftBg = isFinance || isHourly ? '#f0fdfa' : isIdCards ? '#eff6ff' : '#fffbeb';
  const accentBorder = isFinance || isHourly ? '#99f6e4' : isIdCards ? '#bfdbfe' : '#fde68a';
  const accentDot = isFinance || isHourly ? '#14b8a6' : isIdCards ? '#3b82f6' : '#f59e0b';

  const updatePopoverPosition = useCallback(() => {
    if (!isHeaderVariant || !triggerRef.current || typeof window === 'undefined') return;
    const rect = triggerRef.current.getBoundingClientRect();
    const popoverWidth = isMobile ? Math.min(340, window.innerWidth - 24) : 340;
    const centeredLeft = rect.left + rect.width / 2 - popoverWidth / 2;
    const clampedLeft = Math.max(12, Math.min(centeredLeft, window.innerWidth - popoverWidth - 12));
    const top = Math.max(12, Math.min(rect.bottom + 8, window.innerHeight - 120));
    setPopoverCoords({ top, left: clampedLeft, width: popoverWidth });
  }, [isHeaderVariant, isMobile]);

  useEffect(() => {
    if (!isOpen) return undefined;

    if (isHeaderVariant) {
      updatePopoverPosition();
    }

    const handleOutside = (e) => {
      const insideTrigger = containerRef.current && containerRef.current.contains(e.target);
      const insidePopover = popoverRef.current && popoverRef.current.contains(e.target);
      if (!insideTrigger && !insidePopover) {
        setIsOpen(false);
      }
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    document.addEventListener('keydown', handleEscape);
    if (isHeaderVariant) {
      window.addEventListener('resize', updatePopoverPosition);
      window.addEventListener('scroll', updatePopoverPosition, { passive: true });
    }
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleEscape);
      if (isHeaderVariant) {
        window.removeEventListener('resize', updatePopoverPosition);
        window.removeEventListener('scroll', updatePopoverPosition);
      }
    };
  }, [isOpen, isHeaderVariant, updatePopoverPosition]);

  const buildMonthItem = useCallback((mNum) => {
    const mKey = `${selectedYear}-${mNum}`;
    const mIdx = Math.max(0, Math.min(11, (parseInt(mNum, 10) || 1) - 1));
    const monthLabel = `ខែ${KHMER_SOLAR_MONTHS[mIdx] || mNum}`;

    let recordCount = 0;
    if (isHourly) {
      recordCount = getHourlyTeacherMonthHours(mKey, allAdminReports);
    } else if (isFinance) {
      const fin = allFinance?.[mKey];
      const inc = Array.isArray(fin?.income) ? fin.income.length : 0;
      const exp = Array.isArray(fin?.expense) ? fin.expense.length : 0;
      recordCount = inc + exp;
    } else if (isIdCards) {
      const idc = allIdCards?.[mKey];
      recordCount = Array.isArray(idc)
        ? idc.filter((r) => r && (r.name || r.item)).length
        : 0;
    } else {
      const lv = allLeaves?.[mKey];
      recordCount = Array.isArray(lv)
        ? lv.filter((r) => r && (r.name || r.reason)).length
        : 0;
    }

    return {
      mKey,
      mNum,
      label: monthLabel,
      recordCount,
      hasData: recordCount > 0
    };
  }, [selectedYear, isHourly, isFinance, isIdCards, allAdminReports, allFinance, allIdCards, allLeaves]);

  const semester1Items = useMemo(
    () => SEMESTER_1_MONTH_NUMS.map(buildMonthItem),
    [buildMonthItem]
  );

  const semester2Items = useMemo(
    () => SEMESTER_2_MONTH_NUMS.map(buildMonthItem),
    [buildMonthItem]
  );

  const monthItems = useMemo(
    () => [...semester1Items, ...semester2Items],
    [semester1Items, semester2Items]
  );

  const semester1TotalRecords = useMemo(
    () => Math.round(semester1Items.reduce((sum, m) => sum + m.recordCount, 0) * 100) / 100,
    [semester1Items]
  );

  const semester2TotalRecords = useMemo(
    () => Math.round(semester2Items.reduce((sum, m) => sum + m.recordCount, 0) * 100) / 100,
    [semester2Items]
  );

  const activeMonthsInYear = useMemo(
    () => monthItems.filter((m) => m.hasData).length,
    [monthItems]
  );

  const currentTriggerLabel = useMemo(() => {
    if (effectivePeriodMode === 'year') {
      if (isHeaderVariant) {
        return isMobile ? 'ពេញ១ឆ្នាំ' : 'ពេញមួយឆ្នាំសិក្សា';
      }
      return isMobile
        ? `${formatNum(selectedYear)} (ពេញ១ឆ្នាំ)`
        : `${formatNum(selectedYear)} (ពេញមួយឆ្នាំសិក្សា)`;
    }
    if (effectivePeriodMode === 'semester1') {
      return isMobile
        ? `ឆមាសទី ${formatNum(1)}`
        : `ឆមាសទី ${formatNum(1)} (ឧសភា-តុលា)`;
    }
    if (effectivePeriodMode === 'semester2') {
      return isMobile
        ? `ឆមាសទី ${formatNum(2)}`
        : `ឆមាសទី ${formatNum(2)} (វិច្ឆិកា-កុម្ភៈ)`;
    }
    const found = monthItems.find((m) => m.mKey === selectedMonth);
    if (found) return found.label;
    const parts = String(selectedMonth || '').split('-');
    const mIdx = (parseInt(parts[1], 10) || 1) - 1;
    return KHMER_SOLAR_MONTHS[mIdx] ? `ខែ${KHMER_SOLAR_MONTHS[mIdx]}` : String(selectedMonth || '');
  }, [effectivePeriodMode, isHeaderVariant, selectedYear, selectedMonth, monthItems, formatNum, isMobile]);

  const handleChoosePeriodMode = (mode) => {
    if (setPeriodMode) setPeriodMode(mode);
    setIsOpen(false);
  };

  const handleChooseMonth = (mKey) => {
    if (setPeriodMode) setPeriodMode('month');
    if (onSelectMonth) onSelectMonth(mKey);
    setIsOpen(false);
  };

  const renderMonthButton = (item) => {
    const isSelected = effectivePeriodMode === 'month' && selectedMonth === item.mKey;
    const isLatestMonth = Boolean(latestMonthKey && item.mKey === latestMonthKey);
    const isUnlockedOld =
      !isLatestMonth && typeof isMonthLocked === 'function' && !isMonthLocked(item.mKey);
    return (
      <button
        key={item.mKey}
        type="button"
        onClick={() => handleChooseMonth(item.mKey)}
        title={isUnlockedOld ? 'ខែចាស់ (បានបើកសិទ្ធិកែ)' : undefined}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 5,
          padding: '7px 9px',
          borderRadius: 8,
          border: isSelected ? `1.5px solid ${accentColor}` : '1px solid #f1f5f9',
          background: isSelected ? accentSoftBg : '#ffffff',
          color: isSelected ? accentColor : item.hasData || isLatestMonth ? '#0f172a' : '#64748b',
          fontSize: 13,
          fontWeight: isSelected ? 700 : item.hasData || isLatestMonth ? 600 : 500,
          fontFamily: 'inherit',
          cursor: 'pointer',
          textAlign: 'left',
          transition: 'all 0.12s ease',
          minWidth: 0
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
          <span
            style={{
              width: isLatestMonth ? 7 : 6,
              height: isLatestMonth ? 7 : 6,
              borderRadius: '50%',
              flexShrink: 0,
              background: isLatestMonth
                ? '#2563eb'
                : item.hasData
                  ? accentDot
                  : '#e2e8f0',
              boxShadow: isLatestMonth ? '0 0 0 2.5px rgba(37, 99, 235, 0.16)' : 'none'
            }}
          />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {item.label}
          </span>
          {isLatestMonth && (
            <span
              style={{
                fontSize: 9.5,
                fontWeight: 700,
                padding: '0.5px 5px',
                borderRadius: 999,
                background: '#dbeafe',
                color: '#1d4ed8',
                lineHeight: 1.35,
                flexShrink: 0
              }}
            >
              ថ្មី
            </span>
          )}
        </span>
        {isSelected ? (
          <Check size={13} color={accentColor} style={{ flexShrink: 0 }} />
        ) : item.hasData ? (
          <span
            style={{
              fontSize: 10.5,
              fontWeight: 600,
              color: '#64748b',
              background: '#f1f5f9',
              padding: '0.5px 5px',
              borderRadius: 999,
              flexShrink: 0
            }}
          >
            {isHourly ? `${formatNum(item.recordCount)}ម៉` : formatNum(item.recordCount)}
          </span>
        ) : null}
      </button>
    );
  };

  const popoverContent = isOpen ? (
    <div
      ref={popoverRef}
      role="listbox"
      className={isHeaderVariant ? 'period-dropdown-scope no-print' : undefined}
      style={{
        position: isHeaderVariant ? 'fixed' : 'absolute',
        top: isHeaderVariant ? (popoverCoords?.top ?? 64) : 'calc(100% + 6px)',
        left: isHeaderVariant ? (popoverCoords?.left ?? 12) : 0,
        width: isHeaderVariant
          ? (popoverCoords?.width ?? (isMobile ? 'min(340px, calc(100vw - 24px))' : 340))
          : (isMobile ? 'min(332px, calc(100vw - 32px))' : 340),
        maxHeight: isHeaderVariant ? 'min(78vh, calc(100vh - 96px))' : '80vh',
        overflowY: 'auto',
        background: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: 13,
        boxShadow: '0 14px 36px rgba(15, 23, 42, 0.2), 0 2px 8px rgba(15, 23, 42, 0.08)',
        padding: 10,
        zIndex: 1300,
        display: 'flex',
        flexDirection: 'column',
        gap: 8
      }}
    >
      {!enableMultiPeriod ? (
        /* Compact 10 Academic Months Grid (for សុំច្បាប់, ទិញ ID កាត, ចំណូល-ចំណាយ, OCR, របាយការណ៍, ចែកបណ្ណសរសើរ) */
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 6,
              padding: '2px 6px 7px',
              fontSize: 11.5,
              fontWeight: 700,
              color: '#64748b'
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Calendar size={13} color={accentColor} />
              <span>ឆ្នាំសិក្សា {formatNum(selectedYear)}</span>
            </span>
            <span>{formatNum(10)} ខែ</span>
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 5
            }}
          >
            {monthItems.map(renderMonthButton)}
          </div>
        </div>
      ) : (
        <>
          {/* Group 1: Full Academic Year Summary (Only in ស្ថិតិរួម mode) */}
          <div>
            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: '#64748b',
                padding: '2px 6px 5px',
                letterSpacing: '0.01em'
              }}
            >
              សរុបប្រចាំឆ្នាំសិក្សា (១០ ខែ)
            </div>
            <button
              type="button"
              onClick={() => handleChoosePeriodMode('year')}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                padding: '8.5px 11px',
                borderRadius: 9,
                border: effectivePeriodMode === 'year' ? `1.5px solid ${accentBorder}` : '1.5px solid transparent',
                background: effectivePeriodMode === 'year' ? accentSoftBg : '#f8fafc',
                color: effectivePeriodMode === 'year' ? accentColor : '#1e293b',
                fontSize: 13,
                fontWeight: 700,
                fontFamily: 'inherit',
                cursor: 'pointer',
                textAlign: 'left',
                transition: 'all 0.12s ease'
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                <Sparkles size={15} color={accentColor} />
                <span>{formatNum(selectedYear)} (ពេញមួយឆ្នាំសិក្សា)</span>
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                {activeMonthsInYear > 0 && (
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      padding: '1px 7px',
                      borderRadius: 999,
                      background: effectivePeriodMode === 'year' ? '#ffffff' : '#e2e8f0',
                      color: effectivePeriodMode === 'year' ? accentColor : '#475569'
                    }}
                  >
                    {formatNum(activeMonthsInYear)} ខែ
                  </span>
                )}
                {effectivePeriodMode === 'year' && <Check size={15} color={accentColor} />}
              </span>
            </button>
          </div>

          <div style={{ height: 1, background: '#f1f5f9', margin: '0 2px' }} />

          {/* Group 2: Semester 1 (ឧសភា - តុលា) */}
          <div>
            <button
              type="button"
              onClick={() => handleChoosePeriodMode('semester1')}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                padding: '7px 10px',
                marginBottom: 6,
                borderRadius: 8,
                border: effectivePeriodMode === 'semester1' ? `1.5px solid ${accentColor}` : '1px solid #e2e8f0',
                background: effectivePeriodMode === 'semester1' ? accentSoftBg : '#f8fafc',
                color: effectivePeriodMode === 'semester1' ? accentColor : '#0f172a',
                fontSize: 12.5,
                fontWeight: 700,
                fontFamily: 'inherit',
                cursor: 'pointer',
                textAlign: 'left'
              }}
              title="ចុចដើម្បីមើល និងទាញយក PDF សរុបឆមាសទី ១ (ឧសភា - តុលា)"
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <BookOpen size={14} color={accentColor} />
                <span>ឆមាសទី {formatNum(1)} (ឧសភា - តុលា)</span>
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 600,
                    padding: '1px 7px',
                    borderRadius: 999,
                    background: effectivePeriodMode === 'semester1' ? '#ffffff' : '#e2e8f0',
                    color: effectivePeriodMode === 'semester1' ? accentColor : '#475569'
                  }}
                >
                  {isHourly ? `សរុប ${formatNum(semester1TotalRecords)} ម៉ោង` : `សរុប ${formatNum(semester1TotalRecords)}`}
                </span>
                {effectivePeriodMode === 'semester1' && <Check size={14} color={accentColor} />}
              </span>
            </button>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 5
              }}
            >
              {semester1Items.map(renderMonthButton)}
            </div>
          </div>

          <div style={{ height: 1, background: '#f1f5f9', margin: '0 2px' }} />

          {/* Group 3: Semester 2 (វិច្ឆិកា - កុម្ភៈ) */}
          <div>
            <button
              type="button"
              onClick={() => handleChoosePeriodMode('semester2')}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                padding: '7px 10px',
                marginBottom: 6,
                borderRadius: 8,
                border: effectivePeriodMode === 'semester2' ? `1.5px solid ${accentColor}` : '1px solid #e2e8f0',
                background: effectivePeriodMode === 'semester2' ? accentSoftBg : '#f8fafc',
                color: effectivePeriodMode === 'semester2' ? accentColor : '#0f172a',
                fontSize: 12.5,
                fontWeight: 700,
                fontFamily: 'inherit',
                cursor: 'pointer',
                textAlign: 'left'
              }}
              title="ចុចដើម្បីមើល និងទាញយក PDF សរុបឆមាសទី ២ (វិច្ឆិកា - កុម្ភៈ)"
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <BookOpen size={14} color={accentColor} />
                <span>ឆមាសទី {formatNum(2)} (វិច្ឆិកា - កុម្ភៈ)</span>
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 600,
                    padding: '1px 7px',
                    borderRadius: 999,
                    background: effectivePeriodMode === 'semester2' ? '#ffffff' : '#e2e8f0',
                    color: effectivePeriodMode === 'semester2' ? accentColor : '#475569'
                  }}
                >
                  {isHourly ? `សរុប ${formatNum(semester2TotalRecords)} ម៉ោង` : `សរុប ${formatNum(semester2TotalRecords)}`}
                </span>
                {effectivePeriodMode === 'semester2' && <Check size={14} color={accentColor} />}
              </span>
            </button>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 5
              }}
            >
              {semester2Items.map(renderMonthButton)}
            </div>
          </div>
        </>
      )}
    </div>
  ) : null;

  const portalHost =
    isHeaderVariant && typeof document !== 'undefined'
      ? document.querySelector('.monastic-app') || document.body
      : null;

  return (
    <div
      ref={containerRef}
      className="period-dropdown-scope"
      style={{
        position: 'relative',
        display: 'inline-flex',
        flex: isMobile && !compactTrigger && !isHeaderVariant ? 1 : '0 0 auto',
        maxWidth: isMobile && (compactTrigger || isHeaderVariant) ? '100%' : 'none',
        minWidth: 0
      }}
    >
      {/* Trigger Button */}
      <button
        ref={triggerRef}
        type="button"
        className={isHeaderVariant ? 'header-period-trigger' : undefined}
        onClick={() => {
          if (!isOpen && isHeaderVariant) {
            updatePopoverPosition();
          }
          setIsOpen((prev) => !prev);
        }}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        title="ចុចដើម្បីជ្រើសរើសខែ ឬកាលបរិច្ឆេទ"
        style={
          isHeaderVariant
            ? {
                maxWidth: '100%',
                height: isMobile ? (compactMobileInline ? 24 : 32) : 34,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: isMobile ? (compactMobileInline ? 3 : 5) : 7,
                padding: isMobile ? (compactMobileInline ? '0 6px' : '0 9px') : '0 12px',
                background: isOpen ? accentSoftBg : 'rgba(255, 255, 255, 0.96)',
                color: isOpen ? accentColor : '#78350f',
                border: isOpen
                  ? `1.5px solid ${accentColor}`
                  : '1px solid rgba(255, 255, 255, 0.92)',
                borderRadius: isMobile && compactMobileInline ? 6 : 9,
                fontSize: isMobile ? (compactMobileInline ? 11.5 : 12.5) : 13.5,
                fontWeight: 700,
                fontFamily: 'inherit',
                cursor: 'pointer',
                boxShadow: isOpen
                  ? '0 0 0 3px rgba(255, 255, 255, 0.28)'
                  : '0 2px 5px rgba(0, 0, 0, 0.14)',
                transition: 'all 0.15s ease',
                whiteSpace: 'nowrap',
                minWidth: 0
              }
            : {
                width: isMobile && !compactTrigger ? '100%' : 'auto',
                maxWidth: '100%',
                height: compactTrigger ? (isMobile ? 34 : 36) : 'auto',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: isMobile ? 6 : 8,
                padding: compactTrigger
                  ? (isMobile ? '0 10px' : '0 12px')
                  : (isMobile ? '8px 12px' : '7px 13px'),
                background: isOpen ? accentSoftBg : (compactTrigger ? '#f8fafc' : '#ffffff'),
                color: '#0f172a',
                border: isOpen ? `1.5px solid ${accentColor}` : (compactTrigger ? '1.5px solid #cbd5e1' : '1.5px solid #cbd5e1'),
                borderRadius: compactTrigger ? (isMobile ? 9 : 8) : 10,
                fontSize: isMobile ? 13 : 14,
                fontWeight: 700,
                fontFamily: 'inherit',
                cursor: 'pointer',
                boxShadow: isOpen
                  ? `0 0 0 3px ${isFinance ? 'rgba(15,118,110,0.12)' : isIdCards ? 'rgba(29,78,216,0.12)' : 'rgba(180,83,9,0.12)'}`
                  : '0 1px 2px rgba(15,23,42,0.05)',
                transition: 'all 0.15s ease',
                whiteSpace: 'nowrap',
                minWidth: 0
              }
        }
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: isMobile ? (compactMobileInline ? 3 : 5) : 6, minWidth: 0 }}>
          {effectivePeriodMode === 'year' || effectivePeriodMode === 'semester1' || effectivePeriodMode === 'semester2' ? (
            <CalendarRange size={isMobile && compactMobileInline ? 12 : 15} color={accentColor} style={{ flexShrink: 0 }} />
          ) : (
            <Calendar size={isMobile && compactMobileInline ? 12 : 15} color={accentColor} style={{ flexShrink: 0 }} />
          )}
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {currentTriggerLabel}
          </span>
        </span>
        <ChevronDown
          size={isMobile && compactMobileInline ? 12 : 15}
          color={isHeaderVariant ? '#92400e' : '#64748b'}
          style={{
            flexShrink: 0,
            transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.18s ease'
          }}
        />
      </button>

      {/* Grouped Popover Card (Portaled into .monastic-app in header variant for full Dark Mode + zero clipping) */}
      {isHeaderVariant && portalHost ? createPortal(popoverContent, portalHost) : popoverContent}
    </div>
  );
}
