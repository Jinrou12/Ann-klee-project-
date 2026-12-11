import React from 'react';
import {
  FileSignature,
  Clock,
  Mail,
  History,
  Briefcase,
  ClipboardList,
  Building2,
  ArrowLeft,
  FolderOpen
} from 'lucide-react';
import { toKhmerDigits } from '../utils/khmerNumerals';
import { KHMER_SOLAR_MONTHS } from '../utils/khmerCalendar';

export function renderModuleIcon(iconName, size = 15, color = 'currentColor') {
  const props = { size, strokeWidth: 2.2, color, style: { flexShrink: 0 } };
  switch (iconName) {
    case 'file-signature':
      return <FileSignature {...props} />;
    case 'clock':
      return <Clock {...props} />;
    case 'mail':
      return <Mail {...props} />;
    case 'history':
      return <History {...props} />;
    case 'briefcase':
      return <Briefcase {...props} />;
    case 'clipboard-list':
      return <ClipboardList {...props} />;
    case 'building':
      return <Building2 {...props} />;
    default:
      return <FolderOpen {...props} />;
  }
}

export default function AdminModulePlaceholderView({
  moduleItem,
  activeYear = '2026',
  currentMonthKey = '',
  metadata = {},
  useKhmerNumerals = true,
  isMobile = false,
  onBackToMain
}) {
  if (!moduleItem) return null;

  const fmtNum = (n) => (useKhmerNumerals ? toKhmerDigits(n) : String(n));
  const monthPart = String(currentMonthKey || '').split('-')[1];
  const monthIdx = Math.max(0, Math.min(11, (parseInt(monthPart, 10) || 1) - 1));
  const monthLabel = KHMER_SOLAR_MONTHS[monthIdx] ? `ខែ${KHMER_SOLAR_MONTHS[monthIdx]}` : '';

  return (
    <section
      className="no-print"
      style={{
        background: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: 16,
        padding: isMobile ? '18px 14px' : '26px 28px',
        boxShadow: '0 2px 10px rgba(15, 23, 42, 0.05)'
      }}
    >
      {/* Top Module Header */}
      <div
        style={{
          display: 'flex',
          alignItems: isMobile ? 'flex-start' : 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
          paddingBottom: 16,
          borderBottom: '1px solid #e2e8f0'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
          <div
            style={{
              width: isMobile ? 42 : 48,
              height: isMobile ? 42 : 48,
              borderRadius: 12,
              background: moduleItem.activeGradient,
              color: '#ffffff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 10px rgba(15, 23, 42, 0.14)',
              flexShrink: 0
            }}
          >
            {renderModuleIcon(moduleItem.iconName, isMobile ? 20 : 22, '#ffffff')}
          </div>
          <div style={{ minWidth: 0 }}>
            <h2
              style={{
                margin: 0,
                fontSize: isMobile ? 16 : 19,
                fontWeight: 800,
                color: '#0f172a',
                lineHeight: 1.35
              }}
            >
              {moduleItem.label}
            </h2>
            <p style={{ margin: '3px 0 0', fontSize: isMobile ? 12 : 13, color: '#64748b', lineHeight: 1.45 }}>
              {moduleItem.description}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span
            style={{
              fontSize: 12,
              fontWeight: 700,
              color: '#92400e',
              background: '#fef3c7',
              border: '1px solid #fde68a',
              padding: '5px 11px',
              borderRadius: 999,
              whiteSpace: 'nowrap'
            }}
          >
            {monthLabel ? `${monthLabel} • ` : ''}ឆ្នាំសិក្សា {fmtNum(activeYear)}
          </span>

          {onBackToMain && (
            <button
              type="button"
              onClick={onBackToMain}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                height: 34,
                padding: '0 13px',
                borderRadius: 999,
                border: '1px solid #cbd5e1',
                background: '#f8fafc',
                color: '#334155',
                fontSize: 12.5,
                fontWeight: 700,
                fontFamily: 'inherit',
                cursor: 'pointer',
                whiteSpace: 'nowrap'
              }}
            >
              <ArrowLeft size={14} />
              <span>ត្រឡប់ផ្ទាំងដើម</span>
            </button>
          )}
        </div>
      </div>

      {/* Clean Ready-for-Data Workspace Area */}
      <div
        style={{
          marginTop: 20,
          background: '#f8fafc',
          border: '1.5px dashed #cbd5e1',
          borderRadius: 14,
          padding: isMobile ? '28px 16px' : '42px 24px',
          textAlign: 'center',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 10
        }}
      >
        <div
          style={{
            width: 54,
            height: 54,
            borderRadius: '50%',
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 2px 6px rgba(15, 23, 42, 0.06)'
          }}
        >
          {renderModuleIcon(moduleItem.iconName, 24, moduleItem.accent)}
        </div>

        <div style={{ fontSize: isMobile ? 14.5 : 16, fontWeight: 800, color: '#1e293b' }}>
          ផ្ទាំង «{moduleItem.label}» ត្រៀមរួចរាល់សម្រាប់បញ្ចូលទិន្នន័យពិត
        </div>

        <p
          style={{
            margin: 0,
            maxWidth: 520,
            fontSize: isMobile ? 12.5 : 13.5,
            color: '#64748b',
            lineHeight: 1.65
          }}
        >
          {metadata?.school ? `${metadata.school} — ` : ''}
          នៅពេលបងផ្តល់គំរូឯកសារ ឬទិន្នន័យពិត យើងអាចបញ្ចូលតារាង ទម្រង់ក្រដាស A4 ព្រីន ទាញយក PDF / Word / Excel និង Sync Cloud ចូលក្នុងផ្ទាំងនេះបានភ្លាមៗ។
        </p>
      </div>
    </section>
  );
}
