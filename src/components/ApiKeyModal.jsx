import React, { useState, useEffect } from 'react';
import {
  X,
  Key,
  ShieldCheck,
  ExternalLink,
  Trash2,
  Send,
  Search,
  CheckCircle2,
  AlertCircle,
  Loader2,
  MessageSquare,
  RefreshCw,
  Activity,
  Copy,
  Check
} from 'lucide-react';
import { getStoredApiKey, setStoredApiKey } from '../utils/storage';
import { toKhmerDigits } from '../utils/khmerNumerals';
import {
  getGeminiKeyHealthSnapshot,
  subscribeGeminiKeyHealth,
  runFullKeyPoolHealthCheck,
  ADMIN_ALERT_CHAT_ID
} from '../utils/geminiKeyMonitor';
import {
  getTelegramConfig,
  saveTelegramConfig,
  clearTelegramConfig,
  detectTelegramChats,
  sendTelegramTestMessage,
  isServerManagedBotToken,
  SERVER_MANAGED_BOT_TOKEN
} from '../utils/telegramService';

export default function ApiKeyModal(props) {
  if (!props.isOpen) return null;
  return <ApiKeyModalInner {...props} />;
}

function ApiKeyModalInner({
  onClose,
  onKeySaved,
  onTelegramConfigSaved
}) {
  const [apiKey, setApiKey] = useState(() => getStoredApiKey());
  const [initialTg] = useState(() => getTelegramConfig());
  const [botToken, setBotToken] = useState(() =>
    isServerManagedBotToken(initialTg.botToken) ? '' : initialTg.botToken || ''
  );
  const [chatId, setChatId] = useState(() => initialTg.chatId || 'ALL');
  const [chatTitle, setChatTitle] = useState(() => initialTg.chatTitle || '');
  const [botUsername, setBotUsername] = useState(() => initialTg.botUsername || '');
  const [detectedChats, setDetectedChats] = useState(() => (Array.isArray(initialTg.subscribers) ? initialTg.subscribers : []));
  const [isDetectingChat, setIsDetectingChat] = useState(false);
  const [isTestingBot, setIsTestingBot] = useState(false);
  const [keyHealth, setKeyHealth] = useState(() => getGeminiKeyHealthSnapshot());
  const [copiedCronUrl, setCopiedCronUrl] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null); // { type: 'success' | 'error' | 'info', text: string }

  useEffect(() => {
    const unsub = subscribeGeminiKeyHealth(() => {
      setKeyHealth(getGeminiKeyHealthSnapshot());
    });
    return () => unsub();
  }, []);

  const handleDetectChats = async () => {
    setSaveStatus(null);
    setIsDetectingChat(true);
    try {
      const resolvedToken = botToken.trim() || SERVER_MANAGED_BOT_TOKEN;
      const { botInfo, chats } = await detectTelegramChats(resolvedToken);
      const uname = botInfo?.username || '';
      setBotUsername(uname);
      setDetectedChats(chats);

      if (chats.length > 0) {
        setChatId('ALL');
        setChatTitle(`គ្រប់គណនីទាំងអស់ (${chats.length})`);
        const saved = saveTelegramConfig({
          botToken: resolvedToken,
          chatId: 'ALL',
          targetMode: 'ALL',
          botUsername: uname,
          subscribers: chats
        });
        if (onTelegramConfigSaved) onTelegramConfigSaved(saved);
        const namesList = chats.map(c => c.title).join(', ');
        setSaveStatus({
          type: 'success',
          text: `រកឃើញគណនីដែលបាន Start សរុប ${chats.length} គណនី៖ ${namesList}`
        });
      } else {
        setSaveStatus({
          type: 'info',
          text: uname
            ? `Bot (@${uname}) ត្រឹមត្រូវហើយ! សូមចូល Telegram ផ្ញើសារ "/start" ទៅកាន់ @${uname} (ឬដាក់ Bot ចូល Group រួចផ្ញើសារ ១ ម៉ាត់) បន្ទាប់មកចុចប៊ូតុងស្វែងរកនេះម្ដងទៀត។`
            : 'សូមចូលទៅកាន់ Telegram ហើយចុច "/start" ក្នុង Bot របស់បង រួចចុចប៊ូតុងស្វែងរកនេះម្ដងទៀត។'
        });
      }
    } catch (err) {
      setSaveStatus({
        type: 'error',
        text: err?.message || 'មិនអាចស្វែងរក Chat ID បានទេ។'
      });
    } finally {
      setIsDetectingChat(false);
    }
  };

  const handleTestTelegram = async () => {
    setSaveStatus(null);
    setIsTestingBot(true);
    try {
      const resolvedToken = botToken.trim() || SERVER_MANAGED_BOT_TOKEN;
      await sendTelegramTestMessage(resolvedToken, chatId);
      const saved = saveTelegramConfig({
        botToken: resolvedToken,
        chatId,
        chatTitle,
        botUsername
      });
      if (onTelegramConfigSaved) onTelegramConfigSaved(saved);
      setSaveStatus({
        type: 'success',
        text: 'បានផ្ញើសារសាកល្បងចូល Telegram ដោយជោគជ័យ! និងបានរក្សាទុកការកំណត់រួចរាល់។'
      });
    } catch (err) {
      setSaveStatus({
        type: 'error',
        text: err?.message || 'ការផ្ញើសារសាកល្បងបរាជ័យ។'
      });
    } finally {
      setIsTestingBot(false);
    }
  };

  const handleSave = (e) => {
    e.preventDefault();
    setStoredApiKey(apiKey, { isManual: true });
    if (onKeySaved) onKeySaved(apiKey.trim());

    const savedTg = saveTelegramConfig({
      botToken: botToken.trim() || SERVER_MANAGED_BOT_TOKEN,
      chatId,
      chatTitle,
      botUsername
    });
    if (onTelegramConfigSaved) onTelegramConfigSaved(savedTg);

    setSaveStatus({
      type: 'success',
      text: 'បានរក្សាទុកការកំណត់ទាំងអស់ដោយជោគជ័យ!'
    });
    setTimeout(() => {
      setSaveStatus(null);
      onClose();
    }, 900);
  };

  const handleClearTelegram = () => {
    setBotToken('');
    setChatId('');
    setChatTitle('');
    setBotUsername('');
    setDetectedChats([]);
    clearTelegramConfig();
    if (onTelegramConfigSaved) {
      onTelegramConfigSaved({ botToken: '', chatId: '', chatTitle: '', botUsername: '' });
    }
    setSaveStatus({
      type: 'info',
      text: 'បានលុបការកំណត់ Telegram Bot រួចរាល់។'
    });
  };

  const handleClearGemini = () => {
    setApiKey('');
    setStoredApiKey('', { isManual: true });
    if (onKeySaved) onKeySaved('');
    setSaveStatus({
      type: 'info',
      text: 'បានលុប Gemini API Key រួចរាល់។'
    });
  };

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 1400 }}>
      <div
        className="modal-content"
        onClick={e => e.stopPropagation()}
        style={{
          maxWidth: 560,
          width: '95vw',
          maxHeight: '92vh',
          overflowY: 'auto'
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '15px 18px',
            borderBottom: '1px solid #e2e8f0',
            background: '#f8fafc',
            position: 'sticky',
            top: 0,
            zIndex: 5
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                background: 'linear-gradient(135deg, #0088cc 0%, #0284c7 100%)',
                color: '#ffffff',
                padding: 8,
                borderRadius: 9,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Send size={19} />
            </div>
            <div>
              <h2 style={{ fontSize: 15.5, fontWeight: 800, margin: 0, color: '#0f172a' }}>
                ការកំណត់ Telegram Bot និងប្រព័ន្ធ AI
              </h2>
              <p style={{ fontSize: 12, color: '#64748b', margin: 0 }}>
                សម្រាប់បាញ់ឯកសារ PDF, Word និង Excel ចូល Telegram ផ្ទាល់
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'transparent', padding: 6, color: '#64748b', border: 'none', cursor: 'pointer' }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* ============================================================== */}
          {/* SECTION 1: TELEGRAM BOT CONFIGURATION                          */}
          {/* ============================================================== */}
          <div
            style={{
              background: '#f0f9ff',
              border: '1.5px solid #bae6fd',
              borderRadius: 12,
              padding: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 12
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 13.5, fontWeight: 800, color: '#0c4a6e' }}>
                <Send size={16} color="#0284c7" />
                <span>១. ការភ្ជាប់ Telegram Bot (ផ្ញើ PDF / Word / Excel)</span>
              </div>
              {(botToken || chatId) && (
                <button
                  type="button"
                  onClick={handleClearTelegram}
                  style={{
                    background: '#fee2e2',
                    border: '1px solid #fecaca',
                    color: '#b91c1c',
                    borderRadius: 6,
                    padding: '3px 8px',
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4
                  }}
                >
                  <Trash2 size={12} />
                  <span>លុប Bot</span>
                </button>
              )}
            </div>

            {/* Step 1: Bot Token */}
            <div>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: '#0f172a', marginBottom: 5 }}>
                Telegram Bot Token (បានពី @BotFather)៖
              </label>
              <input
                type="text"
                placeholder="ទុកទទេ = ប្រើ Bot ផ្លូវការសាលា (@Annkhlebot — សុវត្ថិភាពលើ Server)"
                value={botToken}
                onChange={e => setBotToken(e.target.value)}
                style={{
                  width: '100%',
                  padding: '9px 11px',
                  fontSize: 13.5,
                  borderRadius: 8,
                  border: '1px solid #93c5fd',
                  background: '#ffffff',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            {/* Step 2: Chat ID + Auto Detect Button */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5, gap: 6, flexWrap: 'wrap' }}>
                <label style={{ fontSize: 12.5, fontWeight: 700, color: '#0f172a' }}>
                  Telegram Chat ID (គណនីផ្ទាល់ខ្លួន ឬ Group)៖
                </label>
                {chatTitle && (
                  <span style={{ fontSize: 11.5, fontWeight: 700, color: '#15803d', background: '#dcfce7', padding: '2px 8px', borderRadius: 10 }}>
                    គោលដៅ៖ {chatTitle}
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  type="text"
                  placeholder="ឧ. 123456789 ឬ -100123456789"
                  value={chatId}
                  onChange={e => setChatId(e.target.value)}
                  style={{
                    flex: 1,
                    minWidth: 160,
                    padding: '9px 11px',
                    fontSize: 13.5,
                    borderRadius: 8,
                    border: '1px solid #93c5fd',
                    background: '#ffffff',
                    boxSizing: 'border-box'
                  }}
                />
                <button
                  type="button"
                  onClick={handleDetectChats}
                  disabled={isDetectingChat}
                  style={{
                    background: '#0284c7',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: 8,
                    padding: '9px 12px',
                    fontSize: 12.5,
                    fontWeight: 700,
                    cursor: isDetectingChat ? 'not-allowed' : 'pointer',
                    opacity: isDetectingChat ? 0.65 : 1,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    whiteSpace: 'nowrap'
                  }}
                >
                  {isDetectingChat ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />}
                  <span>{isDetectingChat ? 'កំពុងស្វែងរក...' : 'ទាញយក Chat ID ស្វ័យប្រវត្តិ'}</span>
                </button>
              </div>
            </div>

            {/* Discovered Chat List Chips (if multiple chats/groups found) */}
            {detectedChats.length > 0 && (
              <div style={{ background: '#ffffff', border: '1px solid #bae6fd', borderRadius: 8, padding: '8px 10px' }}>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: '#0369a1', marginBottom: 6 }}>
                  ជ្រើសរើសគោលដៅផ្ញើឯកសារ (ផ្ញើទៅទាំងអស់ ឬជ្រើសរើសតាមគណនី)៖
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  <button
                    type="button"
                    onClick={() => {
                      setChatId('ALL');
                      setChatTitle(`គ្រប់គណនីទាំងអស់ (${detectedChats.length})`);
                    }}
                    style={{
                      background: String(chatId).toUpperCase() === 'ALL' ? '#0284c7' : '#f1f5f9',
                      color: String(chatId).toUpperCase() === 'ALL' ? '#ffffff' : '#1e293b',
                      border: String(chatId).toUpperCase() === 'ALL' ? '1.5px solid #0369a1' : '1px solid #cbd5e1',
                      borderRadius: 8,
                      padding: '5px 10px',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5
                    }}
                  >
                    <span>📢 គ្រប់គណនីទាំងអស់ ({detectedChats.length})</span>
                  </button>

                  {detectedChats.map(c => {
                    const active = String(c.chatId) === String(chatId);
                    return (
                      <button
                        key={c.chatId}
                        type="button"
                        onClick={() => {
                          setChatId(c.chatId);
                          setChatTitle(c.title);
                        }}
                        style={{
                          background: active ? '#0284c7' : '#f1f5f9',
                          color: active ? '#ffffff' : '#1e293b',
                          border: active ? '1.5px solid #0369a1' : '1px solid #cbd5e1',
                          borderRadius: 8,
                          padding: '5px 10px',
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5
                        }}
                      >
                        <MessageSquare size={13} />
                        <span>{c.title}</span>
                        <span style={{ opacity: 0.8, fontSize: 11 }}>({c.typeLabel})</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quick Test Button & Mini Guide */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <button
                type="button"
                onClick={handleTestTelegram}
                disabled={isTestingBot || !chatId.trim()}
                style={{
                  background: '#15803d',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: 8,
                  padding: '8px 14px',
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: isTestingBot || !chatId.trim() ? 'not-allowed' : 'pointer',
                  opacity: isTestingBot || !chatId.trim() ? 0.6 : 1,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6
                }}
              >
                {isTestingBot ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                <span>{isTestingBot ? 'កំពុងផ្ញើសារសាកល្បង...' : '✈️ សាកល្បងផ្ញើសារ (Test Bot)'}</span>
              </button>

              <a
                href={botUsername ? `https://t.me/${botUsername}` : 'https://t.me/BotFather'}
                target="_blank"
                rel="noreferrer"
                style={{
                  fontSize: 12,
                  color: '#0284c7',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4
                }}
              >
                <span>{botUsername ? `បើក @${botUsername} ក្នុង Telegram` : 'បង្កើត Bot តាម @BotFather'}</span>
                <ExternalLink size={12} />
              </a>
            </div>

            <div style={{ fontSize: 11.5, color: '#334155', lineHeight: 1.5, background: 'rgba(255,255,255,0.7)', padding: '7px 10px', borderRadius: 8 }}>
              💡 <strong>របៀបភ្ជាប់ងាយៗ ៣ ជំហាន៖</strong> (១) បង្កើត Bot នៅ{' '}
              <a href="https://t.me/BotFather" target="_blank" rel="noreferrer" style={{ color: '#0284c7', fontWeight: 700 }}>
                @BotFather
              </a>{' '}
              រួចចម្លង <strong>Token</strong> មកដាក់ខាងលើ ➔ (២) ចូលទៅចុច <strong>Start (/start)</strong> ក្នុង Bot របស់បង ➔ (៣) ចុចប៊ូតុង <strong>«ទាញយក Chat ID ស្វ័យប្រវត្តិ»</strong> រួចចុច <strong>រក្សាទុក</strong>។
            </div>
          </div>

          {/* ============================================================== */}
          {/* SECTION 2: GEMINI AI VISION API KEY                            */}
          {/* ============================================================== */}
          <div
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 12,
              padding: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 10
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 13, fontWeight: 800, color: '#334155' }}>
                <Key size={15} color="#b45309" />
                <span>២. Google Gemini AI Vision API Key (សម្រាប់ស្កេន OCR)</span>
              </div>
              {apiKey && (
                <button
                  type="button"
                  onClick={handleClearGemini}
                  style={{
                    background: '#fee2e2',
                    border: '1px solid #fecaca',
                    color: '#b91c1c',
                    borderRadius: 6,
                    padding: '3px 8px',
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4
                  }}
                >
                  <Trash2 size={12} />
                  <span>លុប Key</span>
                </button>
              )}
            </div>

            <input
              type="password"
              placeholder="AIzaSy..."
              value={apiKey}
              onChange={e => setApiKey(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 11px',
                fontSize: 13.5,
                borderRadius: 8,
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                boxSizing: 'border-box'
              }}
            />

            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: '#166534' }}>
              <ShieldCheck size={15} style={{ flexShrink: 0 }} />
              <span>រក្សាទុកដោយសុវត្ថិភាពលើឧបករណ៍បង និងគាំទ្រ Smart Offline Mode ស្វ័យប្រវត្តិ។</span>
            </div>

            {/* Live Gemini Key Pool Health Dashboard (Auto-Heal + Admin Telegram Alert) */}
            {keyHealth.total > 0 && (
              <div style={{
                marginTop: 4,
                background: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: 10,
                padding: 10,
                display: 'flex',
                flexDirection: 'column',
                gap: 8
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 800, color: '#0f172a' }}>
                    <Activity size={14} color="#0284c7" />
                    <span>ស្ថានភាព ២ កន្ត្រក (Model & Key Pool)</span>
                  </div>
                  <button
                    type="button"
                    disabled={keyHealth.isChecking}
                    onClick={() => runFullKeyPoolHealthCheck({ explicitApiKey: apiKey, force: true, notifyAdmin: true })}
                    style={{
                      background: keyHealth.isChecking ? '#94a3b8' : '#0284c7',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: 6,
                      padding: '5px 10px',
                      fontSize: 11.5,
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      cursor: keyHealth.isChecking ? 'not-allowed' : 'pointer'
                    }}
                  >
                    <RefreshCw size={12} className={keyHealth.isChecking ? 'spin' : ''} />
                    <span>{keyHealth.isChecking ? 'កំពុងពិនិត្យ...' : 'ពិនិត្យ Model & Key ទាំងអស់'}</span>
                  </button>
                </div>

                {/* Summary Pills */}
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', fontSize: 11, fontWeight: 700 }}>
                  <span style={{ background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', borderRadius: 12, padding: '2px 8px' }}>
                    🤖 Model ល្អ: {keyHealth.healthyModelsCount}/{keyHealth.totalModels}
                  </span>
                  <span style={{ background: '#f0fdf4', color: '#166534', border: '1px solid #bbf7d0', borderRadius: 12, padding: '2px 8px' }}>
                    🟢 Key ល្អ: {keyHealth.usableCount}/{keyHealth.total}
                  </span>
                  <span style={{
                    background: keyHealth.quarantineCount > 0 ? '#fef2f2' : '#f8fafc',
                    color: keyHealth.quarantineCount > 0 ? '#b91c1c' : '#64748b',
                    border: `1px solid ${keyHealth.quarantineCount > 0 ? '#fecaca' : '#e2e8f0'}`,
                    borderRadius: 12,
                    padding: '2px 8px'
                  }}>
                    🔒 Key ដាក់ដាច់: {keyHealth.quarantineCount}
                  </span>
                  {keyHealth.checkedAt > 0 && (
                    <span style={{ color: '#64748b', fontWeight: 600, padding: '2px 4px' }}>
                      {keyHealth.source === 'server_24x7' ? '☁️ Server 24/7' : '🌐 Browser'} • {new Date(keyHealth.checkedAt).toLocaleTimeString('km-KH', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  )}
                </div>

                {/* Level 1: Dynamic 2-Pool AI Models Basket */}
                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: '7px 8px' }}>
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#0c4a6e', marginBottom: 5 }}>
                    🤖 កន្ត្រក AI Models ស្វ័យប្រវត្តិ (ប្រើ Model លឿនបំផុតជាលេខ ១ + ប្រណាំង 3.5s)
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {(keyHealth.healthyModelItems || []).map((m, idx) => (
                      <span
                        key={m.model}
                        style={{
                          fontSize: 10.5,
                          fontWeight: 700,
                          padding: '3px 7px',
                          borderRadius: 6,
                          background: idx === 0 ? '#dcfce7' : '#f0fdf4',
                          color: '#166534',
                          border: idx === 0 ? '1.5px solid #22c55e' : '1px solid #bbf7d0',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4
                        }}
                      >
                        <span>{idx === 0 ? '★' : '🟢'}</span>
                        <code>{m.model}</code>
                        <span style={{ opacity: 0.85 }}>({m.statusLabel})</span>
                      </span>
                    ))}
                    {(keyHealth.quarantineModelItems || []).map(m => (
                      <span
                        key={m.model}
                        style={{
                          fontSize: 10.5,
                          fontWeight: 700,
                          padding: '3px 7px',
                          borderRadius: 6,
                          background: '#fef2f2',
                          color: '#b91c1c',
                          border: '1px solid #fecaca',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4
                        }}
                      >
                        <span>🔒</span>
                        <code>{m.model}</code>
                        <span style={{ opacity: 0.85 }}>({m.statusLabel})</span>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Strict 2-Pool Display: Pool 1 (Healthy) vs Pool 2 (Locked Quarantine) */}
                <div style={{
                  maxHeight: 200,
                  overflowY: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  paddingRight: 2
                }}>
                  {/* Pool 1: Healthy Pool (Fastest-First) */}
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 800, color: '#166534', marginBottom: 4 }}>
                      🟢 បន្ទប់ទី ១៖ Key ល្អកំពុងប្រើសម្រាប់ស្កេន ({keyHealth.healthyItems.length})
                    </div>
                    {keyHealth.healthyItems.length === 0 ? (
                      <div style={{ fontSize: 11, color: '#b91c1c', background: '#fef2f2', padding: '6px 8px', borderRadius: 6, border: '1px solid #fecaca' }}>
                        ⚠️ មិនមាន Key ល្អក្នុង Healthy Pool ទេ! សូមចុច «ពិនិត្យ Key ទាំងអស់»
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        {keyHealth.healthyItems.map(it => (
                          <div
                            key={it.id}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 8,
                              padding: '5px 8px',
                              borderRadius: 7,
                              background: it.isSlow ? '#fffbeb' : '#f0fdf4',
                              border: `1px solid ${it.isSlow ? '#fde68a' : '#bbf7d0'}`,
                              fontSize: 11.5
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                              <span style={{ width: 8, height: 8, borderRadius: '50%', background: it.isSlow ? '#d97706' : '#16a34a', flexShrink: 0 }} />
                              <strong style={{ color: '#0f172a', flexShrink: 0 }}>Key #{it.index}</strong>
                              <code style={{ fontSize: 11, color: '#475569', overflow: 'hidden', textOverflow: 'ellipsis' }}>{it.masked}</code>
                            </div>
                            <span style={{ fontWeight: 700, color: it.isSlow ? '#92400e' : '#166534', whiteSpace: 'nowrap', fontSize: 11 }}>
                              {it.statusLabel}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Pool 2: Locked Quarantine Pool (Never handed to user scan until 200 OK!) */}
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 800, color: keyHealth.quarantineItems.length > 0 ? '#b91c1c' : '#64748b', marginBottom: 4 }}>
                      🔒 បន្ទប់ទី ២៖ Key គាំង / ដាក់ដាច់មិនឱ្យ User ប្រើ ({keyHealth.quarantineItems.length})
                    </div>
                    {keyHealth.quarantineItems.length === 0 ? (
                      <div style={{ fontSize: 11, color: '#166534', background: '#f8fafc', padding: '5px 8px', borderRadius: 6, border: '1px dashed #cbd5e1' }}>
                        ✅ គ្មាន Key ជាប់គាំង ឬអស់កូតាក្នុងបន្ទប់ដាក់ដាច់ទេ
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        {keyHealth.quarantineItems.map(it => {
                          const qStyle =
                            it.status === 'invalid'
                              ? { bg: '#fef2f2', color: '#b91c1c', border: '#fecaca', dot: '#dc2626' }
                              : it.status === 'quota'
                                ? { bg: '#fff7ed', color: '#c2410c', border: '#fed7aa', dot: '#ea580c' }
                                : { bg: '#fefce8', color: '#854d0e', border: '#fef08a', dot: '#eab308' };
                          return (
                            <div
                              key={it.id}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 8,
                                padding: '5px 8px',
                                borderRadius: 7,
                                background: qStyle.bg,
                                border: `1px solid ${qStyle.border}`,
                                fontSize: 11.5
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                                <span style={{ width: 8, height: 8, borderRadius: '50%', background: qStyle.dot, flexShrink: 0 }} />
                                <strong style={{ color: '#0f172a', flexShrink: 0 }}>Key #{it.index}</strong>
                                <code style={{ fontSize: 11, color: '#475569', overflow: 'hidden', textOverflow: 'ellipsis' }}>{it.masked}</code>
                              </div>
                              <span style={{ fontWeight: 700, color: qStyle.color, whiteSpace: 'nowrap', fontSize: 10.5 }}>
                                {it.statusLabel}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* 24/7 Server Caretaker Cron URL Box */}
                <div style={{ fontSize: 11, color: '#334155', lineHeight: 1.5, background: '#f0f9ff', border: '1px solid #bae6fd', padding: '7px 9px', borderRadius: 7, display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <div>
                    🛡️ <strong>អ្នកចាំមើល 24/7 លើ Server៖</strong> យក Link ខាងក្រោមទៅដាក់ក្នុង{' '}
                    <a href="https://cron-job.org" target="_blank" rel="noreferrer" style={{ color: '#0284c7', fontWeight: 800 }}>
                      cron-job.org
                    </a>{' '}
                    (ឥតគិតថ្លៃ ២៤/៧ កំណត់រៀងរាល់ <strong>១០ នាទី</strong>) ដើម្បីពិនិត្យ Model &amp; {toKhmerDigits(keyHealth.total || 12)} Keys ទុកមុនជានិច្ច ទោះគ្មានអ្នកបើក App • បាញ់សារ Admin (<code>{ADMIN_ALERT_CHAT_ID}</code>)។
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <code style={{
                      flex: 1,
                      fontSize: 10.5,
                      background: '#ffffff',
                      border: '1px solid #cbd5e1',
                      borderRadius: 5,
                      padding: '4px 7px',
                      color: '#0f172a',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap'
                    }}>
                      {typeof window !== 'undefined' ? `${window.location.origin}/api/key-health` : '/api/key-health'}
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        const url = typeof window !== 'undefined' ? `${window.location.origin}/api/key-health` : '/api/key-health';
                        navigator.clipboard?.writeText(url).then(() => {
                          setCopiedCronUrl(true);
                          setTimeout(() => setCopiedCronUrl(false), 2000);
                        }).catch(() => {});
                      }}
                      style={{
                        background: copiedCronUrl ? '#15803d' : '#0284c7',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: 5,
                        padding: '4px 9px',
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {copiedCronUrl ? <Check size={12} /> : <Copy size={12} />}
                      <span>{copiedCronUrl ? 'បានចម្លង' : 'ចម្លង Link'}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Status Message Banner */}
          {saveStatus && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 8,
                background:
                  saveStatus.type === 'success'
                    ? '#dcfce7'
                    : saveStatus.type === 'error'
                      ? '#fef2f2'
                      : '#e0f2fe',
                border: `1px solid ${
                  saveStatus.type === 'success'
                    ? '#86efac'
                    : saveStatus.type === 'error'
                      ? '#fecaca'
                      : '#7dd3fc'
                }`,
                color:
                  saveStatus.type === 'success'
                    ? '#166534'
                    : saveStatus.type === 'error'
                      ? '#b91c1c'
                      : '#0369a1',
                fontSize: 12.5,
                fontWeight: 700,
                display: 'flex',
                alignItems: 'flex-start',
                gap: 8
              }}
            >
              {saveStatus.type === 'success' ? (
                <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              ) : (
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              )}
              <span>{saveStatus.text}</span>
            </div>
          )}

          {/* Footer Buttons */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                background: '#f1f5f9',
                color: '#475569',
                padding: '9px 16px',
                borderRadius: 8,
                fontSize: 13,
                fontWeight: 700,
                border: '1px solid #cbd5e1',
                cursor: 'pointer'
              }}
            >
              បិទ
            </button>
            <button
              type="submit"
              style={{
                background: 'linear-gradient(135deg, #b45309 0%, #d97706 100%)',
                color: '#ffffff',
                padding: '9px 22px',
                borderRadius: 8,
                fontSize: 13,
                fontWeight: 800,
                border: 'none',
                cursor: 'pointer',
                boxShadow: '0 2px 6px rgba(180, 83, 9, 0.25)'
              }}
            >
              រក្សាទុកការកំណត់
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
