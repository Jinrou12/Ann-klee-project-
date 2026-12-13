import React from 'react';
import { FileSpreadsheet, FileText, Printer } from 'lucide-react';
import TelegramSendMenu from './TelegramSendMenu';

/**
 * Shared seamless joined export pill bar matching ExamApplicationView.jsx gold standard:
 * [ Excel | Word | PDF | Telegram | Print ]
 * - On PC: joined edge-to-edge in a single rounded pill bar with crisp white hairline dividers
 * - On Mobile: compact rounded buttons that wrap cleanly without clipping
 */
export default function JoinedExportBar({
  isMobile = false,
  canExportOffice = true,
  canDownloadPdf = true,
  onDownloadExcel = null,
  onDownloadWord = null,
  onDownloadPdf = null,
  onPrint = null,
  isExportingPdf = false,
  excelLabel = 'Excel',
  wordLabel = 'Word',
  pdfLabel = 'PDF',
  printLabel = 'Print',
  reportTitle = 'ឯកសារ',
  showTelegram = true,
  showPrint = true,
  telegramProps = null
}) {
  const slots = [];
  if (canExportOffice && typeof onDownloadExcel === 'function') slots.push('excel');
  if (canExportOffice && typeof onDownloadWord === 'function') slots.push('word');
  if (canDownloadPdf && typeof onDownloadPdf === 'function') slots.push('pdf');
  if (canDownloadPdf && showTelegram) slots.push('telegram');
  if (canDownloadPdf && showPrint) slots.push('print');

  if (slots.length === 0) return null;

  const getSlotEdgeStyle = (slotName) => {
    const idx = slots.indexOf(slotName);
    const isFirst = idx === 0;
    const isLast = idx === slots.length - 1;
    if (isMobile) {
      return { borderRadius: 8, borderLeft: 'none' };
    }
    let borderRadius = '0';
    if (isFirst && isLast) borderRadius = '10px';
    else if (isFirst) borderRadius = '10px 0 0 10px';
    else if (isLast) borderRadius = '0 10px 10px 0';
    return {
      borderRadius,
      borderLeft: isFirst ? 'none' : '1px solid rgba(255,255,255,0.45)'
    };
  };

  const baseBtnStyle = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    border: 'none',
    color: '#ffffff',
    padding: isMobile ? '7px 10px' : '8px 13px',
    whiteSpace: 'nowrap',
    fontSize: 12.5,
    fontWeight: 700,
    fontFamily: 'inherit',
    cursor: 'pointer'
  };

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'stretch',
        justifyContent: 'center',
        gap: isMobile ? 5 : 0,
        flexWrap: isMobile ? 'wrap' : 'nowrap',
        borderRadius: isMobile ? 0 : 10,
        boxShadow: isMobile ? 'none' : '0 2px 6px rgba(15, 23, 42, 0.18)'
      }}
    >
      {slots.includes('excel') && (
        <button
          type="button"
          onClick={onDownloadExcel}
          style={{
            ...baseBtnStyle,
            background: '#15803d',
            ...getSlotEdgeStyle('excel')
          }}
        >
          <FileSpreadsheet size={15} />
          <span>{isMobile ? 'Excel' : excelLabel}</span>
        </button>
      )}

      {slots.includes('word') && (
        <button
          type="button"
          onClick={onDownloadWord}
          style={{
            ...baseBtnStyle,
            background: '#1d4ed8',
            ...getSlotEdgeStyle('word')
          }}
        >
          <FileText size={15} />
          <span>{wordLabel}</span>
        </button>
      )}

      {slots.includes('pdf') && (
        <button
          type="button"
          onClick={onDownloadPdf}
          disabled={isExportingPdf}
          style={{
            ...baseBtnStyle,
            background: 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)',
            cursor: isExportingPdf ? 'wait' : 'pointer',
            ...getSlotEdgeStyle('pdf')
          }}
        >
          <FileText size={15} />
          <span>{isExportingPdf ? 'កំពុងផលិត...' : pdfLabel}</span>
        </button>
      )}

      {slots.includes('telegram') && (
        <TelegramSendMenu
          onExportPdf={typeof onDownloadPdf === 'function' ? onDownloadPdf : undefined}
          onExportWord={canExportOffice && typeof onDownloadWord === 'function' ? onDownloadWord : undefined}
          onExportExcel={canExportOffice && typeof onDownloadExcel === 'function' ? onDownloadExcel : undefined}
          reportTitle={reportTitle}
          {...(telegramProps || {})}
          buttonStyle={{
            padding: isMobile ? '7px 10px' : '8px 12px',
            whiteSpace: 'nowrap',
            ...getSlotEdgeStyle('telegram')
          }}
        />
      )}

      {slots.includes('print') && (
        <button
          type="button"
          onClick={() => (typeof onPrint === 'function' ? onPrint() : window.print())}
          style={{
            ...baseBtnStyle,
            background: '#0f172a',
            ...getSlotEdgeStyle('print')
          }}
        >
          <Printer size={15} />
          <span>{printLabel}</span>
        </button>
      )}
    </div>
  );
}
