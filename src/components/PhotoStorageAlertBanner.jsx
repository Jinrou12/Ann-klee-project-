import React, { useState, useEffect } from 'react';
import { AlertTriangle, Copy, Check, RefreshCw, X, HardDrive } from 'lucide-react';
import {
  fetchPhotoStorageHealth,
  checkPhotoStorageQuota,
  dismissPhotoStorageAlert,
  SUPABASE_PHOTO_BUCKET_SQL
} from '../utils/photoStorageService';

/**
 * Layer 3 In-App Admin Alert Banner:
 * Renders ONLY when Supabase Photo Storage has an active error (full / bucket missing / permission) or >= 80% warning!
 * Zero visual clutter during normal healthy operation.
 */
export default function PhotoStorageAlertBanner({ canEdit = false, isMobile = false, style = null }) {
  const [health, setHealth] = useState(null);
  const [copiedSql, setCopiedSql] = useState(false);
  const [rechecking, setRechecking] = useState(false);

  useEffect(() => {
    let alive = true;
    fetchPhotoStorageHealth().then((h) => {
      if (alive && h) setHealth(h);
    });
    const onChanged = (ev) => {
      if (alive && ev?.detail) setHealth(ev.detail);
    };
    window.addEventListener('photo-storage-health-changed', onChanged);
    return () => {
      alive = false;
      window.removeEventListener('photo-storage-health-changed', onChanged);
    };
  }, []);

  if (!health || (health.status !== 'error' && health.status !== 'warning')) {
    return null;
  }

  const isCritical = health.status === 'error';
  const showSqlButton =
    canEdit && (health.code === 'BUCKET_MISSING' || health.code === 'PERMISSION_DENIED');

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_PHOTO_BUCKET_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2400);
    } catch {
      window.prompt('ចម្លងកូដ SQL នេះទៅដាក់ក្នុង Supabase SQL Editor៖', SUPABASE_PHOTO_BUCKET_SQL);
    }
  };

  const handleRecheck = async () => {
    setRechecking(true);
    try {
      const res = await checkPhotoStorageQuota({ force: true });
      if (res) {
        const fresh = await fetchPhotoStorageHealth();
        setHealth(fresh);
      }
    } finally {
      setRechecking(false);
    }
  };

  const handleDismiss = async () => {
    const next = await dismissPhotoStorageAlert();
    setHealth(next);
  };

  return (
    <div
      className="no-print"
      role="alert"
      style={{
        background: isCritical ? '#fef2f2' : '#fffbeb',
        border: `1.5px solid ${isCritical ? '#f87171' : '#fbbf24'}`,
        borderRadius: 13,
        padding: isMobile ? '10px 12px' : '11px 15px',
        color: isCritical ? '#991b1b' : '#92400e',
        display: 'flex',
        flexDirection: isMobile ? 'column' : 'row',
        alignItems: isMobile ? 'stretch' : 'center',
        justifyContent: 'space-between',
        gap: 10,
        boxShadow: '0 2px 8px rgba(15, 23, 42, 0.06)',
        ...(style || {})
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 9, minWidth: 0 }}>
        {isCritical ? (
          <AlertTriangle size={19} color="#dc2626" style={{ flexShrink: 0, marginTop: 2 }} />
        ) : (
          <HardDrive size={19} color="#d97706" style={{ flexShrink: 0, marginTop: 2 }} />
        )}
        <div style={{ fontSize: 12.6, lineHeight: 1.55, minWidth: 0 }}>
          <div style={{ fontWeight: 800, fontSize: 13.2 }}>
            {health.title || (isCritical ? 'បញ្ហាឃ្លាំងផ្ទុករូបភាព (Supabase Storage)' : 'ឃ្លាំងផ្ទុករូបភាពជិតពេញ')}
          </div>
          <div>{health.message}</div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', flexShrink: 0 }}>
        {showSqlButton && (
          <button
            type="button"
            onClick={handleCopySql}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              height: 32,
              padding: '0 11px',
              borderRadius: 8,
              border: 'none',
              background: copiedSql ? '#059669' : '#0f172a',
              color: '#ffffff',
              fontSize: 11.8,
              fontWeight: 700,
              fontFamily: 'inherit',
              cursor: 'pointer'
            }}
          >
            {copiedSql ? <Check size={13} /> : <Copy size={13} />}
            <span>{copiedSql ? 'បានចម្លង SQL!' : 'ចម្លងកូដ SQL បង្កើត Bucket'}</span>
          </button>
        )}

        <button
          type="button"
          disabled={rechecking}
          onClick={handleRecheck}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            height: 32,
            padding: '0 10px',
            borderRadius: 8,
            border: `1px solid ${isCritical ? '#fca5a5' : '#fcd34d'}`,
            background: '#ffffff',
            color: isCritical ? '#991b1b' : '#92400e',
            fontSize: 11.8,
            fontWeight: 700,
            fontFamily: 'inherit',
            cursor: 'pointer'
          }}
        >
          <RefreshCw size={13} />
          <span>{rechecking ? 'កំពុងឆែក...' : 'ឆែកឡើងវិញ'}</span>
        </button>

        {canEdit && (
          <button
            type="button"
            onClick={handleDismiss}
            title="បិទសារព្រមាន"
            style={{
              width: 30,
              height: 30,
              borderRadius: 8,
              border: 'none',
              background: 'rgba(0,0,0,0.06)',
              color: isCritical ? '#991b1b' : '#92400e',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer'
            }}
          >
            <X size={15} />
          </button>
        )}
      </div>
    </div>
  );
}
