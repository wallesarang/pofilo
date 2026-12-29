import React, { useState, useEffect, useRef } from 'react';
import { api } from '../api';
import {
  fetchMetaCloudConfig,
  connectMetaCloud,
  disconnectMetaCloud,
  sendMetaCloudTest,
  clearMetaCloudLogs
} from '../lib/workspaceApi';
import {
  Smartphone,
  QrCode,
  CheckCircle2,
  RefreshCw,
  LogOut,
  ArrowRight,
  Sparkles,
  AlertCircle,
  ShieldCheck,
  Copy,
  Check,
  Send,
  Loader2,
  KeyRound,
  MousePointerClick,
  ListOrdered,
  Link2,
  Terminal,
  Trash2
} from 'lucide-react';

export default function DeviceConnectSection({ user, stats, onStatusChange, showToast }) {
  const cacheKey = user?.id ? `wh_device_status_${user.id}` : 'wh_device_status';

  const [modeTab, setModeTab] = useState('qr'); // 'qr' | 'meta'

  // ---- QR DIRECT SESSION STATE ----
  const [deviceStatus, setDeviceStatus] = useState(() => {
    try {
      const cached = sessionStorage.getItem(cacheKey);
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [showQr, setShowQr] = useState(false);
  const [qrData, setQrData] = useState(null);
  const [loadingQr, setLoadingQr] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [qrError, setQrError] = useState(null);
  const prevConnectedRef = useRef(Boolean(deviceStatus?.ready && deviceStatus?.phone));

  // ---- META VERIFIED CLOUD API STATE ----
  const [metaCfg, setMetaCfg] = useState(null);
  const [metaLogs, setMetaLogs] = useState([]);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [refreshingLogs, setRefreshingLogs] = useState(false);
  const [phoneNumberId, setPhoneNumberId] = useState('');
  const [wabaId, setWabaId] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [appSecret, setAppSecret] = useState('');
  const [connectingMeta, setConnectingMeta] = useState(false);
  const [disconnectingMeta, setDisconnectingMeta] = useState(false);
  const [metaError, setMetaError] = useState(null);
  const [metaSuccess, setMetaSuccess] = useState(null);
  const [copiedField, setCopiedField] = useState('');

  // Meta Interactive Test Sender
  const [testTo, setTestTo] = useState('');
  const [testMsg, setTestMsg] = useState('Hi! Tap a button below to test your Meta Verified WhatsApp Cloud API:');
  const [testMode, setTestMode] = useState('buttons'); // 'buttons' | 'text'
  const [sendingTest, setSendingTest] = useState(false);
  const [testFeedback, setTestFeedback] = useState(null);

  const fetchDeviceStatus = async () => {
    if (!user?.id && !user?.email) return;
    try {
      const res = await api('/api/user/device/status');
      const data = await res.json();
      if (data.success) {
        setDeviceStatus(data);
        try {
          sessionStorage.setItem(cacheKey, JSON.stringify({ ready: data.ready, phone: data.phone }));
        } catch { }
        const nowReady = Boolean(data.ready && data.phone);
        if (nowReady && !prevConnectedRef.current) {
          prevConnectedRef.current = true;
          setShowQr(false);
          if (onStatusChange) onStatusChange();
        } else if (!nowReady && prevConnectedRef.current) {
          prevConnectedRef.current = false;
        }
      }
    } catch { }
  };

  const reloadMeta = async () => {
    setRefreshingLogs(true);
    const res = await fetchMetaCloudConfig();
    setRefreshingLogs(false);
    if (res.success && res.metaCloud) {
      setMetaCfg(res.metaCloud);
      setMetaLogs(res.logs || []);
      if (res.metaCloud.phoneNumberId) setPhoneNumberId(res.metaCloud.phoneNumberId);
      if (res.metaCloud.wabaId) setWabaId(res.metaCloud.wabaId);
    }
    setLoadingMeta(false);
    return res;
  };

  // Load initial QR status + Meta Cloud status ONCE on mount (NO constant background polling!)
  useEffect(() => {
    if (!user?.id && !user?.email) return;
    fetchDeviceStatus();
    reloadMeta().then((res) => {
      if (res?.success && res?.metaCloud?.connected) setModeTab('meta');
    });
  }, [user?.id]);

  // Only poll QR & device status WHILE actively showing the QR scanner!
  const fetchQrCode = async () => {
    setLoadingQr(true);
    setQrError(null);
    try {
      const res = await api('/api/user/device/qr');
      const data = await res.json();
      if (data.success && data.qr) {
        setQrData(data.qr);
      } else if (data.ready && data.phone) {
        setShowQr(false);
        fetchDeviceStatus();
      } else {
        setQrError('QR code is generating. Retrying in a moment...');
      }
    } catch {
      setQrError('Could not connect to gateway server.');
    } finally {
      setLoadingQr(false);
    }
  };

  useEffect(() => {
    if (!showQr) return;
    fetchQrCode();
    const timer = setInterval(() => {
      fetchDeviceStatus();
      fetchQrCode();
    }, 4500);
    return () => clearInterval(timer);
  }, [showQr]);

  const handleRefreshQr = async () => {
    setLoadingQr(true);
    setQrError(null);
    try {
      const res = await api('/api/user/device/refresh-qr', { method: 'POST' });
      const data = await res.json();
      if (data.success && data.qr) {
        setQrData(data.qr);
      } else {
        setQrError('QR code is regenerating. Please wait 3 seconds...');
        setTimeout(fetchQrCode, 3000);
      }
    } catch {
      setQrError('Failed to refresh QR.');
    } finally {
      setLoadingQr(false);
    }
  };

  const handleResetSession = async () => {
    setResetting(true);
    setLoadingQr(true);
    setQrData(null);
    setQrError('Wiping session on server and generating fresh QR...');
    try {
      const res = await api('/api/user/device/reset', { method: 'POST' });
      const data = await res.json();
      if (data.success && data.qr) {
        setQrData(data.qr);
        setQrError(null);
      } else {
        setQrError('Session wiped. Starting fresh socket...');
        setTimeout(fetchQrCode, 2000);
      }
    } catch (err) {
      setQrError('Failed to reset session: ' + err.message);
    } finally {
      setResetting(false);
      setLoadingQr(false);
    }
  };

  const handleDisconnectQr = async () => {
    if (!confirm('Disconnect your QR WhatsApp device?')) return;
    setDisconnecting(true);
    try {
      const res = await api('/api/user/device/disconnect', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setShowQr(false);
        setQrData(null);
        prevConnectedRef.current = false;
        setDeviceStatus({ success: true, ready: false });
        try { sessionStorage.removeItem(cacheKey); } catch { }
        if (onStatusChange) onStatusChange();
        if (showToast) showToast('QR WhatsApp disconnected');
      }
    } finally {
      setDisconnecting(false);
    }
  };

  const handleConnectMeta = async (e) => {
    e.preventDefault();
    setMetaError(null);
    setMetaSuccess(null);
    setConnectingMeta(true);
    const res = await connectMetaCloud({
      phoneNumberId: phoneNumberId.trim(),
      wabaId: wabaId.trim(),
      accessToken: accessToken.trim(),
      appSecret: appSecret.trim()
    });
    setConnectingMeta(false);
    if (res.success && res.metaCloud) {
      setMetaCfg(res.metaCloud);
      setAccessToken('');
      setAppSecret('');
      setMetaSuccess(`Meta Verified Cloud API connected (${res.metaCloud.verifiedName || res.metaCloud.displayPhone || 'Live'})!`);
      if (onStatusChange) onStatusChange();
      if (showToast) showToast('Meta Verified WhatsApp Cloud API connected');
    } else {
      setMetaError(res.error || 'Could not verify Meta Cloud API credentials.');
    }
    reloadMeta();
  };

  const handleDisconnectMeta = async () => {
    if (!confirm('Disconnect Meta Verified WhatsApp Cloud API?')) return;
    setDisconnectingMeta(true);
    const res = await disconnectMetaCloud();
    setDisconnectingMeta(false);
    if (res.success && res.metaCloud) {
      setMetaCfg(res.metaCloud);
      setMetaSuccess(null);
      if (onStatusChange) onStatusChange();
      if (showToast) showToast('Meta Cloud API disconnected');
    }
  };

  const handleSendMetaTest = async (e) => {
    e.preventDefault();
    if (!testTo.trim()) return;
    setSendingTest(true);
    setTestFeedback(null);
    const payload =
      testMode === 'buttons'
        ? {
            to: testTo.trim(),
            type: 'buttons',
            header: 'Whape Meta Cloud API',
            text: testMsg.trim() || 'Tap any button below:',
            footer: 'Powered by Official Meta Cloud API',
            buttons: [
              { id: '1', title: 'Option 1' },
              { id: '2', title: 'Option 2' },
              { id: '3', title: 'Talk to Team' }
            ]
          }
        : {
            to: testTo.trim(),
            type: 'text',
            text: testMsg.trim() || 'Hello from Meta Verified WhatsApp Cloud API!'
          };
    const res = await sendMetaCloudTest(payload);
    setSendingTest(false);
    if (res.success) {
      setTestFeedback({ ok: true, text: `Delivered to ${res.recipient} (ID: ${res.messageId || 'ok'})` });
    } else {
      setTestFeedback({ ok: false, text: res.error || 'Send failed.' });
    }
    reloadMeta();
  };

  const copyText = (val, key) => {
    if (!val) return;
    navigator.clipboard.writeText(val);
    setCopiedField(key);
    setTimeout(() => setCopiedField(''), 1800);
    if (showToast) showToast('Copied to clipboard');
  };

  const plan = (stats?.profile?.plan || user?.plan || 'free').toLowerCase();
  const isPro = plan === 'pro';
  const isBasic = plan === 'basic' || plan === 'starter_pro';
  const isQrConnected = Boolean(deviceStatus?.ready && deviceStatus?.phone);
  const isMetaConnected = Boolean(metaCfg?.connected);
  const connectedPhone = deviceStatus?.phone || stats?.profile?.connected_phone || 'Connected Phone';
  const ownLimitText = isPro ? 'Unlimited' : isBasic ? '5,000/day' : '100/day';

  return (
    <div className="space-y-5">
      {/* Dual Mode Switcher Header */}
      <div className="rounded-2xl bg-white border border-[#EAE8E1] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-[#171614]">
              WhatsApp Connection
            </h2>
            <p className="text-[13px] text-[#66635B] mt-0.5">
              Choose how to connect WhatsApp: <strong>QR Direct Session</strong> or <strong>Meta Verified Cloud API</strong> (supports native clickable buttons, interactive lists, CTA URLs &amp; templates).
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {isMetaConnected && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EDF9F2] border border-[#CBEFD9] text-[#128C4A] text-xs font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Meta Cloud Live</span>
              </span>
            )}
            {isQrConnected && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EDF9F2] border border-[#CBEFD9] text-[#128C4A] text-xs font-semibold">
                <Smartphone className="w-3.5 h-3.5" />
                <span>QR Live · {connectedPhone}</span>
              </span>
            )}
          </div>
        </div>

        {/* Two Connection Option Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <button
            type="button"
            onClick={() => setModeTab('qr')}
            className={`text-left p-4 rounded-2xl border-2 transition-all cursor-pointer flex items-start justify-between gap-3 ${
              modeTab === 'qr'
                ? 'border-[#171614] bg-[#FAF9F6]'
                : 'border-[#EAE8E1] bg-white hover:border-[#CFCBC0]'
            }`}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-white border border-[#EAE8E1] flex items-center justify-center text-[#171614] shrink-0">
                <QrCode className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold text-[#171614]">Option 1 · QR Code Connect</span>
                  <span className={`text-[10px] font-mono px-2 py-0.5 rounded font-semibold ${
                    isQrConnected ? 'bg-[#EDF9F2] text-[#128C4A]' : 'bg-[#F3F2EE] text-[#66635B]'
                  }`}>
                    {isQrConnected ? 'CONNECTED' : '15-SEC SETUP'}
                  </span>
                </div>
                <p className="text-xs text-[#66635B] mt-1 leading-relaxed">
                  Scan QR with Personal WhatsApp or WhatsApp Business. Zero Meta approval needed, {ownLimitText} quota.
                </p>
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setModeTab('meta')}
            className={`text-left p-4 rounded-2xl border-2 transition-all cursor-pointer flex items-start justify-between gap-3 ${
              modeTab === 'meta'
                ? 'border-[#128C4A] bg-[#EDF9F2]/60'
                : 'border-[#EAE8E1] bg-white hover:border-[#CBEFD9]'
            }`}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#EDF9F2] border border-[#CBEFD9] flex items-center justify-center text-[#128C4A] shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold text-[#171614]">Option 2 · Meta Verified Cloud API</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#128C4A] text-white font-semibold">
                    {isMetaConnected ? 'VERIFIED LIVE' : 'OFFICIAL API'}
                  </span>
                </div>
                <p className="text-xs text-[#66635B] mt-1 leading-relaxed">
                  Connect official Meta API key for native clickable Reply Buttons, Interactive Lists, CTA URLs &amp; Templates.
                </p>
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* ================================================================= */}
      {/* OPTION 1: QR CODE DIRECT SESSION                                  */}
      {/* ================================================================= */}
      {modeTab === 'qr' && (
        <div className="rounded-2xl bg-white border border-[#EAE8E1] p-5 sm:p-6 space-y-5">
          {isQrConnected ? (
            <div className="p-5 rounded-xl bg-[#ECFBF3] border border-[#25D366]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-full bg-[#25D366] text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-[#1A1916] text-sm">
                      QR WhatsApp Connected: {connectedPhone}
                    </span>
                    <span className="text-[10.5px] font-mono uppercase bg-[#25D366] text-white px-2 py-0.5 rounded font-bold">
                      {ownLimitText} Active
                    </span>
                  </div>
                  <p className="text-xs text-[#0F9B4B] mt-0.5">
                    Automations, CRM Chats, Broadcast, Team &amp; API Key run on your linked WhatsApp.
                  </p>
                </div>
              </div>

              <button
                onClick={handleDisconnectQr}
                disabled={disconnecting}
                className="px-3.5 py-2 rounded-lg border border-[#E5E5E5] hover:border-red-200 bg-white hover:bg-red-50 text-xs font-medium text-[#6B6860] hover:text-red-600 transition-colors flex items-center gap-1.5 shrink-0 self-start sm:self-center cursor-pointer"
              >
                {disconnecting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <LogOut className="w-3.5 h-3.5" />}
                <span>{disconnecting ? 'Disconnecting...' : 'Disconnect Device'}</span>
              </button>
            </div>
          ) : showQr ? (
            <div className="p-5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#EAE8E1] pb-4">
                <div>
                  <h3 className="text-base font-semibold text-[#171614] flex items-center gap-2">
                    <QrCode className="w-4 h-4" />
                    <span>Scan WhatsApp QR Code</span>
                  </h3>
                  <p className="text-xs text-[#66635B] mt-0.5">
                    Open WhatsApp → Linked Devices → Link a Device and scan below.
                  </p>
                </div>
                <button
                  onClick={() => setShowQr(false)}
                  className="text-xs text-[#7D7A72] hover:text-[#171614] cursor-pointer"
                >
                  Back
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                <div className="md:col-span-5 flex flex-col items-center justify-center p-5 bg-white border border-[#EAE8E1] rounded-xl">
                  {loadingQr && !qrData ? (
                    <div className="w-56 h-56 flex flex-col items-center justify-center gap-3">
                      <RefreshCw className="w-7 h-7 animate-spin text-[#171614]" />
                      <p className="text-xs font-mono text-[#66635B]">Generating QR...</p>
                    </div>
                  ) : qrData ? (
                    <div className="space-y-3 flex flex-col items-center">
                      <img src={qrData} alt="WhatsApp QR Code" className="w-56 h-56 object-contain rounded-lg border border-gray-100" />
                      <div className="flex items-center gap-2">
                        <button
                          onClick={handleRefreshQr}
                          disabled={loadingQr || resetting}
                          className="text-[11px] font-mono text-[#66635B] hover:text-[#171614] bg-[#FAF9F6] border border-[#EAE8E1] px-2.5 py-1 rounded-md inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RefreshCw className={`w-3 h-3 ${loadingQr ? 'animate-spin' : ''}`} />
                          <span>Refresh</span>
                        </button>
                        <button
                          onClick={handleResetSession}
                          disabled={resetting || loadingQr}
                          className="text-[11px] font-mono text-red-600 bg-red-50 border border-red-200 px-2.5 py-1 rounded-md inline-flex items-center gap-1 cursor-pointer"
                        >
                          <LogOut className="w-3 h-3" />
                          <span>Reset Session</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="w-56 min-h-[14rem] flex flex-col items-center justify-center text-center gap-2.5">
                      <AlertCircle className="w-7 h-7 text-amber-500" />
                      <p className="text-xs text-[#66635B]">{qrError || 'Initializing...'}</p>
                      <button
                        onClick={fetchQrCode}
                        className="text-xs bg-[#171614] text-white px-3 py-1.5 rounded-lg font-medium cursor-pointer"
                      >
                        Retry QR
                      </button>
                    </div>
                  )}
                </div>

                <div className="md:col-span-7 space-y-4">
                  <ol className="text-xs text-[#66635B] space-y-2.5 list-decimal list-inside leading-relaxed">
                    <li>Open <strong>WhatsApp</strong> or <strong>WhatsApp Business</strong> on your phone.</li>
                    <li>Go to <strong>Linked Devices → Link a Device</strong>.</li>
                    <li>Scan the QR code — connection activates automatically.</li>
                  </ol>
                  <button
                    onClick={handleResetSession}
                    disabled={resetting || loadingQr}
                    className="bg-amber-800 hover:bg-amber-900 text-white text-xs px-3.5 py-2 rounded-xl font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{resetting ? 'Wiping Session...' : 'Stuck? Wipe & Generate Fresh QR'}</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h4 className="text-sm font-semibold text-[#171614]">QR WhatsApp not connected</h4>
                <p className="text-xs text-[#66635B] max-w-xl">
                  Link your Personal or Business WhatsApp by scanning a QR code — or switch to <strong>Option 2 (Meta Verified Cloud API)</strong> above for official interactive buttons.
                </p>
              </div>
              <button
                onClick={() => setShowQr(true)}
                className="px-5 py-2.5 rounded-xl bg-[#171614] hover:bg-[#2B2A27] text-white text-xs font-semibold inline-flex items-center gap-2 shrink-0 cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5 text-[#25D366]" />
                <span>Scan QR Code</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* OPTION 2: META VERIFIED WHATSAPP CLOUD API (LIVE!)                */}
      {/* ================================================================= */}
      {modeTab === 'meta' && (
        <div className="space-y-4">
          {/* Capabilities Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { icon: MousePointerClick, title: 'Clickable Reply Buttons', desc: 'Send up to 3 native WhatsApp tap buttons in flows & API calls' },
              { icon: ListOrdered, title: 'Native Interactive Lists', desc: '1-2-3-4 menus open as Meta’s official clickable drawer' },
              { icon: Link2, title: 'CTA URLs & Templates', desc: 'Send verified links, approved templates & green-tick branding' }
            ].map((feat) => {
              const FIcon = feat.icon;
              return (
                <div key={feat.title} className="rounded-2xl bg-white border border-[#EAE8E1] p-4 flex items-start gap-3">
                  <span className="w-8 h-8 rounded-xl bg-[#EDF9F2] border border-[#CBEFD9] text-[#128C4A] flex items-center justify-center shrink-0">
                    <FIcon className="w-4 h-4" />
                  </span>
                  <div>
                    <div className="text-xs font-semibold text-[#171614]">{feat.title}</div>
                    <div className="text-[11px] text-[#66635B] mt-0.5 leading-snug">{feat.desc}</div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left 7 Cols: Connect / Connected Credentials Panel */}
            <div className="lg:col-span-7 rounded-2xl bg-white border border-[#EAE8E1] p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between gap-2 border-b border-[#F0EFEA] pb-3.5">
                <div>
                  <h3 className="text-[15px] font-semibold text-[#171614] flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-[#128C4A]" />
                    <span>Meta Verified Cloud API Credentials</span>
                  </h3>
                  <p className="text-xs text-[#7D7A72] mt-0.5">
                    Verified live against Meta Graph API v21.0 · Access Token stored encrypted/0600 on server and never returned to browser.
                  </p>
                </div>
                {isMetaConnected && (
                  <button
                    type="button"
                    disabled={disconnectingMeta}
                    onClick={handleDisconnectMeta}
                    className="px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-medium inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{disconnectingMeta ? 'Removing...' : 'Disconnect'}</span>
                  </button>
                )}
              </div>

              {isMetaConnected && (
                <div className="p-4 rounded-xl bg-[#EDF9F2] border border-[#CBEFD9] flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#128C4A]" />
                      <span className="text-sm font-semibold text-[#171614]">
                        {metaCfg.verifiedName || 'Verified Business'} · {metaCfg.displayPhone || metaCfg.phoneNumberId}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-[#0F763E]">
                      Quality: {metaCfg.qualityRating || 'GREEN'} · Token: {metaCfg.tokenMask || 'Saved'} · Sent: {metaCfg.totalSent || 0} · Received: {metaCfg.totalReceived || 0}
                    </div>
                  </div>
                </div>
              )}

              <form onSubmit={handleConnectMeta} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">
                      Phone Number ID <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={phoneNumberId}
                      onChange={(e) => setPhoneNumberId(e.target.value)}
                      placeholder="e.g. 109283746512345"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#DEDCD4] focus:border-[#171614] focus:bg-white text-xs font-mono outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">
                      WABA ID <span className="text-[#9A968C]">(optional)</span>
                    </label>
                    <input
                      type="text"
                      value={wabaId}
                      onChange={(e) => setWabaId(e.target.value)}
                      placeholder="WhatsApp Business Account ID"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#DEDCD4] focus:border-[#171614] focus:bg-white text-xs font-mono outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">
                    Permanent System User Access Token <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="password"
                    required={!isMetaConnected}
                    value={accessToken}
                    onChange={(e) => setAccessToken(e.target.value)}
                    placeholder={isMetaConnected ? `Saved (${metaCfg.tokenMask}) — paste new token to rotate` : 'EAAG... (from Meta Business Manager → System Users)'}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#DEDCD4] focus:border-[#171614] focus:bg-white text-xs font-mono outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">
                    Meta App Secret <span className="text-[#9A968C]">(recommended for HMAC webhook security)</span>
                  </label>
                  <input
                    type="password"
                    value={appSecret}
                    onChange={(e) => setAppSecret(e.target.value)}
                    placeholder={metaCfg?.hasAppSecret ? 'Saved on server — paste to update' : 'Optional Meta App Secret'}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#DEDCD4] focus:border-[#171614] focus:bg-white text-xs font-mono outline-none"
                  />
                </div>

                {metaError && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{metaError}</span>
                  </div>
                )}

                {metaSuccess && (
                  <div className="p-3 rounded-xl bg-[#EDF9F2] border border-[#CBEFD9] text-xs text-[#128C4A] flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{metaSuccess}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={connectingMeta}
                  className="px-5 py-2.5 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  {connectingMeta ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                  <span>{connectingMeta ? 'Verifying with Meta...' : isMetaConnected ? 'Update & Re-Verify Meta API' : 'Verify & Connect Meta Cloud API'}</span>
                </button>
              </form>
            </div>

            {/* Right 5 Cols: Webhook Setup + Interactive Button Test Sender */}
            <div className="lg:col-span-5 space-y-4">
              {/* Webhook Configuration Box */}
              <div className="rounded-2xl bg-white border border-[#EAE8E1] p-5 space-y-3.5">
                <div>
                  <h4 className="text-sm font-semibold text-[#171614]">1. Paste Webhook into Meta App</h4>
                  <p className="text-[11.5px] text-[#7D7A72] mt-0.5">
                    In Meta Developers → WhatsApp → Configuration, paste these two values and subscribe to <code className="font-mono text-[#171614]">messages</code>.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <div>
                    <label className="block text-[10.5px] font-mono uppercase text-[#9A968C] mb-1">Callback URL</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        readOnly
                        value={metaCfg?.webhookUrl || 'https://wapi.5araang.in/api/webhooks/whatsapp-cloud'}
                        className="flex-1 px-3 py-2 rounded-lg bg-[#FAF9F6] border border-[#EAE8E1] text-[11px] font-mono text-[#171614] outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => copyText(metaCfg?.webhookUrl || 'https://wapi.5araang.in/api/webhooks/whatsapp-cloud', 'url')}
                        className="p-2 rounded-lg bg-[#171614] text-white cursor-pointer"
                      >
                        {copiedField === 'url' ? <Check className="w-3.5 h-3.5 text-[#25D366]" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10.5px] font-mono uppercase text-[#9A968C] mb-1">Verify Token (Unique to You)</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        readOnly
                        value={loadingMeta ? 'Loading...' : (metaCfg?.webhookVerifyToken || 'Connect to generate')}
                        className="flex-1 px-3 py-2 rounded-lg bg-[#FAF9F6] border border-[#EAE8E1] text-[11px] font-mono text-[#171614] outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => copyText(metaCfg?.webhookVerifyToken || '', 'token')}
                        className="p-2 rounded-lg bg-[#171614] text-white cursor-pointer"
                      >
                        {copiedField === 'token' ? <Check className="w-3.5 h-3.5 text-[#25D366]" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Live Interactive Button Test Box */}
              <div className="rounded-2xl bg-white border border-[#EAE8E1] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-[#171614]">2. Test Native Buttons</h4>
                  <div className="flex items-center gap-1 bg-[#FAF9F6] p-0.5 rounded-lg border border-[#EAE8E1] text-[10.5px]">
                    {['buttons', 'text'].map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTestMode(t)}
                        className={`px-2 py-0.5 rounded-md font-medium capitalize cursor-pointer ${
                          testMode === t ? 'bg-[#171614] text-white' : 'text-[#66635B]'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <form onSubmit={handleSendMetaTest} className="space-y-2.5">
                  <input
                    type="text"
                    value={testTo}
                    onChange={(e) => setTestTo(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#DEDCD4] text-xs font-mono outline-none"
                  />
                  <textarea
                    rows={2}
                    value={testMsg}
                    onChange={(e) => setTestMsg(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#DEDCD4] text-xs outline-none resize-none"
                  />
                  {testFeedback && (
                    <div className={`p-2.5 rounded-xl text-[11px] border ${
                      testFeedback.ok ? 'bg-[#EDF9F2] border-[#CBEFD9] text-[#128C4A]' : 'bg-red-50 border-red-200 text-red-700'
                    }`}>
                      {testFeedback.text}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={!isMetaConnected || sendingTest || !testTo.trim()}
                    className="w-full py-2.5 rounded-xl bg-[#171614] hover:bg-[#2B2A27] disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {sendingTest ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    <span>{sendingTest ? 'Sending...' : testMode === 'buttons' ? 'Send Test Interactive Buttons' : 'Send Test Text'}</span>
                  </button>
                </form>
              </div>
            </div>
          </div>

          {/* 3. LIVE META CLOUD API DIAGNOSTICS & WEBHOOK LOG */}
          <div className="rounded-2xl bg-white border border-[#EAE8E1] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#F0EFEA] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-[#128C4A]" />
                <h4 className="text-sm font-semibold text-[#171614]">Live Meta Cloud API Log</h4>
                <span className="text-[10.5px] font-mono px-2 py-0.5 rounded-full bg-[#F3F2EE] text-[#66635B]">
                  {metaLogs.length} events
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={refreshingLogs}
                  onClick={reloadMeta}
                  className="px-3 py-1.5 rounded-lg bg-[#FAF9F6] hover:bg-[#EAE8E1] border border-[#EAE8E1] text-xs font-medium text-[#171614] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 ${refreshingLogs ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
                {metaLogs.length > 0 && (
                  <button
                    type="button"
                    onClick={async () => {
                      await clearMetaCloudLogs();
                      setMetaLogs([]);
                      if (showToast) showToast('Meta Cloud logs cleared');
                    }}
                    className="px-2.5 py-1.5 rounded-lg text-xs text-red-600 hover:bg-red-50 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Clear</span>
                  </button>
                )}
              </div>
            </div>

            {metaLogs.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#7D7A72]">
                No Meta API events recorded yet. Verify credentials, send a test message, or trigger your Meta webhook to see live status &amp; error logs here.
              </div>
            ) : (
              <div className="divide-y divide-[#F3F2EE] max-h-72 overflow-y-auto font-mono text-[11.5px]">
                {metaLogs.map((logItem) => (
                  <div key={logItem.id} className="px-5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-[#FCFBF9]">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase shrink-0 mt-0.5 ${
                          logItem.status === 'ok'
                            ? 'bg-[#EDF9F2] text-[#128C4A]'
                            : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {logItem.status === 'ok' ? 'OK' : 'ERR'}
                        {logItem.httpCode ? ` ${logItem.httpCode}` : ''}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-[#F3F2EE] text-[#42403B] text-[10px] uppercase shrink-0 mt-0.5">
                        {logItem.event}
                      </span>
                      <div className="min-w-0 break-words text-[#171614]">
                        {logItem.target && (
                          <span className="text-[#66635B] mr-1.5">[{logItem.target}]</span>
                        )}
                        <span>{logItem.detail}</span>
                      </div>
                    </div>
                    <span className="text-[10px] text-[#9A968C] shrink-0">
                      {logItem.timestamp ? new Date(logItem.timestamp).toLocaleString() : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
