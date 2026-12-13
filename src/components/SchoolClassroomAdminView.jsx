import React, { useState, useMemo, useCallback, useRef } from 'react';
import {
  Building2,
  Package,
  BarChart3,
  Plus,
  Edit3,
  Trash2,
  ArrowLeft,
  Search
} from 'lucide-react';
import KhmerRoyalDivider from './KhmerRoyalDivider';
import A4SheetScaler from './A4SheetScaler';
import JoinedExportBar from './JoinedExportBar';
import ReportSectionDrawer from './ReportSectionDrawer';
import { computePcDockedLayout } from '../utils/pcDockedLayout';
import { useDockedEditViewport } from '../utils/useDockedEditViewport';
import {
  INITIAL_SCHOOL_INVENTORY_2026,
  INITIAL_CLASS_INVENTORIES_2026,
  INITIAL_PRIMARY_STATS_2026
} from '../utils/schoolAdminData';
import { toKhmerDigits, parseKhmerNumber } from '../utils/khmerNumerals';
import { getBuddhistEra, getKhmerZodiac, getKhmerSak } from '../utils/khmerCalendar';
import { exportGenericAdminDocToWord } from '../utils/wordExporter';
import { exportGenericAdminSheetToExcel, exportMultiSheetAdminExcel } from '../utils/excelExporter';
import { exportElementToPdf } from '../utils/pdfExporter';
import {
  InlineActionCol,
  InlineActionTh,
  InlineActionTd,
  InlineActionBlankTd,
  InlineCellInput,
  InlineCellSelect
} from './InlineTableEditKit';

const SIEMREAP_FONT = "'Khmer OS Siemreap', 'Siemreap', 'Battambang', sans-serif";
const MOUL_FONT = "'Khmer OS Muol Light', 'Khmer OS Moul Light', 'Khmer OS Muol', 'Moul', serif";

const CLASS_KEYS = [
  { id: 'k', label: 'ថ្នាក់មត្តេយ្យ', short: 'មត្តេយ្យ' },
  { id: 'g1', label: 'ថ្នាក់ទី១', short: 'ទី១' },
  { id: 'g2', label: 'ថ្នាក់ទី២', short: 'ទី២' },
  { id: 'g3', label: 'ថ្នាក់ទី៣', short: 'ទី៣' }
];

const STATS_SHEETS = [
  { id: 'summary', label: 'ស្ថិតិសង្ខេបសាលា' },
  { id: 'mgmt', label: 'គណៈគ្រប់គ្រង+មន្ត្រី' },
  { id: 'teachers', label: 'ឈ្មោះគ្រូពុ.បឋម' },
  { id: 'k', label: 'សមណសិស្ស មត្តេយ្យ' },
  { id: 'g1', label: 'សមណសិស្ស ទី១' },
  { id: 'g2', label: 'សមណសិស្ស ទី២' },
  { id: 'g3', label: 'សមណសិស្ស ទី៣' }
];

function getSchoolAdminStorageKey(year = '2026') {
  const y = String(year || '2026').replace(/[^0-9]/g, '') || '2026';
  return `school-classroom-admin-${y}`;
}

function parseUsdValue(priceText) {
  const s = String(priceText || '').replace(/,/g, '').trim();
  const n = parseKhmerNumber(s);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

const thStyle = {
  fontFamily: MOUL_FONT,
  fontWeight: 400,
  fontSize: 10.8,
  lineHeight: 1.52,
  textAlign: 'center',
  verticalAlign: 'middle',
  padding: '5.5px 3px',
  color: '#000000',
  background: '#ffffff'
};

const thSubStyle = {
  ...thStyle,
  fontFamily: SIEMREAP_FONT,
  fontWeight: 700,
  fontSize: 10.5,
  lineHeight: 1.48,
  padding: '4.5px 2.5px'
};

const tdStyle = {
  fontFamily: SIEMREAP_FONT,
  fontWeight: 400,
  fontSize: 11.2,
  lineHeight: 1.52,
  verticalAlign: 'middle',
  padding: '4.5px 4px',
  color: '#000000',
  background: '#ffffff'
};

function OfficialSchoolLetterhead({ isLandscape, leftLines = [] }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
      <div style={{ width: isLandscape ? '40%' : '50%', textAlign: 'center', paddingTop: 14, lineHeight: 1.55 }}>
        {leftLines.map((line, i) => (
          <div
            key={i}
            style={{
              fontFamily: line.startsWith('លេខ') ? SIEMREAP_FONT : MOUL_FONT,
              fontWeight: 400,
              fontSize: line.startsWith('លេខ') ? 11.8 : isLandscape ? 12.2 : 11.8
            }}
          >
            {line}
          </div>
        ))}
      </div>
      <div style={{ width: isLandscape ? '38%' : '45%', textAlign: 'center', lineHeight: 1.5 }}>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: isLandscape ? 14.2 : 13.8 }}>ព្រះរាជាណាចក្រកម្ពុជា</div>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: isLandscape ? 13.2 : 12.8 }}>ជាតិ{'\u00A0\u00A0'}សាសនា{'\u00A0\u00A0'}ព្រះមហាក្សត្រ</div>
        <div style={{ marginTop: 2 }}><KhmerRoyalDivider width={108} height={8} color="#000000" /></div>
      </div>
    </div>
  );
}

// ============================================================================
// DOCUMENT 1: SCHOOL INVENTORY (52 ITEMS, A4 LANDSCAPE)
// ============================================================================
function OfficialSchoolInventoryDoc({
  id,
  items,
  activeYear = '2026',
  academicYearRange,
  totalUsd,
  useKhmerNumerals,
  canEdit = false,
  onInlineSaveRow = null,
  onDeleteRow = null
}) {
  const [editingRowId, setEditingRowId] = useState(null);
  const [rowDraft, setRowDraft] = useState(null);
  const fmt = (v) => (useKhmerNumerals ? toKhmerDigits(v) : String(v ?? ''));
  const yNum = parseInt(String(activeYear || '2026'), 10) || 2026;
  const beStr = fmt(getBuddhistEra(yNum));
  const zodiac = getKhmerZodiac(yNum);
  const sak = getKhmerSak(yNum);
  const totalUsdText = `$${fmt(totalUsd.toLocaleString('en-US'))}`;

  const canInline = Boolean(canEdit && onInlineSaveRow);
  const activeDraft =
    canInline && rowDraft && items.some((r) => r.id === rowDraft.rowId) ? rowDraft : null;
  const activeEditingId = activeDraft ? editingRowId : null;

  const closeEdit = () => {
    setEditingRowId(null);
    setRowDraft(null);
  };
  const commitEdit = () => {
    if (!activeDraft || !onInlineSaveRow) return closeEdit();
    onInlineSaveRow(activeDraft.rowId, activeDraft.values);
    closeEdit();
  };

  return (
    <div id={id} className="printable-document printable-document-landscape" data-orientation="landscape" style={{ background: '#ffffff', color: '#000000' }}>
        <OfficialSchoolLetterhead
          isLandscape
          leftLines={['មន្ទីរធម្មការ និងសាសនាខេត្តកំពង់ចាម', 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម', 'លេខ................................ព.ប.ហ.ណ']}
        />
        <div style={{ textAlign: 'center', marginBottom: 8 }}>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.5 }}>បញ្ជីសារពើភ័ណ្ឌសាលា</div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.5 }}>ឆ្នាំសិក្សា {academicYearRange}</div>
        </div>

        <table
          className={`official-grid official-grid-compact${canInline ? ' has-inline-action-col' : ''}`}
          style={{ width: '100%', tableLayout: 'fixed' }}
        >
          <colgroup>
            <col style={{ width: '3.5%' }} />
            <col style={{ width: '12.5%' }} />
            <col style={{ width: '17%' }} />
            <col style={{ width: '10.5%' }} />
            <col style={{ width: '10%' }} />
            <col style={{ width: '13%' }} />
            <col style={{ width: '9%' }} />
            <col style={{ width: '7%' }} />
            <col style={{ width: '7.5%' }} />
            <col style={{ width: '10%' }} />
            <InlineActionCol show={canInline} width={30} />
          </colgroup>
          <thead>
            <tr>
              <th rowSpan={2} style={thStyle}>ល.រ</th>
              <th rowSpan={2} style={thStyle}>តាមប្រភេទ</th>
              <th rowSpan={2} style={thStyle}>បរិយាយ</th>
              <th rowSpan={2} style={{ ...thStyle, whiteSpace: 'nowrap' }}>កាលបរិច្ឆេទ</th>
              <th colSpan={3} style={thStyle}>អត្តសញ្ញាណកម្ម</th>
              <th rowSpan={2} style={thStyle}>បរិមាណ</th>
              <th rowSpan={2} style={thStyle}>តម្លៃសរុប</th>
              <th rowSpan={2} style={thStyle}>ស្ថានភាព</th>
              <InlineActionTh show={canInline} rowSpan={2} width={30} />
            </tr>
            <tr>
              <th className="official-subth" style={thSubStyle}>អ្នកប្រើ</th>
              <th className="official-subth" style={thSubStyle}>លេខសម្គាល់</th>
              <th className="official-subth" style={thSubStyle}>លេខតាមចំនួន</th>
            </tr>
          </thead>
          <tbody>
            {items.map((r, idx) => {
              const isEditing = canInline && activeEditingId === r.id;
              const startEdit = (focus = 'description') => {
                if (!canInline || isEditing) return;
                setEditingRowId(r.id);
                setRowDraft({
                  rowId: r.id,
                  focus,
                  values: {
                    category: r.category || '',
                    description: r.description || '',
                    date: r.date || '',
                    location: r.location || '',
                    assetCode: r.assetCode || '',
                    serialCode: r.serialCode || '',
                    quantity: r.quantity || '',
                    priceText: r.priceText || '',
                    condition: r.condition || ''
                  }
                });
              };
              const setVal = (field, val) =>
                setRowDraft((prev) => (prev ? { ...prev, values: { ...prev.values, [field]: val } } : prev));
              const renderCell = (field, displayText, align = 'center', extraStyle = undefined) => (
                <td style={{ ...tdStyle, textAlign: align, padding: isEditing ? '2px 2px' : tdStyle.padding, ...extraStyle }}>
                  {isEditing && activeDraft ? (
                    <InlineCellInput
                      compact
                      align={align}
                      value={activeDraft.values[field]}
                      onChange={(v) => setVal(field, v)}
                      onEnter={commitEdit}
                      onEscape={closeEdit}
                      autoFocus={activeDraft.focus === field}
                    />
                  ) : (
                    displayText
                  )}
                </td>
              );
              return (
                <tr
                  key={r.id}
                  onDoubleClick={
                    canInline && !isEditing
                      ? (e) => {
                          const td = e.target.closest ? e.target.closest('td') : null;
                          const colIdx = td ? Array.prototype.indexOf.call(td.parentNode.children, td) : 2;
                          const fields = ['no', 'category', 'description', 'date', 'location', 'assetCode', 'serialCode', 'quantity', 'priceText', 'condition'];
                          const focus = fields[colIdx] && fields[colIdx] !== 'no' ? fields[colIdx] : 'description';
                          startEdit(focus);
                        }
                      : undefined
                  }
                  title={canInline && !isEditing ? 'ចុចពីរដងដើម្បីកែជួរនេះ' : undefined}
                  style={canInline && !isEditing ? { cursor: 'pointer' } : undefined}
                >
                  <td style={{ ...tdStyle, textAlign: 'center' }}>{fmt(idx + 1)}</td>
                  {renderCell('category', r.category, 'left')}
                  {renderCell('description', r.description, 'left')}
                  {renderCell('date', fmt(r.date), 'center', !isEditing ? { whiteSpace: 'nowrap', padding: '4.5px 2.5px' } : undefined)}
                  {renderCell('location', r.location, 'center')}
                  {renderCell('assetCode', r.assetCode, 'center')}
                  {renderCell('serialCode', r.serialCode, 'center')}
                  {renderCell('quantity', fmt(r.quantity), 'center')}
                  {renderCell('priceText', fmt(r.priceText), 'right')}
                  {renderCell('condition', r.condition, 'center')}
                  <InlineActionTd
                    show={canInline}
                    isEditing={isEditing}
                    onDone={commitEdit}
                    onDelete={onDeleteRow ? () => onDeleteRow(r) : null}
                  />
                </tr>
              );
            })}
            <tr>
              <td colSpan={8} className="official-subtotal-bold" style={{ ...tdStyle, fontWeight: 700, textAlign: 'center' }}>
                សរុបសម្ភារៈ ({fmt(items.length)} មុខ)
              </td>
              <td className="official-subtotal-bold" style={{ ...tdStyle, fontWeight: 700, textAlign: 'right' }}>
                {totalUsdText}
              </td>
              <td style={tdStyle} />
              <InlineActionBlankTd show={canInline} />
            </tr>
          </tbody>
        </table>

        <div className="signature-block avoid-break" style={{ display: 'flex', justifyContent: 'space-between', marginTop: 18, lineHeight: 1.65 }}>
          <div style={{ width: '46%', textAlign: 'center', paddingTop: 18 }}>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.2 }}>បានឃើញ និងឯកភាព</div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.6, marginTop: 6 }}>នាយកសាលា</div>
          </div>
          <div style={{ width: '46%', textAlign: 'center' }}>
            <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 11.8 }}>ថ្ងៃ............... ខែ............. ឆ្នាំ{zodiac} {sak} ព.ស.{beStr}</div>
            <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 11.8 }}>ត្រូវនឹងថ្ងៃទី......... ខែ......... ឆ្នាំ{fmt(yNum)}</div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.6, marginTop: 4 }}>អ្នកធ្វើតារាង</div>
          </div>
        </div>
    </div>
  );
}

// ============================================================================
// DOCUMENT 2: CLASSROOM INVENTORY (4 GRADES, A4 PORTRAIT)
// ============================================================================
function OfficialClassInventoryDoc({
  id,
  gradeLabel,
  items,
  activeYear = '2026',
  academicYearRange,
  useKhmerNumerals,
  canEdit = false,
  onInlineSaveRow = null,
  onDeleteRow = null
}) {
  const [editingRowId, setEditingRowId] = useState(null);
  const [rowDraft, setRowDraft] = useState(null);
  const fmt = (v) => (useKhmerNumerals ? toKhmerDigits(v) : String(v ?? ''));
  const yNum = parseInt(String(activeYear || '2026'), 10) || 2026;
  const beStr = fmt(getBuddhistEra(yNum));
  const zodiac = getKhmerZodiac(yNum);
  const sak = getKhmerSak(yNum);

  const canInline = Boolean(canEdit && onInlineSaveRow);
  const activeDraft =
    canInline && rowDraft && items.some((r) => r.id === rowDraft.rowId) ? rowDraft : null;
  const activeEditingId = activeDraft ? editingRowId : null;

  const closeEdit = () => {
    setEditingRowId(null);
    setRowDraft(null);
  };
  const commitEdit = () => {
    if (!activeDraft || !onInlineSaveRow) return closeEdit();
    onInlineSaveRow(activeDraft.rowId, activeDraft.values);
    closeEdit();
  };

  return (
    <div id={id} className="printable-document" data-orientation="portrait" style={{ background: '#ffffff', color: '#000000' }}>
        <OfficialSchoolLetterhead
          isLandscape={false}
          leftLines={['មន្ទីរធម្មការ និងសាសនាខេត្តកំពង់ចាម', 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង', 'ក្រុងកំពង់ចាម', 'លេខ................................ព.ប.ហ.ណ']}
        />
        <div style={{ textAlign: 'center', marginBottom: 8 }}>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.5 }}>បញ្ជីសារពើភ័ណ្ឌ</div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.6 }}>ឆ្នាំសិក្សា {academicYearRange}</div>
        </div>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13, marginBottom: 6 }}>{gradeLabel}</div>

        <table
          className={`official-grid${canInline ? ' has-inline-action-col' : ''}`}
          style={{ width: '100%', tableLayout: 'fixed' }}
        >
          <colgroup>
            <col style={{ width: '10%' }} />
            <col style={{ width: '50%' }} />
            <col style={{ width: '20%' }} />
            <col style={{ width: '20%' }} />
            <InlineActionCol show={canInline} width={30} />
          </colgroup>
          <thead>
            <tr>
              <th style={{ ...thStyle, fontSize: 12.2, padding: '6px 4px' }}>ល.រ</th>
              <th style={{ ...thStyle, fontSize: 12.2, padding: '6px 4px' }}>ឈ្មោះសម្ភារៈ</th>
              <th style={{ ...thStyle, fontSize: 12.2, padding: '6px 4px' }}>ចំនួន</th>
              <th style={{ ...thStyle, fontSize: 12.2, padding: '6px 4px' }}>ផ្សេងៗ</th>
              <InlineActionTh show={canInline} width={30} />
            </tr>
          </thead>
          <tbody>
            {items.map((r, idx) => {
              const isEditing = canInline && activeEditingId === r.id;
              const startEdit = (focus = 'name') => {
                if (!canInline || isEditing) return;
                setEditingRowId(r.id);
                setRowDraft({
                  rowId: r.id,
                  focus,
                  values: { name: r.name || '', quantity: r.quantity || '', note: r.note || '' }
                });
              };
              const setVal = (field, val) =>
                setRowDraft((prev) => (prev ? { ...prev, values: { ...prev.values, [field]: val } } : prev));
              return (
                <tr
                  key={r.id}
                  onDoubleClick={
                    canInline && !isEditing
                      ? (e) => {
                          const td = e.target.closest ? e.target.closest('td') : null;
                          const colIdx = td ? Array.prototype.indexOf.call(td.parentNode.children, td) : 1;
                          const fields = ['no', 'name', 'quantity', 'note'];
                          const focus = fields[colIdx] && fields[colIdx] !== 'no' ? fields[colIdx] : 'name';
                          startEdit(focus);
                        }
                      : undefined
                  }
                  title={canInline && !isEditing ? 'ចុចពីរដងដើម្បីកែជួរនេះ' : undefined}
                  style={canInline && !isEditing ? { cursor: 'pointer' } : undefined}
                >
                  <td style={{ ...tdStyle, fontSize: 12.6, padding: '5px 6px', textAlign: 'center' }}>{fmt(idx + 1)}</td>
                  <td style={{ ...tdStyle, fontSize: 12.6, padding: isEditing ? '3px 4px' : '5px 6px', textAlign: 'left' }}>
                    {isEditing && activeDraft ? (
                      <InlineCellInput
                        align="left"
                        value={activeDraft.values.name}
                        onChange={(v) => setVal('name', v)}
                        onEnter={commitEdit}
                        onEscape={closeEdit}
                        autoFocus={activeDraft.focus === 'name'}
                      />
                    ) : (
                      r.name
                    )}
                  </td>
                  <td style={{ ...tdStyle, fontSize: 12.6, padding: isEditing ? '3px 4px' : '5px 6px', textAlign: 'center' }}>
                    {isEditing && activeDraft ? (
                      <InlineCellInput
                        align="center"
                        value={activeDraft.values.quantity}
                        onChange={(v) => setVal('quantity', v)}
                        onEnter={commitEdit}
                        onEscape={closeEdit}
                        autoFocus={activeDraft.focus === 'quantity'}
                      />
                    ) : (
                      fmt(r.quantity)
                    )}
                  </td>
                  <td style={{ ...tdStyle, fontSize: 12.6, padding: isEditing ? '3px 4px' : '5px 6px', textAlign: 'center' }}>
                    {isEditing && activeDraft ? (
                      <InlineCellInput
                        align="center"
                        value={activeDraft.values.note}
                        onChange={(v) => setVal('note', v)}
                        onEnter={commitEdit}
                        onEscape={closeEdit}
                        autoFocus={activeDraft.focus === 'note'}
                      />
                    ) : (
                      r.note
                    )}
                  </td>
                  <InlineActionTd
                    show={canInline}
                    isEditing={isEditing}
                    onDone={commitEdit}
                    onDelete={onDeleteRow ? () => onDeleteRow(r) : null}
                  />
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="signature-block avoid-break" style={{ display: 'flex', justifyContent: 'space-between', marginTop: 22, lineHeight: 1.65 }}>
          <div style={{ width: '48%', textAlign: 'center', paddingTop: 18 }}>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.2 }}>បានឃើញ និងឯកភាព</div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.8, marginTop: 6 }}>នាយកសាលា</div>
          </div>
          <div style={{ width: '48%', textAlign: 'center' }}>
            <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 11.8 }}>ថ្ងៃ............... ខែ............. ឆ្នាំ{zodiac} {sak} ព.ស.{beStr}</div>
            <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 11.8 }}>ត្រូវនឹងថ្ងៃទី......... ខែ......... ឆ្នាំ{fmt(yNum)}</div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.8, marginTop: 4 }}>គ្រូបន្ទុកថ្នាក់</div>
          </div>
        </div>
    </div>
  );
}

// ============================================================================
// DOCUMENT 3: PRIMARY SCHOOL STATISTICS (7 SHEETS, A4 LANDSCAPE)
// ============================================================================
function OfficialPrimaryStatsDoc({
  id,
  stats,
  activeSheet,
  activeYear = '2026',
  academicYearRange,
  useKhmerNumerals,
  canEdit = false,
  onInlineSaveStatsRow = null,
  onDeleteStatsRow = null
}) {
  const [editState, setEditState] = useState(null); // { sheet, rowId, focus, values }
  const fmt = (v) => (useKhmerNumerals ? toKhmerDigits(v) : String(v ?? ''));
  const yNum = parseInt(String(activeYear || '2026'), 10) || 2026;
  const beStr = fmt(getBuddhistEra(yNum));
  const kCount = (stats.students?.k || []).length;
  const g1Count = (stats.students?.g1 || []).length;
  const g2Count = (stats.students?.g2 || []).length;
  const g3Count = (stats.students?.g3 || []).length;
  const totalStudents = kCount + g1Count + g2Count + g3Count;

  const mgmt = stats.managementStaff || [];
  const countMgmtType = (type) => mgmt.filter((m) => m.staffType === type).length;
  const nichPhatCount = countMgmtType('និច្ចភត្ត');
  const krabKhanCount = countMgmtType('ក្របខណ្ឌ');
  const contractCount = countMgmtType('កិច្ចសន្យា');
  const volunteerCount = countMgmtType('ស្ម័គ្រចិត្ត');

  const canInline = Boolean(canEdit && onInlineSaveStatsRow);
  const activeEdit = canInline && editState && editState.sheet === activeSheet ? editState : null;
  const closeEdit = () => setEditState(null);
  const commitEdit = () => {
    if (!activeEdit || !onInlineSaveStatsRow) return closeEdit();
    onInlineSaveStatsRow(activeEdit.sheet, activeEdit.rowId, activeEdit.values);
    closeEdit();
  };
  const setVal = (field, val) =>
    setEditState((prev) => (prev ? { ...prev, values: { ...prev.values, [field]: val } } : prev));

  return (
    <div id={id} className="printable-document printable-document-landscape" data-orientation="landscape" style={{ background: '#ffffff', color: '#000000' }}>
        <OfficialSchoolLetterhead
          isLandscape
          leftLines={['ក្រសួងធម្មការនិងសាសនា', 'មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម']}
        />

        {/* Sheet 1: ស្ថិតិសង្ខេបសាលា */}
        {activeSheet === 'summary' && (() => {
          const isEditingSum = Boolean(activeEdit && activeEdit.rowId === 'summary');
          return (
            <>
              <div style={{ textAlign: 'center', marginBottom: 10 }}>
                <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13.8 }}>
                  តារាងស្ថិតិសង្ខេប ថ្នាក់រៀន សមណសិស្ស សិស្ស និងគ្រូ នៃសាលា{stats.schoolName}
                </div>
                <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.2 }}>
                  សម្រាប់ឆ្នាំសិក្សា ព.ស.{beStr} គ.ស.{academicYearRange}
                </div>
              </div>
              <table
                className={`official-grid official-grid-compact${canInline ? ' has-inline-action-col' : ''}`}
                style={{ width: '100%', tableLayout: 'fixed' }}
              >
                <colgroup>
                  <col style={{ width: '3%' }} />
                  <col style={{ width: '14%' }} />
                  <col style={{ width: '7%' }} />
                  <col style={{ width: '7.5%' }} />
                  <col style={{ width: '7.5%' }} />
                  <col style={{ width: '4.5%' }} />
                  <col style={{ width: '3.6%' }} />
                  <col style={{ width: '3.9%' }} />
                  <col style={{ width: '3.6%' }} />
                  <col style={{ width: '3.9%' }} />
                  <col style={{ width: '3.6%' }} />
                  <col style={{ width: '3.9%' }} />
                  <col style={{ width: '3.6%' }} />
                  <col style={{ width: '3.9%' }} />
                  <col style={{ width: '3.8%' }} />
                  <col style={{ width: '4.2%' }} />
                  <col style={{ width: '3.7%' }} />
                  <col style={{ width: '3.7%' }} />
                  <col style={{ width: '3.7%' }} />
                  <col style={{ width: '3.7%' }} />
                  <col style={{ width: '3.7%' }} />
                  <InlineActionCol show={canInline} width={30} />
                </colgroup>
                <thead>
                  <tr>
                    <th rowSpan={3} style={{ ...thStyle, fontSize: 9.8, padding: '5px 1.5px' }}>ល.រ</th>
                    <th rowSpan={3} style={{ ...thStyle, fontSize: 10, padding: '5px 2px' }}>ឈ្មោះសាលា</th>
                    <th colSpan={3} style={{ ...thStyle, fontSize: 10 }}>ទីតាំងសាលា</th>
                    <th rowSpan={3} style={{ ...thStyle, fontSize: 9.6, padding: '5px 1.5px' }}>អគារ</th>
                    <th colSpan={10} style={{ ...thStyle, fontSize: 10 }}>ចំនួនថ្នាក់ និងសិស្ស</th>
                    <th colSpan={5} style={{ ...thStyle, fontSize: 10 }}>ប្រភេទគ្រូ</th>
                    <InlineActionTh show={canInline} rowSpan={3} width={30} />
                  </tr>
                  <tr>
                    <th rowSpan={2} className="official-subth" style={{ ...thSubStyle, fontSize: 9.8 }}>វត្ត</th>
                    <th rowSpan={2} className="official-subth" style={{ ...thSubStyle, fontSize: 9.8 }}>សង្កាត់</th>
                    <th rowSpan={2} className="official-subth" style={{ ...thSubStyle, fontSize: 9.8 }}>ក្រុង</th>
                    <th colSpan={2} className="official-subth" style={{ ...thSubStyle, fontSize: 9.6 }}>មត្តេយ្យ</th>
                    <th colSpan={2} className="official-subth" style={{ ...thSubStyle, fontSize: 9.6 }}>ទី១</th>
                    <th colSpan={2} className="official-subth" style={{ ...thSubStyle, fontSize: 9.6 }}>ទី២</th>
                    <th colSpan={2} className="official-subth" style={{ ...thSubStyle, fontSize: 9.6 }}>ទី៣</th>
                    <th colSpan={2} className="official-subth" style={{ ...thSubStyle, fontSize: 9.6 }}>សរុប</th>
                    <th rowSpan={2} className="official-subth" style={{ ...thSubStyle, fontSize: 9.2, padding: '4px 1px' }}>និច្ចភត្ត</th>
                    <th rowSpan={2} className="official-subth" style={{ ...thSubStyle, fontSize: 9.2, padding: '4px 1px' }}>ក្របខណ្ឌ</th>
                    <th rowSpan={2} className="official-subth" style={{ ...thSubStyle, fontSize: 9.2, padding: '4px 1px' }}>កិច្ចសន្យា</th>
                    <th rowSpan={2} className="official-subth" style={{ ...thSubStyle, fontSize: 9.2, padding: '4px 1px' }}>ស្ម័គ្រចិត្ត</th>
                    <th rowSpan={2} className="official-subth" style={{ ...thSubStyle, fontSize: 9.2, padding: '4px 1px' }}>សរុប</th>
                  </tr>
                  <tr>
                    {['ថ្នាក់', 'សិស្ស', 'ថ្នាក់', 'សិស្ស', 'ថ្នាក់', 'សិស្ស', 'ថ្នាក់', 'សិស្ស', 'ថ្នាក់', 'សិស្ស'].map((lbl, i) => (
                      <th key={i} className="official-subth" style={{ ...thSubStyle, fontSize: 9.2, padding: '4px 1px' }}>{lbl}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr
                    onDoubleClick={
                      canInline && !isEditingSum
                        ? (e) => {
                            const td = e.target.closest ? e.target.closest('td') : null;
                            const colIdx = td ? Array.prototype.indexOf.call(td.parentNode.children, td) : 1;
                            const map = { 1: 'schoolName', 2: 'pagodaName', 3: 'commune', 4: 'district', 5: 'buildingsCount' };
                            setEditState({
                              sheet: 'summary',
                              rowId: 'summary',
                              focus: map[colIdx] || 'schoolName',
                              values: {
                                schoolName: stats.schoolName || '',
                                pagodaName: stats.pagodaName || '',
                                commune: stats.commune || '',
                                district: stats.district || '',
                                buildingsCount: String(stats.buildingsCount || 2)
                              }
                            });
                          }
                        : undefined
                    }
                    title={canInline && !isEditingSum ? 'ចុចពីរដងដើម្បីកែព័ត៌មានសាលា' : undefined}
                    style={canInline && !isEditingSum ? { cursor: 'pointer' } : undefined}
                  >
                    <td style={{ ...tdStyle, textAlign: 'center' }}>{fmt(1)}</td>
                    <td style={{ ...tdStyle, textAlign: 'left', padding: isEditingSum ? '2px 2px' : tdStyle.padding }}>
                      {isEditingSum ? (
                        <InlineCellInput compact align="left" value={activeEdit.values.schoolName} onChange={(v) => setVal('schoolName', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'schoolName'} />
                      ) : stats.schoolName}
                    </td>
                    <td style={{ ...tdStyle, textAlign: 'center', padding: isEditingSum ? '2px 2px' : tdStyle.padding }}>
                      {isEditingSum ? (
                        <InlineCellInput compact align="center" value={activeEdit.values.pagodaName} onChange={(v) => setVal('pagodaName', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'pagodaName'} />
                      ) : stats.pagodaName}
                    </td>
                    <td style={{ ...tdStyle, textAlign: 'center', padding: isEditingSum ? '2px 2px' : tdStyle.padding }}>
                      {isEditingSum ? (
                        <InlineCellInput compact align="center" value={activeEdit.values.commune} onChange={(v) => setVal('commune', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'commune'} />
                      ) : stats.commune}
                    </td>
                    <td style={{ ...tdStyle, textAlign: 'center', padding: isEditingSum ? '2px 2px' : tdStyle.padding }}>
                      {isEditingSum ? (
                        <InlineCellInput compact align="center" value={activeEdit.values.district} onChange={(v) => setVal('district', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'district'} />
                      ) : stats.district}
                    </td>
                    <td style={{ ...tdStyle, textAlign: 'center', padding: isEditingSum ? '2px 2px' : tdStyle.padding }}>
                      {isEditingSum ? (
                        <InlineCellInput compact align="center" inputMode="numeric" value={activeEdit.values.buildingsCount} onChange={(v) => setVal('buildingsCount', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'buildingsCount'} />
                      ) : fmt(stats.buildingsCount || 2)}
                    </td>
                    <td style={{ ...tdStyle, textAlign: 'center' }}>{fmt(1)}</td>
                    <td style={{ ...tdStyle, textAlign: 'center' }}>{fmt(kCount)}</td>
                    <td style={{ ...tdStyle, textAlign: 'center' }}>{fmt(1)}</td>
                    <td style={{ ...tdStyle, textAlign: 'center' }}>{fmt(g1Count)}</td>
                    <td style={{ ...tdStyle, textAlign: 'center' }}>{fmt(1)}</td>
                    <td style={{ ...tdStyle, textAlign: 'center' }}>{fmt(g2Count)}</td>
                    <td style={{ ...tdStyle, textAlign: 'center' }}>{fmt(1)}</td>
                    <td style={{ ...tdStyle, textAlign: 'center' }}>{fmt(g3Count)}</td>
                    <td className="official-subtotal-bold" style={{ ...tdStyle, textAlign: 'center', fontWeight: 700 }}>{fmt(4)}</td>
                    <td className="official-subtotal-bold" style={{ ...tdStyle, textAlign: 'center', fontWeight: 700 }}>{fmt(totalStudents)}</td>
                    <td style={{ ...tdStyle, textAlign: 'center' }}>{fmt(nichPhatCount)}</td>
                    <td style={{ ...tdStyle, textAlign: 'center' }}>{fmt(krabKhanCount)}</td>
                    <td style={{ ...tdStyle, textAlign: 'center' }}>{fmt(contractCount)}</td>
                    <td style={{ ...tdStyle, textAlign: 'center' }}>{fmt(volunteerCount)}</td>
                    <td className="official-subtotal-bold" style={{ ...tdStyle, textAlign: 'center', fontWeight: 700 }}>{fmt(mgmt.length)}</td>
                    <InlineActionTd show={canInline} isEditing={isEditingSum} onDone={commitEdit} onDelete={null} />
                  </tr>
                </tbody>
              </table>
            </>
          );
        })()}

        {/* Sheet 2: គណៈគ្រប់គ្រង+មន្ត្រី */}
        {activeSheet === 'mgmt' && (
          <>
            <div style={{ textAlign: 'center', marginBottom: 10 }}>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14 }}>
                បញ្ជីរាយនាមគណៈគ្រប់គ្រង និងមន្ត្រីនៃសាលា{stats.schoolName}
              </div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.2 }}>
                សម្រាប់ឆ្នាំសិក្សា ព.ស.{beStr} គ.ស.{academicYearRange}
              </div>
            </div>
            <table
              className={`official-grid official-grid-compact${canInline ? ' has-inline-action-col' : ''}`}
              style={{ width: '100%', tableLayout: 'fixed' }}
            >
              <colgroup>
                <col style={{ width: '3.5%' }} />
                <col style={{ width: '14.5%' }} />
                <col style={{ width: '6.5%' }} />
                <col style={{ width: '9.5%' }} />
                <col style={{ width: '9%' }} />
                <col style={{ width: '8%' }} />
                <col style={{ width: '8%' }} />
                <col style={{ width: '12%' }} />
                <col style={{ width: '5.5%' }} />
                <col style={{ width: '5.5%' }} />
                <col style={{ width: '5.5%' }} />
                <col style={{ width: '5.5%' }} />
                <col style={{ width: '7%' }} />
                <InlineActionCol show={canInline} width={30} />
              </colgroup>
              <thead>
                <tr>
                  <th rowSpan={2} style={thStyle}>ល.រ</th>
                  <th rowSpan={2} style={thStyle}>គោត្តនាម-នាម</th>
                  <th rowSpan={2} style={thStyle}>ភេទ</th>
                  <th rowSpan={2} style={thStyle}>ថ្ងៃខែឆ្នាំកំណើត</th>
                  <th colSpan={3} style={thStyle}>ទីកន្លែងបម្រើការងារ</th>
                  <th rowSpan={2} style={thStyle}>តួនាទី</th>
                  <th colSpan={4} style={thStyle}>ប្រភេទមន្ត្រី</th>
                  <th rowSpan={2} style={thStyle}>ផ្សេងៗ</th>
                  <InlineActionTh show={canInline} rowSpan={2} width={30} />
                </tr>
                <tr>
                  <th className="official-subth" style={thSubStyle}>សាលា</th>
                  <th className="official-subth" style={thSubStyle}>សង្កាត់</th>
                  <th className="official-subth" style={thSubStyle}>ក្រុង</th>
                  <th className="official-subth" style={{ ...thSubStyle, fontSize: 10 }}>ក្របខណ្ឌ</th>
                  <th className="official-subth" style={{ ...thSubStyle, fontSize: 10 }}>និច្ចភត្ត</th>
                  <th className="official-subth" style={{ ...thSubStyle, fontSize: 10 }}>កិច្ចសន្យា</th>
                  <th className="official-subth" style={{ ...thSubStyle, fontSize: 10 }}>ស្ម័គ្រចិត្ត</th>
                </tr>
              </thead>
              <tbody>
                {mgmt.map((r, i) => {
                  const isEditing = Boolean(activeEdit && activeEdit.rowId === r.id);
                  const curStaffType = isEditing ? activeEdit.values.staffType : r.staffType;
                  return (
                    <tr
                      key={r.id}
                      onDoubleClick={
                        canInline && !isEditing
                          ? (e) => {
                              const td = e.target.closest ? e.target.closest('td') : null;
                              const colIdx = td ? Array.prototype.indexOf.call(td.parentNode.children, td) : 1;
                              const fields = ['no', 'name', 'gender', 'dob', 'schoolShort', 'commune', 'district', 'role', 't1', 't2', 't3', 't4', 'note'];
                              const focus = fields[colIdx] && !['no', 't1', 't2', 't3', 't4'].includes(fields[colIdx]) ? fields[colIdx] : 'name';
                              setEditState({
                                sheet: 'mgmt',
                                rowId: r.id,
                                focus,
                                values: {
                                  name: r.name || '',
                                  gender: r.gender || 'បព្វជិត',
                                  dob: r.dob || '',
                                  schoolShort: r.schoolShort || '',
                                  commune: r.commune || '',
                                  district: r.district || '',
                                  role: r.role || '',
                                  staffType: r.staffType || 'ស្ម័គ្រចិត្ត',
                                  note: r.note || ''
                                }
                              });
                            }
                          : undefined
                      }
                      title={canInline && !isEditing ? 'ចុចពីរដងដើម្បីកែជួរនេះ' : undefined}
                      style={canInline && !isEditing ? { cursor: 'pointer' } : undefined}
                    >
                      <td style={{ ...tdStyle, textAlign: 'center' }}>{fmt(i + 1)}</td>
                      <td style={{ ...tdStyle, textAlign: 'left', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="left" value={activeEdit.values.name} onChange={(v) => setVal('name', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'name'} /> : r.name}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellSelect compact align="center" value={activeEdit.values.gender} options={['បព្វជិត', 'ប្រុស', 'ស្រី']} onChange={(v) => setVal('gender', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'gender'} /> : r.gender}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.dob} onChange={(v) => setVal('dob', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'dob'} /> : fmt(r.dob)}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.schoolShort} onChange={(v) => setVal('schoolShort', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'schoolShort'} /> : r.schoolShort}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.commune} onChange={(v) => setVal('commune', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'commune'} /> : r.commune}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.district} onChange={(v) => setVal('district', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'district'} /> : r.district}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'left', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="left" value={activeEdit.values.role} onChange={(v) => setVal('role', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'role'} /> : r.role}
                      </td>
                      {['ក្របខណ្ឌ', 'និច្ចភត្ត', 'កិច្ចសន្យា', 'ស្ម័គ្រចិត្ត'].map((tName) => (
                        <td
                          key={tName}
                          className="official-subtotal-bold"
                          onClick={isEditing ? () => setVal('staffType', tName) : undefined}
                          title={isEditing ? `ចុចជ្រើសរើស «${tName}»` : undefined}
                          style={{
                            ...tdStyle,
                            textAlign: 'center',
                            fontWeight: 700,
                            cursor: isEditing ? 'pointer' : undefined,
                            background: isEditing && curStaffType === tName ? '#fef3c7' : tdStyle.background
                          }}
                        >
                          {curStaffType === tName ? '✔' : isEditing ? '○' : ''}
                        </td>
                      ))}
                      <td style={{ ...tdStyle, textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.note} onChange={(v) => setVal('note', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'note'} /> : r.note}
                      </td>
                      <InlineActionTd
                        show={canInline}
                        isEditing={isEditing}
                        onDone={commitEdit}
                        onDelete={onDeleteStatsRow ? () => onDeleteStatsRow('mgmt', r) : null}
                      />
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </>
        )}

        {/* Sheet 3: ឈ្មោះគ្រូពុ.បឋម */}
        {activeSheet === 'teachers' && (
          <>
            <div style={{ textAlign: 'center', marginBottom: 10 }}>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14 }}>
                បញ្ជីរាយព្រះនាម-នាមគ្រូបង្រៀននៅសាលា{stats.schoolName}
              </div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.2 }}>
                សម្រាប់ឆ្នាំសិក្សា ព.ស.{beStr} គ.ស.{academicYearRange}
              </div>
            </div>
            <table
              className={`official-grid official-grid-compact${canInline ? ' has-inline-action-col' : ''}`}
              style={{ width: '100%', tableLayout: 'fixed' }}
            >
              <colgroup>
                <col style={{ width: '3.5%' }} />
                <col style={{ width: '14.5%' }} />
                <col style={{ width: '6.5%' }} />
                <col style={{ width: '9.5%' }} />
                <col style={{ width: '8%' }} />
                <col style={{ width: '7.5%' }} />
                <col style={{ width: '7.5%' }} />
                <col style={{ width: '9%' }} />
                <col style={{ width: '10.5%' }} />
                <col style={{ width: '5.5%' }} />
                <col style={{ width: '5.5%' }} />
                <col style={{ width: '5.5%' }} />
                <col style={{ width: '7%' }} />
                <InlineActionCol show={canInline} width={30} />
              </colgroup>
              <thead>
                <tr>
                  <th rowSpan={2} style={thStyle}>ល.រ</th>
                  <th rowSpan={2} style={thStyle}>គោត្តនាម-នាម</th>
                  <th rowSpan={2} style={thStyle}>ភេទ</th>
                  <th rowSpan={2} style={thStyle}>ថ្ងៃខែឆ្នាំកំណើត</th>
                  <th colSpan={3} style={thStyle}>ទីកន្លែងបង្រៀន</th>
                  <th rowSpan={2} style={thStyle}>កម្រិតវប្បធម៌</th>
                  <th rowSpan={2} style={thStyle}>មុខវិជ្ជាបង្រៀន</th>
                  <th colSpan={3} style={thStyle}>ប្រភេទគ្រូ</th>
                  <th rowSpan={2} style={thStyle}>ផ្សេងៗ</th>
                  <InlineActionTh show={canInline} rowSpan={2} width={30} />
                </tr>
                <tr>
                  <th className="official-subth" style={thSubStyle}>សាលា</th>
                  <th className="official-subth" style={thSubStyle}>សង្កាត់</th>
                  <th className="official-subth" style={thSubStyle}>ក្រុង</th>
                  <th className="official-subth" style={{ ...thSubStyle, fontSize: 10 }}>ក្របខណ្ឌ</th>
                  <th className="official-subth" style={{ ...thSubStyle, fontSize: 10 }}>កិច្ចសន្យា</th>
                  <th className="official-subth" style={{ ...thSubStyle, fontSize: 10 }}>ស្ម័គ្រចិត្ត</th>
                </tr>
              </thead>
              <tbody>
                {(stats.teachers || []).map((r, i) => {
                  const isEditing = Boolean(activeEdit && activeEdit.rowId === r.id);
                  const curTeacherType = isEditing ? activeEdit.values.teacherType : r.teacherType;
                  return (
                    <tr
                      key={r.id}
                      onDoubleClick={
                        canInline && !isEditing
                          ? (e) => {
                              const td = e.target.closest ? e.target.closest('td') : null;
                              const colIdx = td ? Array.prototype.indexOf.call(td.parentNode.children, td) : 1;
                              const fields = ['no', 'name', 'gender', 'dob', 'schoolShort', 'commune', 'district', 'education', 'subject', 't1', 't2', 't3', 'note'];
                              const focus = fields[colIdx] && !['no', 't1', 't2', 't3'].includes(fields[colIdx]) ? fields[colIdx] : 'name';
                              setEditState({
                                sheet: 'teachers',
                                rowId: r.id,
                                focus,
                                values: {
                                  name: r.name || '',
                                  gender: r.gender || 'បព្វជិត',
                                  dob: r.dob || '',
                                  schoolShort: r.schoolShort || '',
                                  commune: r.commune || '',
                                  district: r.district || '',
                                  education: r.education || '',
                                  subject: r.subject || '',
                                  teacherType: r.teacherType || 'ស្ម័គ្រចិត្ត',
                                  note: r.note || ''
                                }
                              });
                            }
                          : undefined
                      }
                      title={canInline && !isEditing ? 'ចុចពីរដងដើម្បីកែជួរនេះ' : undefined}
                      style={canInline && !isEditing ? { cursor: 'pointer' } : undefined}
                    >
                      <td style={{ ...tdStyle, textAlign: 'center' }}>{fmt(i + 1)}</td>
                      <td style={{ ...tdStyle, textAlign: 'left', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="left" value={activeEdit.values.name} onChange={(v) => setVal('name', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'name'} /> : r.name}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellSelect compact align="center" value={activeEdit.values.gender} options={['បព្វជិត', 'ប្រុស', 'ស្រី']} onChange={(v) => setVal('gender', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'gender'} /> : r.gender}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.dob} onChange={(v) => setVal('dob', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'dob'} /> : fmt(r.dob)}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.schoolShort} onChange={(v) => setVal('schoolShort', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'schoolShort'} /> : r.schoolShort}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.commune} onChange={(v) => setVal('commune', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'commune'} /> : r.commune}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.district} onChange={(v) => setVal('district', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'district'} /> : r.district}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.education} onChange={(v) => setVal('education', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'education'} /> : r.education}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.subject} onChange={(v) => setVal('subject', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'subject'} /> : r.subject}
                      </td>
                      {['ក្របខណ្ឌ', 'កិច្ចសន្យា', 'ស្ម័គ្រចិត្ត'].map((tName) => (
                        <td
                          key={tName}
                          className="official-subtotal-bold"
                          onClick={isEditing ? () => setVal('teacherType', tName) : undefined}
                          title={isEditing ? `ចុចជ្រើសរើស «${tName}»` : undefined}
                          style={{
                            ...tdStyle,
                            textAlign: 'center',
                            fontWeight: 700,
                            cursor: isEditing ? 'pointer' : undefined,
                            background: isEditing && curTeacherType === tName ? '#fef3c7' : tdStyle.background
                          }}
                        >
                          {curTeacherType === tName ? '✔' : isEditing ? '○' : ''}
                        </td>
                      ))}
                      <td style={{ ...tdStyle, textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.note} onChange={(v) => setVal('note', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'note'} /> : r.note}
                      </td>
                      <InlineActionTd
                        show={canInline}
                        isEditing={isEditing}
                        onDone={commitEdit}
                        onDelete={onDeleteStatsRow ? () => onDeleteStatsRow('teachers', r) : null}
                      />
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </>
        )}

        {/* Sheets 4-7: សមណសិស្ស ៤ ថ្នាក់ */}
        {['k', 'g1', 'g2', 'g3'].includes(activeSheet) && (
          <>
            <div style={{ textAlign: 'center', marginBottom: 8 }}>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13.8 }}>
                បញ្ជីរាយព្រះនាម-នាមសមណសិស្ស/សិស្ស នៅសាលា{stats.schoolName}
              </div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.2 }}>
                សម្រាប់ឆ្នាំសិក្សា ព.ស.{beStr} គ.ស.{academicYearRange}
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.2, marginBottom: 5 }}>
              <span>ក្រុងកំពង់ចាម វត្តខេមវ័ន(បឹងស្នាយ)</span>
              <span>{CLASS_KEYS.find((c) => c.id === activeSheet)?.label}</span>
            </div>
            <table
              className={`official-grid official-grid-compact${canInline ? ' has-inline-action-col' : ''}`}
              style={{ width: '100%', tableLayout: 'fixed' }}
            >
              <colgroup>
                <col style={{ width: '4.5%' }} />
                <col style={{ width: '19.5%' }} />
                <col style={{ width: '8%' }} />
                <col style={{ width: '11.5%' }} />
                <col style={{ width: '5.5%' }} />
                <col style={{ width: '13.5%' }} />
                <col style={{ width: '13.5%' }} />
                <col style={{ width: '14%' }} />
                <col style={{ width: '10%' }} />
                <InlineActionCol show={canInline} width={30} />
              </colgroup>
              <thead>
                <tr>
                  <th rowSpan={2} style={thStyle}>ល.រ</th>
                  <th rowSpan={2} style={thStyle}>គោត្តនាម-នាម</th>
                  <th rowSpan={2} style={thStyle}>ភេទ</th>
                  <th rowSpan={2} style={thStyle}>ថ្ងៃខែឆ្នាំកំណើត</th>
                  <th rowSpan={2} style={thStyle}>អាយុ</th>
                  <th colSpan={3} style={thStyle}>ទីកន្លែងកំណើត</th>
                  <th rowSpan={2} style={thStyle}>ផ្សេងៗ</th>
                  <InlineActionTh show={canInline} rowSpan={2} width={30} />
                </tr>
                <tr>
                  <th className="official-subth" style={thSubStyle}>ឃុំ/សង្កាត់</th>
                  <th className="official-subth" style={thSubStyle}>ក្រុង/ស្រុក</th>
                  <th className="official-subth" style={thSubStyle}>រាជធានី/ខេត្ត</th>
                </tr>
              </thead>
              <tbody>
                {(stats.students?.[activeSheet] || []).map((r, i) => {
                  const isEditing = Boolean(activeEdit && activeEdit.rowId === r.id);
                  return (
                    <tr
                      key={r.id}
                      onDoubleClick={
                        canInline && !isEditing
                          ? (e) => {
                              const td = e.target.closest ? e.target.closest('td') : null;
                              const colIdx = td ? Array.prototype.indexOf.call(td.parentNode.children, td) : 1;
                              const fields = ['no', 'name', 'gender', 'dob', 'age', 'commune', 'district', 'province', 'note'];
                              const focus = fields[colIdx] && fields[colIdx] !== 'no' ? fields[colIdx] : 'name';
                              setEditState({
                                sheet: activeSheet,
                                rowId: r.id,
                                focus,
                                values: {
                                  name: r.name || '',
                                  gender: r.gender || 'បព្វជិត',
                                  dob: r.dob || '',
                                  age: r.age || '',
                                  commune: r.commune || '',
                                  district: r.district || '',
                                  province: r.province || '',
                                  note: r.note || ''
                                }
                              });
                            }
                          : undefined
                      }
                      title={canInline && !isEditing ? 'ចុចពីរដងដើម្បីកែជួរនេះ' : undefined}
                      style={canInline && !isEditing ? { cursor: 'pointer' } : undefined}
                    >
                      <td style={{ ...tdStyle, textAlign: 'center' }}>{fmt(i + 1)}</td>
                      <td style={{ ...tdStyle, textAlign: 'left', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="left" value={activeEdit.values.name} onChange={(v) => setVal('name', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'name'} /> : r.name}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellSelect compact align="center" value={activeEdit.values.gender} options={['បព្វជិត', 'ប្រុស', 'ស្រី']} onChange={(v) => setVal('gender', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'gender'} /> : r.gender}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.dob} onChange={(v) => setVal('dob', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'dob'} /> : fmt(r.dob)}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.age} onChange={(v) => setVal('age', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'age'} /> : fmt(r.age)}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.commune} onChange={(v) => setVal('commune', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'commune'} /> : r.commune}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.district} onChange={(v) => setVal('district', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'district'} /> : r.district}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.province} onChange={(v) => setVal('province', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'province'} /> : r.province}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.note} onChange={(v) => setVal('note', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'note'} /> : r.note}
                      </td>
                      <InlineActionTd
                        show={canInline}
                        isEditing={isEditing}
                        onDone={commitEdit}
                        onDelete={onDeleteStatsRow ? () => onDeleteStatsRow('stats_student', r) : null}
                      />
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </>
        )}
    </div>
  );
}

const inputStyle = { width: '100%', height: 36, padding: '0 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, fontFamily: 'inherit', boxSizing: 'border-box', background: '#ffffff', color: '#0f172a' };
const labelStyle = { display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 4 };

export default function SchoolClassroomAdminView({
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
  const [mainTab, setMainTab] = useState('school_inv'); // 'school_inv' | 'class_inv' | 'stats'
  const [classInvKey, setClassInvKey] = useState('k');
  const [statsSheet, setStatsSheet] = useState('summary');
  const [searchQuery, setSearchQuery] = useState('');
  const [roomFilter, setRoomFilter] = useState('all');
  const [modal, setModal] = useState(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const toastRef = useRef(null);
  const { viewportWidth, headerHeight } = useDockedEditViewport(isMobile);

  const isDrawerOpen = Boolean(canEdit && modal && !isExportingPdf);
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

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    if (toastRef.current) clearTimeout(toastRef.current);
    toastRef.current = setTimeout(() => setToastMsg(''), 2600);
  }, []);

  const yNum = parseInt(String(activeYear || '2026'), 10) || 2026;
  const fmtNum = (n) => (useKhmerNumerals ? toKhmerDigits(n) : String(n));
  const academicYearRange = `${fmtNum(yNum)}-${fmtNum(yNum + 1)}`;

  const storageKey = getSchoolAdminStorageKey(activeYear);
  const rawSaved = adminReports?.[storageKey] || null;

  const data = useMemo(() => ({
    schoolInventory: Array.isArray(rawSaved?.schoolInventory) ? rawSaved.schoolInventory : INITIAL_SCHOOL_INVENTORY_2026,
    classInventories: rawSaved?.classInventories || INITIAL_CLASS_INVENTORIES_2026,
    stats: rawSaved?.stats || INITIAL_PRIMARY_STATS_2026
  }), [rawSaved]);

  const commit = useCallback(
    (nextData, msg) => {
      if (typeof onUpdateAdminReport !== 'function') return;
      onUpdateAdminReport(storageKey, { id: `admin-${storageKey}`, schoolAdminV1: true, ...nextData });
      if (msg) showToast(msg);
    },
    [onUpdateAdminReport, storageKey, showToast]
  );

  const uniqueRooms = useMemo(
    () => Array.from(new Set((data.schoolInventory || []).map((i) => i.location).filter(Boolean))),
    [data.schoolInventory]
  );

  const filteredSchoolInv = useMemo(() => {
    const q = String(searchQuery || '').trim().toLowerCase();
    return (data.schoolInventory || []).filter((item) => {
      if (roomFilter !== 'all' && item.location !== roomFilter) return false;
      if (!q) return true;
      return (
        String(item.description || '').toLowerCase().includes(q) ||
        String(item.category || '').toLowerCase().includes(q) ||
        String(item.assetCode || '').toLowerCase().includes(q) ||
        String(item.location || '').toLowerCase().includes(q)
      );
    });
  }, [data.schoolInventory, roomFilter, searchQuery]);

  const totalSchoolUsd = useMemo(
    () => filteredSchoolInv.reduce((sum, i) => sum + parseUsdValue(i.priceText), 0),
    [filteredSchoolInv]
  );

  const activeClassInvItems = data.classInventories?.[classInvKey] || [];
  const activeClassLabel = CLASS_KEYS.find((c) => c.id === classInvKey)?.label || '';

  const openAddItem = () => {
    if (mainTab === 'school_inv') {
      setModal({
        type: 'school_inv',
        isNew: true,
        form: { id: `sinv-${Date.now()}`, category: 'សម្ភារៈការិយាល័យ', description: '', date: '', location: 'ទីចាត់ការ', assetCode: '', serialCode: '', quantity: '1', priceText: '0$', condition: 'ល្អ' }
      });
    } else if (mainTab === 'class_inv') {
      setModal({
        type: 'class_inv',
        isNew: true,
        form: { id: `cinv-${classInvKey}-${Date.now()}`, name: '', quantity: '១', note: '' }
      });
    } else if (statsSheet === 'mgmt') {
      setModal({
        type: 'mgmt',
        isNew: true,
        form: { id: `mgmt-${Date.now()}`, name: '', gender: 'បព្វជិត', dob: '', schoolShort: 'ព.ប.ហ.ណ', commune: 'សំបួរមាស', district: 'កំពង់ចាម', role: 'គ្រូបង្រៀន', staffType: 'ស្ម័គ្រចិត្ត', note: '' }
      });
    } else if (statsSheet === 'teachers') {
      setModal({
        type: 'teachers',
        isNew: true,
        form: { id: `pt-${Date.now()}`, name: '', gender: 'បព្វជិត', dob: '', schoolShort: 'ព.ប.ហ.ណ', commune: 'សំបួរមាស', district: 'កំពង់ចាម', education: '', subject: '', teacherType: 'ស្ម័គ្រចិត្ត', note: '' }
      });
    } else if (['k', 'g1', 'g2', 'g3'].includes(statsSheet)) {
      setModal({
        type: 'stats_student',
        gradeKey: statsSheet,
        isNew: true,
        form: { id: `st-${statsSheet}-${Date.now()}`, name: '', gender: 'បព្វជិត', dob: '', age: '', commune: '', district: '', province: 'កំពង់ចាម', note: '' }
      });
    }
  };

  const handleSaveModal = () => {
    if (!modal) return;
    if (modal.type === 'school_inv') {
      const list = modal.isNew
        ? [...data.schoolInventory, modal.form]
        : data.schoolInventory.map((x) => (x.id === modal.form.id ? modal.form : x));
      commit({ ...data, schoolInventory: list }, 'បានរក្សាទុកសម្ភារៈសាលា');
    } else if (modal.type === 'class_inv') {
      const cur = data.classInventories[classInvKey] || [];
      const next = modal.isNew ? [...cur, modal.form] : cur.map((x) => (x.id === modal.form.id ? modal.form : x));
      commit({ ...data, classInventories: { ...data.classInventories, [classInvKey]: next } }, 'បានរក្សាទុកសម្ភារៈថ្នាក់រៀន');
    } else if (modal.type === 'mgmt') {
      const cur = data.stats.managementStaff || [];
      const next = modal.isNew ? [...cur, modal.form] : cur.map((x) => (x.id === modal.form.id ? modal.form : x));
      commit({ ...data, stats: { ...data.stats, managementStaff: next } }, 'បានរក្សាទុកបញ្ជីគណៈគ្រប់គ្រង');
    } else if (modal.type === 'teachers') {
      const cur = data.stats.teachers || [];
      const next = modal.isNew ? [...cur, modal.form] : cur.map((x) => (x.id === modal.form.id ? modal.form : x));
      commit({ ...data, stats: { ...data.stats, teachers: next } }, 'បានរក្សាទុកបញ្ជីគ្រូបង្រៀន');
    } else if (modal.type === 'stats_student') {
      const gKey = modal.gradeKey;
      const cur = data.stats.students?.[gKey] || [];
      const next = modal.isNew ? [...cur, modal.form] : cur.map((x) => (x.id === modal.form.id ? modal.form : x));
      commit({ ...data, stats: { ...data.stats, students: { ...data.stats.students, [gKey]: next } } }, 'បានរក្សាទុកបញ្ជីសមណសិស្ស');
    }
    setModal(null);
  };

  const handleInlineSaveSchoolInvRow = (rowId, values) => {
    const list = data.schoolInventory.map((x) => (x.id === rowId ? { ...x, ...values } : x));
    commit({ ...data, schoolInventory: list }, 'បានរក្សាទុកសម្ភារៈសាលា');
  };

  const handleInlineSaveClassInvRow = (rowId, values) => {
    const cur = data.classInventories[classInvKey] || [];
    const next = cur.map((x) => (x.id === rowId ? { ...x, ...values } : x));
    commit({ ...data, classInventories: { ...data.classInventories, [classInvKey]: next } }, 'បានរក្សាទុកសម្ភារៈថ្នាក់រៀន');
  };

  const handleInlineSaveStatsRow = (sheet, rowId, values) => {
    if (sheet === 'summary') {
      const nextBuildings = Math.max(1, Math.round(parseKhmerNumber(values.buildingsCount)) || 2);
      commit(
        {
          ...data,
          stats: {
            ...data.stats,
            schoolName: String(values.schoolName || '').trim() || data.stats.schoolName,
            pagodaName: String(values.pagodaName || '').trim(),
            commune: String(values.commune || '').trim(),
            district: String(values.district || '').trim(),
            buildingsCount: nextBuildings
          }
        },
        'បានរក្សាទុកស្ថិតិសង្ខេបសាលា'
      );
    } else if (sheet === 'mgmt') {
      const next = (data.stats.managementStaff || []).map((x) => (x.id === rowId ? { ...x, ...values } : x));
      commit({ ...data, stats: { ...data.stats, managementStaff: next } }, 'បានរក្សាទុកបញ្ជីគណៈគ្រប់គ្រង');
    } else if (sheet === 'teachers') {
      const next = (data.stats.teachers || []).map((x) => (x.id === rowId ? { ...x, ...values } : x));
      commit({ ...data, stats: { ...data.stats, teachers: next } }, 'បានរក្សាទុកបញ្ជីគ្រូបង្រៀន');
    } else if (['k', 'g1', 'g2', 'g3'].includes(sheet)) {
      const cur = data.stats.students?.[sheet] || [];
      const next = cur.map((x) => (x.id === rowId ? { ...x, ...values } : x));
      commit({ ...data, stats: { ...data.stats, students: { ...data.stats.students, [sheet]: next } } }, 'បានរក្សាទុកបញ្ជីសមណសិស្ស');
    }
  };

  const handleDeleteItem = (type, item) => {
    if (!window.confirm('តើបងពិតជាចង់លុបទិន្នន័យនេះមែនទេ?')) return;
    if (type === 'school_inv') {
      commit({ ...data, schoolInventory: data.schoolInventory.filter((x) => x.id !== item.id) }, 'បានលុបសម្ភារៈសាលា');
    } else if (type === 'class_inv') {
      commit({ ...data, classInventories: { ...data.classInventories, [classInvKey]: activeClassInvItems.filter((x) => x.id !== item.id) } }, 'បានលុបសម្ភារៈថ្នាក់');
    } else if (type === 'mgmt') {
      commit({ ...data, stats: { ...data.stats, managementStaff: data.stats.managementStaff.filter((x) => x.id !== item.id) } }, 'បានលុប');
    } else if (type === 'teachers') {
      commit({ ...data, stats: { ...data.stats, teachers: data.stats.teachers.filter((x) => x.id !== item.id) } }, 'បានលុប');
    } else if (type === 'stats_student') {
      const cur = data.stats.students?.[statsSheet] || [];
      commit({ ...data, stats: { ...data.stats, students: { ...data.stats.students, [statsSheet]: cur.filter((x) => x.id !== item.id) } } }, 'បានលុប');
    }
    setModal(null);
  };

  const isLandscape = mainTab !== 'class_inv';
  const docId = `printable-school-admin-${mainTab}`;
  const offId = `offscreen-school-admin-${mainTab}`;

  const handleDownloadPdf = async () => {
    const el = document.getElementById(docId) || document.getElementById(offId);
    if (!el) return;
    setIsExportingPdf(true);
    try {
      const nameMap = {
        school_inv: `បញ្ជីសារពើភ័ណ្ឌសាលា_${activeYear}.pdf`,
        class_inv: `បញ្ជីសារពើភ័ណ្ឌ_${activeClassLabel}_${activeYear}.pdf`,
        stats: `ស្ថិតិបឋមសិក្សា_${statsSheet}_${activeYear}.pdf`
      };
      await exportElementToPdf(el, nameMap[mainTab], { isMobile });
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadWord = async () => {
    const totalUsdFormatted = `$${fmtNum(totalSchoolUsd.toLocaleString('en-US'))}`;
    const beStr = fmtNum(getBuddhistEra(yNum));
    const zodiac = getKhmerZodiac(yNum);
    const sak = getKhmerSak(yNum);
    if (mainTab === 'school_inv') {
      await exportGenericAdminDocToWord({
        fileName: `បញ្ជីសារពើភ័ណ្ឌសាលា_${activeYear}.docx`,
        orientation: 'landscape',
        mobileWysiwyg: isMobile,
        leftHeaderLines: ['មន្ទីរធម្មការ និងសាសនាខេត្តកំពង់ចាម', 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម'],
        titleLines: ['បញ្ជីសារពើភ័ណ្ឌសាលា', `ឆ្នាំសិក្សា ${academicYearRange}`],
        table: {
          colPercents: [3.5, 12.5, 17, 10.5, 10, 13, 9, 7, 7.5, 10],
          headers: ['ល.រ', 'តាមប្រភេទ', 'បរិយាយ', 'កាលបរិច្ឆេទ', 'អ្នកប្រើ', 'លេខសម្គាល់', 'លេខកូដ', 'បរិមាណ', 'តម្លៃ', 'ស្ថានភាព'],
          rows: [
            ...filteredSchoolInv.map((r, i) => [
              { text: fmtNum(i + 1), align: 'center' },
              { text: r.category, align: 'left' },
              { text: r.description, align: 'left' },
              { text: fmtNum(r.date), align: 'center' },
              { text: r.location, align: 'center' },
              { text: r.assetCode, align: 'center' },
              { text: r.serialCode, align: 'center' },
              { text: fmtNum(r.quantity), align: 'center' },
              { text: fmtNum(r.priceText), align: 'right' },
              { text: r.condition, align: 'center' }
            ]),
            [
              { text: '', align: 'center', bold: true },
              { text: `សរុបសម្ភារៈ (${fmtNum(filteredSchoolInv.length)} មុខ)`, align: 'left', bold: true },
              { text: '', align: 'center' },
              { text: '', align: 'center' },
              { text: '', align: 'center' },
              { text: '', align: 'center' },
              { text: '', align: 'center' },
              { text: '', align: 'center' },
              { text: totalUsdFormatted, align: 'right', bold: true },
              { text: '', align: 'center' }
            ]
          ]
        },
        signatures: {
          leftLines: [{ text: 'បានឃើញ និងឯកភាព', moul: true }, { text: 'នាយកសាលា', moul: true, spaceBefore: 50 }],
          rightLines: [
            { text: `ថ្ងៃ............... ខែ............. ឆ្នាំ${zodiac} ${sak} ព.ស.${beStr}` },
            { text: `ត្រូវនឹងថ្ងៃទី......... ខែ......... ឆ្នាំ${fmtNum(yNum)}` },
            { text: 'អ្នកធ្វើតារាង', moul: true, spaceBefore: 50 }
          ]
        }
      });
    } else if (mainTab === 'class_inv') {
      await exportGenericAdminDocToWord({
        fileName: `បញ្ជីសារពើភ័ណ្ឌ_${activeClassLabel}_${activeYear}.docx`,
        orientation: 'portrait',
        mobileWysiwyg: isMobile,
        leftHeaderLines: ['មន្ទីរធម្មការ និងសាសនាខេត្តកំពង់ចាម', 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង'],
        titleLines: ['បញ្ជីសារពើភ័ណ្ឌ', `ឆ្នាំសិក្សា ${academicYearRange} — ${activeClassLabel}`],
        table: {
          colPercents: [10, 50, 20, 20],
          headers: ['ល.រ', 'ឈ្មោះសម្ភារៈ', 'ចំនួន', 'ផ្សេងៗ'],
          rows: activeClassInvItems.map((r, i) => [
            { text: fmtNum(i + 1), align: 'center' },
            { text: r.name, align: 'left' },
            { text: fmtNum(r.quantity), align: 'center' },
            { text: r.note || '', align: 'center' }
          ])
        },
        signatures: {
          leftLines: [{ text: 'បានឃើញ និងឯកភាព', moul: true }, { text: 'នាយកសាលា', moul: true, spaceBefore: 50 }],
          rightLines: [{ text: 'គ្រូបន្ទុកថ្នាក់', moul: true, spaceBefore: 60 }]
        }
      });
    } else {
      const sheetInfo = STATS_SHEETS.find((s) => s.id === statsSheet);
      const isMgmt = statsSheet === 'mgmt';
      const isTeach = statsSheet === 'teachers';
      const isStud = ['k', 'g1', 'g2', 'g3'].includes(statsSheet);
      await exportGenericAdminDocToWord({
        fileName: `ស្ថិតិបឋមសិក្សា_${sheetInfo?.label || statsSheet}_${activeYear}.docx`,
        orientation: 'landscape',
        mobileWysiwyg: isMobile,
        leftHeaderLines: ['ក្រសួងធម្មការនិងសាសនា', 'មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម'],
        titleLines: [sheetInfo?.label || 'ស្ថិតិបឋមសិក្សា', `ឆ្នាំសិក្សា ${academicYearRange}`],
        table: isMgmt
          ? {
              colPercents: [5, 18, 8, 12, 17, 15, 15, 10],
              headers: ['ល.រ', 'គោត្តនាម-នាម', 'ភេទ', 'ថ្ងៃកំណើត', 'តួនាទី', 'ប្រភេទមន្ត្រី', 'ទីកន្លែង', 'ផ្សេងៗ'],
              rows: (data.stats.managementStaff || []).map((r, i) => [
                { text: fmtNum(i + 1), align: 'center' },
                { text: r.name, align: 'left' },
                { text: r.gender, align: 'center' },
                { text: fmtNum(r.dob), align: 'center' },
                { text: r.role, align: 'left' },
                { text: r.staffType, align: 'center' },
                { text: `${r.schoolShort} ${r.district}`, align: 'center' },
                { text: r.note || '', align: 'center' }
              ])
            }
          : isTeach
            ? {
                colPercents: [5, 18, 8, 12, 13, 15, 14, 15],
                headers: ['ល.រ', 'គោត្តនាម-នាម', 'ភេទ', 'ថ្ងៃកំណើត', 'កម្រិតវប្បធម៌', 'មុខវិជ្ជា', 'ប្រភេទគ្រូ', 'ផ្សេងៗ'],
                rows: (data.stats.teachers || []).map((r, i) => [
                  { text: fmtNum(i + 1), align: 'center' },
                  { text: r.name, align: 'left' },
                  { text: r.gender, align: 'center' },
                  { text: fmtNum(r.dob), align: 'center' },
                  { text: r.education, align: 'center' },
                  { text: r.subject, align: 'center' },
                  { text: r.teacherType, align: 'center' },
                  { text: r.note || '', align: 'center' }
                ])
              }
            : isStud
              ? {
                  colPercents: [5, 22, 9, 13, 6, 15, 15, 15],
                  headers: ['ល.រ', 'គោត្តនាម-នាម', 'ភេទ', 'ថ្ងៃកំណើត', 'អាយុ', 'ឃុំ/សង្កាត់', 'ស្រុក/ក្រុង', 'ខេត្ត'],
                  rows: (data.stats.students?.[statsSheet] || []).map((r, i) => [
                    { text: fmtNum(i + 1), align: 'center' },
                    { text: r.name, align: 'left' },
                    { text: r.gender, align: 'center' },
                    { text: fmtNum(r.dob), align: 'center' },
                    { text: fmtNum(r.age), align: 'center' },
                    { text: r.commune, align: 'center' },
                    { text: r.district, align: 'center' },
                    { text: r.province, align: 'center' }
                  ])
                }
              : {
                  colPercents: [20, 20, 20, 20, 20],
                  headers: ['សាលា', 'ថ្នាក់រៀនសរុប', 'សមណសិស្សសរុប', 'គណៈគ្រប់គ្រង/គ្រូ', 'អគារសិក្សា'],
                  rows: [[
                    { text: data.stats.schoolName, align: 'left' },
                    { text: fmtNum(4), align: 'center' },
                    { text: fmtNum((data.stats.students?.k?.length || 0) + (data.stats.students?.g1?.length || 0) + (data.stats.students?.g2?.length || 0) + (data.stats.students?.g3?.length || 0)), align: 'center' },
                    { text: fmtNum((data.stats.managementStaff || []).length), align: 'center' },
                    { text: fmtNum(data.stats.buildingsCount || 2), align: 'center' }
                  ]]
                }
      });
    }
  };

  const handleDownloadExcel = async () => {
    const totalUsdFormatted = `$${fmtNum(totalSchoolUsd.toLocaleString('en-US'))}`;
    const beStr = fmtNum(getBuddhistEra(yNum));
    const zodiac = getKhmerZodiac(yNum);
    const sak = getKhmerSak(yNum);
    if (mainTab === 'school_inv') {
      await exportGenericAdminSheetToExcel({
        fileName: `បញ្ជីសារពើភ័ណ្ឌសាលា_${activeYear}.xlsx`,
        sheetName: 'សារពើភ័ណ្ឌសាលា',
        orientation: 'landscape',
        leftHeaderLines: ['មន្ទីរធម្មការ និងសាសនាខេត្តកំពង់ចាម', 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង'],
        titleLines: ['បញ្ជីសារពើភ័ណ្ឌសាលា', `ឆ្នាំសិក្សា ${academicYearRange}`],
        colWidths: [6, 17, 24, 15, 14, 18, 13, 11, 11, 14],
        headers: ['ល.រ', 'តាមប្រភេទ', 'បរិយាយ', 'កាលបរិច្ឆេទ', 'អ្នកប្រើ', 'លេខសម្គាល់', 'លេខតាមចំនួន', 'បរិមាណ', 'តម្លៃសរុប', 'ស្ថានភាព'],
        colAligns: ['center', 'left', 'left', 'center', 'center', 'center', 'center', 'center', 'right', 'center'],
        rows: filteredSchoolInv.map((r, i) => [fmtNum(i + 1), r.category, r.description, fmtNum(r.date), r.location, r.assetCode, r.serialCode, fmtNum(r.quantity), fmtNum(r.priceText), r.condition]),
        footerRow: [`សរុបសម្ភារៈ (${fmtNum(filteredSchoolInv.length)} មុខ)`, '', '', '', '', '', '', '', totalUsdFormatted, ''],
        footerMergeCols: [0, 7],
        signatures: {
          leftSeen: 'បានឃើញ និងឯកភាព',
          leftTitle: 'នាយកសាលា',
          rightLunar: `ថ្ងៃ............... ខែ............. ឆ្នាំ${zodiac} ${sak} ព.ស.${beStr}`,
          rightSolar: `ត្រូវនឹងថ្ងៃទី......... ខែ......... ឆ្នាំ${fmtNum(yNum)}`,
          rightTitle: 'អ្នកធ្វើតារាង'
        }
      });
    } else if (mainTab === 'class_inv') {
      const sheets = CLASS_KEYS.map((cls) => ({
        sheetName: cls.label,
        orientation: 'portrait',
        titleLines: ['បញ្ជីសារពើភ័ណ្ឌ', `${cls.label} — ឆ្នាំសិក្សា ${academicYearRange}`],
        colWidths: [8, 40, 16, 18],
        headers: ['ល.រ', 'ឈ្មោះសម្ភារៈ', 'ចំនួន', 'ផ្សេងៗ'],
        colAligns: ['center', 'left', 'center', 'center'],
        rows: (data.classInventories?.[cls.id] || []).map((r, i) => [fmtNum(i + 1), r.name, fmtNum(r.quantity), r.note || ''])
      }));
      await exportMultiSheetAdminExcel(sheets, `បញ្ជីសារពើភ័ណ្ឌ៤ថ្នាក់_${activeYear}.xlsx`);
    } else {
      const s = data.stats;
      const sheets = [
        {
          sheetName: 'ស្ថិតិសង្ខេបសាលា',
          orientation: 'landscape',
          titleLines: [`តារាងស្ថិតិសង្ខេប ${s.schoolName}`, `ឆ្នាំសិក្សា ${academicYearRange}`],
          colWidths: [28, 14, 12, 12, 12, 12, 12, 14],
          headers: ['ឈ្មោះសាលា', 'វត្ត', 'មត្តេយ្យ', 'ទី១', 'ទី២', 'ទី៣', 'សិស្សសរុប', 'គ្រូសរុប'],
          colAligns: ['left', 'center', 'center', 'center', 'center', 'center', 'center', 'center'],
          rows: [[
            s.schoolName,
            s.pagodaName,
            fmtNum(s.students?.k?.length || 0),
            fmtNum(s.students?.g1?.length || 0),
            fmtNum(s.students?.g2?.length || 0),
            fmtNum(s.students?.g3?.length || 0),
            fmtNum((s.students?.k?.length || 0) + (s.students?.g1?.length || 0) + (s.students?.g2?.length || 0) + (s.students?.g3?.length || 0)),
            fmtNum((s.managementStaff || []).length)
          ]]
        },
        {
          sheetName: 'គណៈគ្រប់គ្រង+មន្ត្រី',
          orientation: 'landscape',
          titleLines: ['បញ្ជីគណៈគ្រប់គ្រង និងមន្ត្រី', `ឆ្នាំសិក្សា ${academicYearRange}`],
          colWidths: [6, 20, 10, 13, 18, 13, 14],
          headers: ['ល.រ', 'គោត្តនាម-នាម', 'ភេទ', 'ថ្ងៃកំណើត', 'តួនាទី', 'ប្រភេទមន្ត្រី', 'ផ្សេងៗ'],
          colAligns: ['center', 'left', 'center', 'center', 'left', 'center', 'center'],
          rows: (s.managementStaff || []).map((r, i) => [fmtNum(i + 1), r.name, r.gender, fmtNum(r.dob), r.role, r.staffType, r.note || ''])
        },
        {
          sheetName: 'ឈ្មោះគ្រូពុ.បឋម',
          orientation: 'landscape',
          titleLines: ['បញ្ជីឈ្មោះគ្រូបង្រៀន', `ឆ្នាំសិក្សា ${academicYearRange}`],
          colWidths: [6, 20, 10, 13, 14, 15, 13],
          headers: ['ល.រ', 'គោត្តនាម-នាម', 'ភេទ', 'ថ្ងៃកំណើត', 'កម្រិតវប្បធម៌', 'មុខវិជ្ជា', 'ប្រភេទគ្រូ'],
          colAligns: ['center', 'left', 'center', 'center', 'center', 'center', 'center'],
          rows: (s.teachers || []).map((r, i) => [fmtNum(i + 1), r.name, r.gender, fmtNum(r.dob), r.education, r.subject, r.teacherType])
        },
        ...CLASS_KEYS.map((cls) => ({
          sheetName: `សមណសិស្ស_${cls.short}`,
          orientation: 'landscape',
          titleLines: [`បញ្ជីសមណសិស្ស ${cls.label}`, `ឆ្នាំសិក្សា ${academicYearRange}`],
          colWidths: [6, 22, 10, 13, 7, 15, 15, 15],
          headers: ['ល.រ', 'គោត្តនាម-នាម', 'ភេទ', 'ថ្ងៃកំណើត', 'អាយុ', 'ឃុំ/សង្កាត់', 'ស្រុក/ក្រុង', 'ខេត្ត'],
          colAligns: ['center', 'left', 'center', 'center', 'center', 'center', 'center', 'center'],
          rows: (s.students?.[cls.id] || []).map((r, i) => [fmtNum(i + 1), r.name, r.gender, fmtNum(r.dob), fmtNum(r.age), r.commune, r.district, r.province])
        }))
      ];
      await exportMultiSheetAdminExcel(sheets, `ស្ថិតិបឋមសិក្សា_${activeYear}.xlsx`);
    }
  };

  const showMobileCards = isMobile && !mobilePreviewA4;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 10 : 14 }}>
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
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, paddingBottom: 10, marginBottom: 10, borderBottom: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
              <div style={{ width: 38, height: 38, borderRadius: 11, background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)', color: '#ffffff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Building2 size={19} />
              </div>
              <div style={{ minWidth: 0 }}>
                <h2 style={{ margin: 0, fontSize: 15.5, fontWeight: 800, color: '#0f172a', lineHeight: 1.3 }}>
                  រដ្ឋបាលសាលា/ថ្នាក់រៀន
                </h2>
                <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>
                  សារពើភ័ណ្ឌសាលា ({fmtNum(data.schoolInventory.length)}) • ៤ ថ្នាក់ • ស្ថិតិ (៧ Sheets)
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              {onBackToMain && (
                <button type="button" onClick={onBackToMain} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, height: 32, padding: '0 12px', borderRadius: 999, border: '1px solid #cbd5e1', background: '#f8fafc', color: '#334155', fontSize: 12.2, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
                  <ArrowLeft size={14} /> <span>ត្រឡប់</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Row 1: 3 Full-Width Segmented Mode Tabs */}
        <div
          role="tablist"
          aria-label="ផ្នែករដ្ឋបាលសាលា"
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr 1fr',
            gap: isMobile ? 6 : 10,
            paddingBottom: 12,
            borderBottom: '1px solid #e2e8f0'
          }}
        >
          {[
            { id: 'school_inv', label: isMobile ? 'សារពើភ័ណ្ឌសាលា' : `សារពើភ័ណ្ឌសាលា (${fmtNum(data.schoolInventory.length)})`, icon: Building2 },
            { id: 'class_inv', label: isMobile ? 'សារពើភ័ណ្ឌថ្នាក់' : 'សារពើភ័ណ្ឌ ៤ ថ្នាក់', icon: Package },
            { id: 'stats', label: isMobile ? 'ស្ថិតិបឋម' : 'ស្ថិតិបឋមសិក្សា (៧ Sheets)', icon: BarChart3 }
          ].map((tab) => {
            const Icon = tab.icon;
            const active = mainTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => { setMainTab(tab.id); setSearchQuery(''); setRoomFilter('all'); }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: isMobile ? 4 : 7,
                  height: isMobile ? 36 : 40,
                  padding: isMobile ? '0 5px' : '0 14px',
                  borderRadius: 11,
                  border: `1.5px solid ${active ? '#15803d' : '#cbd5e1'}`,
                  background: active ? 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)' : '#f8fafc',
                  color: active ? '#ffffff' : '#1e293b',
                  fontSize: isMobile ? 11.4 : 13.5,
                  fontWeight: 800,
                  fontFamily: 'inherit',
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                  boxShadow: active ? '0 3px 9px rgba(22, 163, 74, 0.25)' : 'none'
                }}
              >
                <Icon size={isMobile ? 13.5 : 15} style={{ flexShrink: 0 }} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Row 2 (Centered): Actions + Joined Export Pill Strip */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: isMobile ? 8 : 12, marginTop: 11 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {canEdit && !(mainTab === 'stats' && statsSheet === 'summary') && (
              <button type="button" onClick={openAddItem} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#16a34a', border: 'none', color: '#ffffff', padding: isMobile ? '7px 11px' : '8px 13px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
                <Plus size={14} /> បន្ថែមជួរថ្មី
              </button>
            )}
          </div>

          <JoinedExportBar
            isMobile={isMobile}
            canExportOffice={canExportOffice}
            canDownloadPdf={canDownloadPdf}
            onDownloadExcel={handleDownloadExcel}
            onDownloadWord={handleDownloadWord}
            onDownloadPdf={handleDownloadPdf}
            onPrint={onPrint}
            isExportingPdf={isExportingPdf}
            excelLabel={mainTab === 'stats' ? 'Excel (7 Sheets)' : mainTab === 'class_inv' ? 'Excel (4 Sheets)' : 'Excel'}
            reportTitle="រដ្ឋបាលសាលា និងសារពើភ័ណ្ឌ"
          />
        </div>

        {/* Row 3 (Centered): Secondary Pills for Classroom Inventory or 7-Sheet Primary Stats */}
        {mainTab === 'class_inv' && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, flexWrap: 'wrap', marginTop: 11, paddingTop: 11, borderTop: '1px dashed #e2e8f0' }}>
            {CLASS_KEYS.map((c) => {
              const active = classInvKey === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setClassInvKey(c.id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: isMobile ? '6px 10px' : '7px 14px',
                    borderRadius: 10,
                    border: `1.5px solid ${active ? '#15803d' : '#cbd5e1'}`,
                    background: active ? 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)' : '#f8fafc',
                    color: active ? '#ffffff' : '#1e293b',
                    fontSize: 12.5,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  <span>{c.label}</span>
                  <span style={{ fontSize: 11, padding: '1px 7px', borderRadius: 999, background: active ? 'rgba(255,255,255,0.22)' : '#e2e8f0' }}>
                    {fmtNum((data.classInventories?.[c.id] || []).length)}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {mainTab === 'stats' && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, flexWrap: 'wrap', marginTop: 11, paddingTop: 11, borderTop: '1px dashed #e2e8f0' }}>
            {STATS_SHEETS.map((sh) => {
              const active = statsSheet === sh.id;
              return (
                <button
                  key={sh.id}
                  type="button"
                  onClick={() => setStatsSheet(sh.id)}
                  style={{
                    padding: isMobile ? '6px 9px' : '6px 12px',
                    borderRadius: 10,
                    border: `1.5px solid ${active ? '#15803d' : '#cbd5e1'}`,
                    background: active ? 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)' : '#f8fafc',
                    color: active ? '#ffffff' : '#1e293b',
                    fontSize: 12,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  {sh.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Row 4: Search & Room Filter for School Inventory */}
        {mainTab === 'school_inv' && (
          <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid #f1f5f9', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: 320 }}>
              <Search size={14} color="#64748b" style={{ position: 'absolute', left: 10, top: 10, pointerEvents: 'none' }} />
              <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="ស្វែងរកសម្ភារៈ កូដ ឬបន្ទប់..." style={{ ...inputStyle, height: 34, paddingLeft: 30, fontSize: 12.5 }} />
            </div>
            <select value={roomFilter} onChange={(e) => setRoomFilter(e.target.value)} style={{ ...inputStyle, width: 'auto', height: 34, fontSize: 12.5 }}>
              <option value="all">គ្រប់បន្ទប់ទាំងអស់ ({fmtNum(data.schoolInventory.length)})</option>
              {uniqueRooms.map((rm) => (
                <option key={rm} value={rm}>{rm}</option>
              ))}
            </select>
            <div style={{ marginLeft: 'auto', fontSize: 12.5, fontWeight: 700, color: '#166534' }}>
              តម្លៃសរុប៖ ${totalSchoolUsd.toLocaleString('en-US')}
            </div>
          </div>
        )}
      </div>

      {/* Main Content */}
      {showMobileCards ? (
        <>
          <div className="no-print" style={{ display: 'flex', flexDirection: 'column', gap: 7, paddingBottom: isMobile && isDrawerOpen ? '52vh' : 0 }}>
            {mainTab === 'school_inv' &&
              filteredSchoolInv.map((r, i) => (
                <div key={r.id} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: '10px 11px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div>
                    <div style={{ fontSize: 13.8, fontWeight: 800, color: '#0f172a' }}>{fmtNum(i + 1)}. {r.description}</div>
                    <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>{r.category} • {r.location} • {fmtNum(r.quantity)}</div>
                    <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>{r.assetCode} • {fmtNum(r.priceText)} • {r.condition}</div>
                  </div>
                  {canEdit && (
                    <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                      <button type="button" onClick={() => setModal({ type: 'school_inv', isNew: false, form: { ...r } })} style={{ width: 30, height: 30, borderRadius: 8, border: '1px solid #cbd5e1', background: '#f8fafc', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Edit3 size={14} /></button>
                      <button type="button" onClick={() => handleDeleteItem('school_inv', r)} style={{ width: 30, height: 30, borderRadius: 8, border: '1px solid #fecaca', background: '#fef2f2', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Trash2 size={14} color="#dc2626" /></button>
                    </div>
                  )}
                </div>
              ))}

            {mainTab === 'class_inv' &&
              activeClassInvItems.map((r, i) => (
                <div key={r.id} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: '10px 11px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div>
                    <div style={{ fontSize: 13.8, fontWeight: 800, color: '#0f172a' }}>{fmtNum(i + 1)}. {r.name}</div>
                    <div style={{ fontSize: 12, color: '#15803d', fontWeight: 700 }}>ចំនួន៖ {fmtNum(r.quantity)} {r.note ? `• ${r.note}` : ''}</div>
                  </div>
                  {canEdit && (
                    <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                      <button type="button" onClick={() => setModal({ type: 'class_inv', isNew: false, form: { ...r } })} style={{ width: 30, height: 30, borderRadius: 8, border: '1px solid #cbd5e1', background: '#f8fafc', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Edit3 size={14} /></button>
                      <button type="button" onClick={() => handleDeleteItem('class_inv', r)} style={{ width: 30, height: 30, borderRadius: 8, border: '1px solid #fecaca', background: '#fef2f2', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Trash2 size={14} color="#dc2626" /></button>
                    </div>
                  )}
                </div>
              ))}

            {mainTab === 'stats' && statsSheet === 'summary' && (
              <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 14, display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
                <div style={{ background: '#f0fdf4', borderRadius: 10, padding: 10 }}>
                  <div style={{ fontSize: 11.5, color: '#166534', fontWeight: 700 }}>សមណសិស្ស ៤ ថ្នាក់</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: '#14532d' }}>
                    {fmtNum((data.stats.students?.k?.length || 0) + (data.stats.students?.g1?.length || 0) + (data.stats.students?.g2?.length || 0) + (data.stats.students?.g3?.length || 0))}
                  </div>
                </div>
                <div style={{ background: '#eff6ff', borderRadius: 10, padding: 10 }}>
                  <div style={{ fontSize: 11.5, color: '#1d4ed8', fontWeight: 700 }}>គណៈគ្រប់គ្រង & គ្រូ</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: '#1e3a8a' }}>{fmtNum((data.stats.managementStaff || []).length)}</div>
                </div>
              </div>
            )}

            {mainTab === 'stats' && statsSheet === 'mgmt' &&
              (data.stats.managementStaff || []).map((r, i) => (
                <div key={r.id} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: '9px 11px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: 13.8, fontWeight: 800 }}>{fmtNum(i + 1)}. {r.name}</div>
                    <div style={{ fontSize: 12, color: '#475569' }}>{r.role} • {r.staffType} • {fmtNum(r.dob)}</div>
                  </div>
                  {canEdit && (
                    <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                      <button type="button" onClick={() => setModal({ type: 'mgmt', isNew: false, form: { ...r } })} style={{ width: 29, height: 29, borderRadius: 8, border: '1px solid #cbd5e1', background: '#f8fafc', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Edit3 size={13} /></button>
                      <button type="button" onClick={() => handleDeleteItem('mgmt', r)} style={{ width: 29, height: 29, borderRadius: 8, border: '1px solid #fecaca', background: '#fef2f2', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Trash2 size={13} color="#dc2626" /></button>
                    </div>
                  )}
                </div>
              ))}

            {mainTab === 'stats' && statsSheet === 'teachers' &&
              (data.stats.teachers || []).map((r, i) => (
                <div key={r.id} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: '9px 11px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: 13.8, fontWeight: 800 }}>{fmtNum(i + 1)}. {r.name}</div>
                    <div style={{ fontSize: 12, color: '#475569' }}>មុខវិជ្ជា៖ {r.subject} • {r.education || '—'} • {r.teacherType}</div>
                  </div>
                  {canEdit && (
                    <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                      <button type="button" onClick={() => setModal({ type: 'teachers', isNew: false, form: { ...r } })} style={{ width: 29, height: 29, borderRadius: 8, border: '1px solid #cbd5e1', background: '#f8fafc', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Edit3 size={13} /></button>
                      <button type="button" onClick={() => handleDeleteItem('teachers', r)} style={{ width: 29, height: 29, borderRadius: 8, border: '1px solid #fecaca', background: '#fef2f2', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Trash2 size={13} color="#dc2626" /></button>
                    </div>
                  )}
                </div>
              ))}

            {mainTab === 'stats' && ['k', 'g1', 'g2', 'g3'].includes(statsSheet) &&
              (data.stats.students?.[statsSheet] || []).map((r, i) => (
                <div key={r.id} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: '9px 11px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: 13.8, fontWeight: 800 }}>{fmtNum(i + 1)}. {r.name}</div>
                    <div style={{ fontSize: 12, color: '#475569' }}>{fmtNum(r.dob)} (អាយុ {fmtNum(r.age)}) • {[r.commune, r.district, r.province].filter(Boolean).join(', ')}</div>
                  </div>
                  {canEdit && (
                    <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                      <button type="button" onClick={() => setModal({ type: 'stats_student', gradeKey: statsSheet, isNew: false, form: { ...r } })} style={{ width: 29, height: 29, borderRadius: 8, border: '1px solid #cbd5e1', background: '#f8fafc', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Edit3 size={13} /></button>
                      <button type="button" onClick={() => handleDeleteItem('stats_student', r)} style={{ width: 29, height: 29, borderRadius: 8, border: '1px solid #fecaca', background: '#fef2f2', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Trash2 size={13} color="#dc2626" /></button>
                    </div>
                  )}
                </div>
              ))}
          </div>

          <div className="offscreen-print-container" aria-hidden="true">
            {mainTab === 'school_inv' ? (
              <OfficialSchoolInventoryDoc id={offId} items={filteredSchoolInv} activeYear={activeYear} academicYearRange={academicYearRange} totalUsd={totalSchoolUsd} useKhmerNumerals={useKhmerNumerals} />
            ) : mainTab === 'class_inv' ? (
              <OfficialClassInventoryDoc id={offId} gradeLabel={activeClassLabel} items={activeClassInvItems} activeYear={activeYear} academicYearRange={academicYearRange} useKhmerNumerals={useKhmerNumerals} />
            ) : (
              <OfficialPrimaryStatsDoc id={offId} stats={data.stats} activeSheet={statsSheet} activeYear={activeYear} academicYearRange={academicYearRange} useKhmerNumerals={useKhmerNumerals} />
            )}
          </div>
        </>
      ) : (
        <div
          className="admin-report-paper-shift"
          style={{
            paddingBottom: isMobile && isDrawerOpen ? '52vh' : 0,
            ...(pcDockedLayout.isDocked ? pcDockedLayout.boxStyle : {})
          }}
        >
          <A4SheetScaler key={isLandscape ? 'a4-landscape' : 'a4-portrait'} orientation={isLandscape ? 'landscape' : 'portrait'}>
            {mainTab === 'school_inv' ? (
              <OfficialSchoolInventoryDoc
                id={docId}
                items={filteredSchoolInv}
                activeYear={activeYear}
                academicYearRange={academicYearRange}
                totalUsd={totalSchoolUsd}
                useKhmerNumerals={useKhmerNumerals}
                canEdit={canEdit && !isExportingPdf}
                onInlineSaveRow={handleInlineSaveSchoolInvRow}
                onDeleteRow={(r) => handleDeleteItem('school_inv', r)}
              />
            ) : mainTab === 'class_inv' ? (
              <OfficialClassInventoryDoc
                id={docId}
                gradeLabel={activeClassLabel}
                items={activeClassInvItems}
                activeYear={activeYear}
                academicYearRange={academicYearRange}
                useKhmerNumerals={useKhmerNumerals}
                canEdit={canEdit && !isExportingPdf}
                onInlineSaveRow={handleInlineSaveClassInvRow}
                onDeleteRow={(r) => handleDeleteItem('class_inv', r)}
              />
            ) : (
              <OfficialPrimaryStatsDoc
                id={docId}
                stats={data.stats}
                activeSheet={statsSheet}
                activeYear={activeYear}
                academicYearRange={academicYearRange}
                useKhmerNumerals={useKhmerNumerals}
                canEdit={canEdit && !isExportingPdf}
                onInlineSaveStatsRow={handleInlineSaveStatsRow}
                onDeleteStatsRow={handleDeleteItem}
              />
            )}
          </A4SheetScaler>
        </div>
      )}

      {/* Docked Side / Bottom Drawer Editor (Image 2 Style — Zero Dark Backdrop!) */}
      {modal && (
        <ReportSectionDrawer
          isOpen
          isMobile={isMobile}
          sections={[{ id: 'item', label: modal.isNew ? 'បន្ថែមទិន្នន័យថ្មី' : 'កែប្រែទិន្នន័យ' }]}
          activeSectionId="item"
          onSelectSection={() => {}}
          onSave={handleSaveModal}
          onCancel={() => setModal(null)}
          onDelete={!modal.isNew ? () => handleDeleteItem(modal.type, modal.form) : null}
          theme="sky"
          headerHeight={headerHeight}
          drawerWidthPx={pcDockedLayout.isDocked ? pcDockedLayout.drawerWidth : null}
        >
            {modal.type === 'school_inv' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div><label style={labelStyle}>ប្រភេទសម្ភារៈ</label><input type="text" value={modal.form.category} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, category: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>ទីតាំង/អ្នកប្រើ</label><input type="text" value={modal.form.location} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, location: e.target.value } }))} style={inputStyle} /></div>
                </div>
                <div><label style={labelStyle}>បរិយាយសម្ភារៈ *</label><input type="text" value={modal.form.description} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, description: e.target.value } }))} style={inputStyle} /></div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  <div><label style={labelStyle}>កាលបរិច្ឆេទ</label><input type="text" value={modal.form.date} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, date: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>បរិមាណ</label><input type="text" value={modal.form.quantity} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, quantity: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>តម្លៃសរុប</label><input type="text" value={modal.form.priceText} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, priceText: e.target.value } }))} style={inputStyle} /></div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  <div><label style={labelStyle}>លេខសម្គាល់</label><input type="text" value={modal.form.assetCode} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, assetCode: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>លេខតាមចំនួន</label><input type="text" value={modal.form.serialCode} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, serialCode: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>ស្ថានភាព</label><input type="text" value={modal.form.condition} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, condition: e.target.value } }))} style={inputStyle} /></div>
                </div>
              </div>
            )}

            {modal.type === 'class_inv' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                <div><label style={labelStyle}>ឈ្មោះសម្ភារៈ *</label><input type="text" value={modal.form.name} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, name: e.target.value } }))} style={inputStyle} /></div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div><label style={labelStyle}>ចំនួន</label><input type="text" value={modal.form.quantity} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, quantity: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>ផ្សេងៗ</label><input type="text" value={modal.form.note} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, note: e.target.value } }))} style={inputStyle} /></div>
                </div>
              </div>
            )}

            {(modal.type === 'mgmt' || modal.type === 'teachers' || modal.type === 'stats_student') && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 8 }}>
                  <div><label style={labelStyle}>គោត្តនាម-នាម *</label><input type="text" value={modal.form.name} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, name: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>ភេទ</label><select value={modal.form.gender} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, gender: e.target.value } }))} style={inputStyle}><option value="បព្វជិត">បព្វជិត</option><option value="ប្រុស">ប្រុស</option><option value="ស្រី">ស្រី</option></select></div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div><label style={labelStyle}>ថ្ងៃខែឆ្នាំកំណើត</label><input type="text" value={modal.form.dob} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, dob: e.target.value } }))} style={inputStyle} /></div>
                  {modal.type === 'mgmt' && (
                    <div><label style={labelStyle}>តួនាទី</label><input type="text" value={modal.form.role} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, role: e.target.value } }))} style={inputStyle} /></div>
                  )}
                  {modal.type === 'teachers' && (
                    <div><label style={labelStyle}>មុខវិជ្ជាបង្រៀន</label><input type="text" value={modal.form.subject} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, subject: e.target.value } }))} style={inputStyle} /></div>
                  )}
                  {modal.type === 'stats_student' && (
                    <div><label style={labelStyle}>អាយុ</label><input type="text" value={modal.form.age} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, age: e.target.value } }))} style={inputStyle} /></div>
                  )}
                </div>
                {modal.type === 'mgmt' && (
                  <div>
                    <label style={labelStyle}>ប្រភេទមន្ត្រី</label>
                    <select value={modal.form.staffType} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, staffType: e.target.value } }))} style={inputStyle}>
                      <option value="ក្របខណ្ឌ">ក្របខណ្ឌ</option>
                      <option value="និច្ចភត្ត">និច្ចភត្ត</option>
                      <option value="កិច្ចសន្យា">កិច្ចសន្យា</option>
                      <option value="ស្ម័គ្រចិត្ត">ស្ម័គ្រចិត្ត</option>
                    </select>
                  </div>
                )}
                {modal.type === 'teachers' && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <div><label style={labelStyle}>កម្រិតវប្បធម៌</label><input type="text" value={modal.form.education} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, education: e.target.value } }))} style={inputStyle} /></div>
                    <div>
                      <label style={labelStyle}>ប្រភេទគ្រូ</label>
                      <select value={modal.form.teacherType} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, teacherType: e.target.value } }))} style={inputStyle}>
                        <option value="ក្របខណ្ឌ">ក្របខណ្ឌ</option>
                        <option value="កិច្ចសន្យា">កិច្ចសន្យា</option>
                        <option value="ស្ម័គ្រចិត្ត">ស្ម័គ្រចិត្ត</option>
                      </select>
                    </div>
                  </div>
                )}
                {modal.type === 'stats_student' && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                    <div><label style={labelStyle}>ឃុំ/សង្កាត់</label><input type="text" value={modal.form.commune} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, commune: e.target.value } }))} style={inputStyle} /></div>
                    <div><label style={labelStyle}>ស្រុក/ក្រុង</label><input type="text" value={modal.form.district} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, district: e.target.value } }))} style={inputStyle} /></div>
                    <div><label style={labelStyle}>ខេត្ត</label><input type="text" value={modal.form.province} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, province: e.target.value } }))} style={inputStyle} /></div>
                  </div>
                )}
              </div>
            )}
        </ReportSectionDrawer>
      )}

      {toastMsg && (
        <div className="no-print" style={{ position: 'fixed', left: '50%', bottom: isMobile ? 92 : 28, transform: 'translateX(-50%)', background: 'rgba(15, 23, 42, 0.94)', color: '#ffffff', padding: '9px 16px', borderRadius: 10, fontSize: 13, fontWeight: 700, zIndex: 1500, pointerEvents: 'none' }}>
          ✓ {toastMsg}
        </div>
      )}
    </div>
  );
}
