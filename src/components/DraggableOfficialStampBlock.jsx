import React, { useState, useRef, useCallback, useEffect } from 'react';

const MOUL_FONT = "'Khmer OS Muol Light', 'Khmer OS Moul Light', 'Khmer OS Muol', 'Moul', serif";
const SIEMREAP_FONT = "'Khmer OS Siemreap', 'Siemreap', 'Battambang', sans-serif";

const MONASTIC_TITLE_PREFIXES = [
  'ព្រះបុណ្ណមេធា ',
  'ព្រះគ្រូរាជសីហោ ',
  'ព្រះធម្មសាលវង្ស ',
  'ព្រះមហា ',
  'ព្រះគ្រូ ',
  'ភិក្ខុ ',
  'សាមណេរ '
];

/**
 * Renders monastic signer name matching authentic source .docx typography:
 * - Monastic title prefix (e.g. "ព្រះបុណ្ណមេធា ") in regular Khmer OS Siemreap
 * - Personal name (e.g. "វ៉ាន់ សុក") in Khmer OS Muol Light
 * Both inherit the configured color (default official red #FF0000).
 */
function renderAuthenticSignerName(fullName = '') {
  const clean = String(fullName || '').trim();
  if (!clean) return null;
  for (const prefix of MONASTIC_TITLE_PREFIXES) {
    if (clean.startsWith(prefix)) {
      const rest = clean.slice(prefix.length);
      return (
        <>
          <span style={{ fontFamily: SIEMREAP_FONT, fontWeight: 400 }}>{prefix}</span>
          <span style={{ fontFamily: MOUL_FONT, fontWeight: 400 }}>{rest}</span>
        </>
      );
    }
  }
  return <span style={{ fontFamily: MOUL_FONT, fontWeight: 400 }}>{clean}</span>;
}

function normalizeOffsets(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const norm = (p) => ({
    x: Number.isFinite(Number(p?.x)) ? Math.round(Number(p.x)) : 0,
    y: Number.isFinite(Number(p?.y)) ? Math.round(Number(p.y)) : 0
  });
  return {
    stamp: norm(src.stamp),
    signature: norm(src.signature),
    name: norm(src.name)
  };
}

function clampCoord(val, min, max) {
  return Math.max(min, Math.min(max, Math.round(val)));
}

/**
 * Shared Zero-Button Draggable Official Stamp, Blue Signature & Red Signer Name Block.
 * - Direct pointer/touch drag on Stamp, Signature, or Name individually (Shift+Drag on PC moves all 3 together).
 * - Automatically compensates for A4SheetScaler CSS scale on Mobile & zoomed viewports.
 * - Zero extra buttons, zero print/PDF borders or artifacts; persists per-document offsets via onChangeOffsets.
 */
export default function DraggableOfficialStampBlock({
  variant = 'notice', // 'notice' | 'invitation' | 'rules' | 'action_plan'
  signerTitle = '',
  titleFontSize = 16,
  titleColor = '#000000',
  signerName = '',
  signerNameColor = '#FF0000',
  signerNameFontSize = 16,
  showStampAndSignature = false,
  offsets = null,
  canDrag = false,
  onChangeOffsets = null
}) {
  const savedOffsets = normalizeOffsets(offsets);
  const [liveOffsets, setLiveOffsets] = useState(null);
  const [activeKey, setActiveKey] = useState(null);
  const suppressClickRef = useRef(false);
  const dragCleanupRef = useRef(null);

  const effective = liveOffsets || savedOffsets;
  const interactive = Boolean(canDrag && typeof onChangeOffsets === 'function');

  useEffect(() => {
    return () => {
      if (dragCleanupRef.current) {
        dragCleanupRef.current();
        dragCleanupRef.current = null;
      }
    };
  }, []);

  const startDrag = useCallback(
    (partKey, e) => {
      if (!interactive) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.isPrimary === false) return;

      e.preventDefault();
      e.stopPropagation();

      if (dragCleanupRef.current) {
        dragCleanupRef.current();
        dragCleanupRef.current = null;
      }

      const target = e.currentTarget;
      const sheetEl = target?.closest?.('.admin-a4-page-sheet, .printable-document');
      let scale = 1;
      if (sheetEl && sheetEl.offsetWidth > 0) {
        const rect = sheetEl.getBoundingClientRect();
        if (rect.width > 40) {
          scale = rect.width / sheetEl.offsetWidth;
        }
      }

      const startClientX = e.clientX;
      const startClientY = e.clientY;
      const startSnapshot = normalizeOffsets(offsets);
      const pointerId = e.pointerId;
      let moved = false;
      let latest = startSnapshot;

      setActiveKey(partKey);
      setLiveOffsets(startSnapshot);

      const handleMove = (mv) => {
        if (mv.pointerId !== undefined && mv.pointerId !== pointerId) return;
        const dxRaw = (mv.clientX - startClientX) / scale;
        const dyRaw = (mv.clientY - startClientY) / scale;
        if (!moved && Math.hypot(mv.clientX - startClientX, mv.clientY - startClientY) < 2.5) {
          return;
        }
        moved = true;
        if (mv.cancelable) mv.preventDefault();

        const moveAll = Boolean(mv.shiftKey);
        const applyDelta = (base) => ({
          x: clampCoord(base.x + dxRaw, -540, 260),
          y: clampCoord(base.y + dyRaw, -760, 240)
        });

        latest = moveAll
          ? {
              stamp: applyDelta(startSnapshot.stamp),
              signature: applyDelta(startSnapshot.signature),
              name: applyDelta(startSnapshot.name)
            }
          : {
              ...startSnapshot,
              [partKey]: applyDelta(startSnapshot[partKey])
            };

        setLiveOffsets(latest);
      };

      const finish = (up) => {
        if (up && up.pointerId !== undefined && up.pointerId !== pointerId) return;
        cleanup();
        setActiveKey(null);
        setLiveOffsets(null);
        if (moved) {
          suppressClickRef.current = true;
          setTimeout(() => {
            suppressClickRef.current = false;
          }, 120);
          onChangeOffsets(latest);
        }
      };

      const cleanup = () => {
        window.removeEventListener('pointermove', handleMove);
        window.removeEventListener('pointerup', finish);
        window.removeEventListener('pointercancel', finish);
        dragCleanupRef.current = null;
      };

      dragCleanupRef.current = cleanup;
      window.addEventListener('pointermove', handleMove, { passive: false });
      window.addEventListener('pointerup', finish);
      window.addEventListener('pointercancel', finish);
    },
    [interactive, offsets, onChangeOffsets]
  );

  const dragHandlers = (partKey) => {
    if (!interactive) return {};
    return {
      onPointerDown: (e) => startDrag(partKey, e),
      onTouchStart: (e) => {
        if (e.touches && e.touches.length === 1) e.stopPropagation();
      },
      onTouchMove: (e) => {
        if (e.touches && e.touches.length === 1) e.stopPropagation();
      },
      onClick: (e) => {
        if (suppressClickRef.current) {
          e.preventDefault();
          e.stopPropagation();
        }
      },
      onDoubleClick: (e) => {
        e.stopPropagation();
      },
      title: 'ចុចអូសដើម្បីប្ដូរទីតាំងតាមចិត្ត (Shift+អូស = រំកិលទាំង ៣ ព្រមគ្នា)'
    };
  };

  const interactiveStyle = (partKey) => {
    if (!interactive) {
      return { pointerEvents: 'none', userSelect: 'none' };
    }
    const isDraggingThis = activeKey === partKey;
    return {
      pointerEvents: 'auto',
      cursor: isDraggingThis ? 'grabbing' : 'grab',
      touchAction: 'none',
      userSelect: 'none',
      outline: isDraggingThis ? '1.5px dashed rgba(37, 99, 235, 0.65)' : 'none',
      borderRadius: 4
    };
  };

  const stampTx = `translate(${effective.stamp.x}px, ${effective.stamp.y}px)`;
  const sigTx = `translate(${effective.signature.x}px, ${effective.signature.y}px)`;
  const nameTx = `translate(${effective.name.x}px, ${effective.name.y}px)`;

  // Variant 1: Official Notice (Red stamp overlapping date+title, blue sig right, two-font red name below)
  if (variant === 'notice') {
    return (
      <div style={{ position: 'relative', marginTop: 4, minHeight: 112 }}>
        {signerTitle && (
          <div
            style={{
              fontFamily: MOUL_FONT,
              fontWeight: 400,
              fontSize: titleFontSize,
              color: titleColor,
              lineHeight: 1.55,
              position: 'relative',
              zIndex: 2
            }}
          >
            {signerTitle}
          </div>
        )}

        {showStampAndSignature ? (
          <>
            <img
              src="/official-stamp.png"
              alt="ត្រាផ្លូវការ"
              draggable={false}
              data-draggable-piece="stamp"
              {...dragHandlers('stamp')}
              style={{
                position: 'absolute',
                left: '21%',
                top: -34,
                width: 120,
                height: 126,
                objectFit: 'contain',
                transform: stampTx,
                zIndex: activeKey === 'stamp' ? 12 : 3,
                ...interactiveStyle('stamp')
              }}
            />
            <img
              src="/official-signature.png"
              alt="ហត្ថលេខា"
              draggable={false}
              data-draggable-piece="signature"
              {...dragHandlers('signature')}
              style={{
                position: 'absolute',
                left: '52%',
                top: 4,
                width: 140,
                height: 62,
                objectFit: 'contain',
                transform: sigTx,
                zIndex: activeKey === 'signature' ? 12 : 4,
                ...interactiveStyle('signature')
              }}
            />
            <div style={{ height: 56 }} />
          </>
        ) : (
          <div style={{ height: 66 }} />
        )}

        {signerName && (
          <div style={{ paddingLeft: '34%', textAlign: 'center', position: 'relative', zIndex: activeKey === 'name' ? 12 : 5 }}>
            <span
              data-draggable-piece="name"
              {...dragHandlers('name')}
              style={{
                display: 'inline-block',
                fontSize: signerNameFontSize,
                color: signerNameColor,
                lineHeight: 1.45,
                whiteSpace: 'nowrap',
                transform: nameTx,
                ...interactiveStyle('name')
              }}
            >
              {renderAuthenticSignerName(signerName)}
            </span>
          </div>
        )}
      </div>
    );
  }

  // Variant 2: Official Invitation (Matches reference PDF 1:1 — stamp overlaps solarDate+title, blue sig right, red name shifted right)
  if (variant === 'invitation') {
    return (
      <div style={{ position: 'relative', marginTop: 2, minHeight: 108 }}>
        {signerTitle && (
          <div
            style={{
              fontFamily: MOUL_FONT,
              fontWeight: 400,
              fontSize: titleFontSize,
              color: titleColor,
              lineHeight: 1.55,
              position: 'relative',
              zIndex: 2
            }}
          >
            {signerTitle}
          </div>
        )}

        {showStampAndSignature ? (
          <>
            <img
              src="/official-stamp.png"
              alt="ត្រាផ្លូវការ"
              draggable={false}
              data-draggable-piece="stamp"
              {...dragHandlers('stamp')}
              style={{
                position: 'absolute',
                left: '10%',
                top: -54,
                width: 146,
                height: 132,
                objectFit: 'contain',
                transform: stampTx,
                zIndex: activeKey === 'stamp' ? 12 : 3,
                ...interactiveStyle('stamp')
              }}
            />
            <img
              src="/official-signature.png"
              alt="ហត្ថលេខា"
              draggable={false}
              data-draggable-piece="signature"
              {...dragHandlers('signature')}
              style={{
                position: 'absolute',
                left: '34%',
                top: -18,
                width: 192,
                height: 94,
                objectFit: 'contain',
                transform: sigTx,
                zIndex: activeKey === 'signature' ? 12 : 4,
                ...interactiveStyle('signature')
              }}
            />
            <div style={{ height: 48 }} />
          </>
        ) : (
          <div style={{ height: 58 }} />
        )}

        {signerName && (
          <div style={{ paddingLeft: '44%', textAlign: 'center', position: 'relative', zIndex: activeKey === 'name' ? 12 : 5 }}>
            <span
              data-draggable-piece="name"
              {...dragHandlers('name')}
              style={{
                display: 'inline-block',
                fontSize: signerNameFontSize,
                color: signerNameColor,
                lineHeight: 1.45,
                whiteSpace: 'nowrap',
                transform: nameTx,
                ...interactiveStyle('name')
              }}
            >
              {renderAuthenticSignerName(signerName)}
            </span>
          </div>
        )}
      </div>
    );
  }

  // Variant 3 & 4: Internal Rules ('rules') & Annual Action Plan ('action_plan')
  const isActionPlan = variant === 'action_plan';
  const boxHeight = isActionPlan ? 84 : 96;
  const blankHeight = isActionPlan ? 54 : 68;
  const stampW = isActionPlan ? 96 : 108;
  const stampH = isActionPlan ? 100 : 114;
  const sigW = isActionPlan ? 104 : 118;
  const sigH = isActionPlan ? 46 : 52;
  const sigTop = isActionPlan ? 18 : 22;
  const stampBasePct = isActionPlan ? '-76%' : '-78%';
  const sigBasePct = isActionPlan ? '-16%' : '-18%';

  return (
    <div style={{ position: 'relative' }}>
      {signerTitle && (
        <div
          style={{
            fontFamily: MOUL_FONT,
            fontWeight: 400,
            fontSize: titleFontSize,
            color: titleColor,
            marginTop: isActionPlan ? 2 : 3,
            position: 'relative',
            zIndex: 2
          }}
        >
          {signerTitle}
        </div>
      )}

      {showStampAndSignature ? (
        <div style={{ position: 'relative', height: boxHeight, marginTop: 2 }}>
          <img
            src="/official-stamp.png"
            alt="ត្រាផ្លូវការ"
            draggable={false}
            data-draggable-piece="stamp"
            {...dragHandlers('stamp')}
            style={{
              position: 'absolute',
              left: '50%',
              top: -6,
              width: stampW,
              height: stampH,
              objectFit: 'contain',
              opacity: 0.94,
              transform: `translateX(${stampBasePct}) ${stampTx}`,
              zIndex: activeKey === 'stamp' ? 12 : 3,
              ...interactiveStyle('stamp')
            }}
          />
          <img
            src="/official-signature.png"
            alt="ហត្ថលេខា"
            draggable={false}
            data-draggable-piece="signature"
            {...dragHandlers('signature')}
            style={{
              position: 'absolute',
              left: '50%',
              top: sigTop,
              width: sigW,
              height: sigH,
              objectFit: 'contain',
              transform: `translateX(${sigBasePct}) ${sigTx}`,
              zIndex: activeKey === 'signature' ? 12 : 4,
              ...interactiveStyle('signature')
            }}
          />
        </div>
      ) : (
        <div style={{ height: blankHeight }} />
      )}

      {signerName && (
        <div style={{ textAlign: 'center', position: 'relative', zIndex: activeKey === 'name' ? 12 : 5 }}>
          <span
            data-draggable-piece="name"
            {...dragHandlers('name')}
            style={{
              display: 'inline-block',
              fontSize: signerNameFontSize,
              color: signerNameColor,
              lineHeight: 1.45,
              whiteSpace: 'nowrap',
              transform: nameTx,
              ...interactiveStyle('name')
            }}
          >
            {renderAuthenticSignerName(signerName)}
          </span>
        </div>
      )}
    </div>
  );
}
