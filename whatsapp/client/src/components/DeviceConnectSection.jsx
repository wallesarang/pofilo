import React, { useState, useEffect } from 'react';
import { api } from '../api';
import {
  Smartphone,
  QrCode,
  CheckCircle2,
  RefreshCw,
  LogOut,
  ArrowRight,
  Sparkles,
  AlertCircle
} from 'lucide-react';

export default function DeviceConnectSection({ user, stats, onStatusChange }) {
  const cacheKey = user?.id ? `wh_device_status_${user.id}` : (user?.email ? `wh_device_status_${user.email}` : 'wh_device_status');
  const authHeaders = {
    ...(user?.id ? { 'x-user-id': user.id } : {}),
    ...(user?.email ? { 'x-user-email': user.email } : {})
  };

  // Instant recovery from sessionStorage on refresh
  const [deviceStatus, setDeviceStatus] = useState(() => {
    try {
      const cached = sessionStorage.getItem(cacheKey);
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(() => {
    try {
      return !sessionStorage.getItem(cacheKey);
    } catch {
      return true;
    }
  });
  const [showQr, setShowQr] = useState(false);
  const [qrData, setQrData] = useState(null);
  const [loadingQr, setLoadingQr] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [qrError, setQrError] = useState(null);

  // Poll device connection status
  const fetchDeviceStatus = async () => {
    if (!user?.id && !user?.email) return;
    try {
      const res = await api('/api/user/device/status', {
        headers: authHeaders
      });
      const data = await res.json();
      if (data.success) {
        setDeviceStatus(data);
        try {
          sessionStorage.setItem(cacheKey, JSON.stringify(data));
        } catch { /* silent */ }

        // If ready, close QR view and trigger callback
        if (data.ready && data.phone) {
          setShowQr(false);
          if (onStatusChange) onStatusChange();
        }
      }
    } catch {
      /* silent */
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!user?.id && !user?.email) {
      setLoading(false);
      return;
    }
    fetchDeviceStatus();
    const interval = setInterval(fetchDeviceStatus, 3000);
    return () => clearInterval(interval);
  }, [user]);

  // Fetch live WhatsApp QR Code
  const fetchQrCode = async () => {
    setLoadingQr(true);
    setQrError(null);
    try {
      const res = await api('/api/user/device/qr', {
        headers: authHeaders
      });
      const data = await res.json();
      if (data.success && data.qr) {
        setQrData(data.qr);
      } else if (data.ready && data.phone) {
        setShowQr(false);
        fetchDeviceStatus();
      } else {
        setQrError('QR code is generating. Retrying in a moment...');
      }
    } catch (err) {
      setQrError('Could not connect to gateway server.');
    } finally {
      setLoadingQr(false);
    }
  };

  // When user clicks the one button to show QR, fetch it immediately and poll
  useEffect(() => {
    let qrInterval;
    if (showQr) {
      fetchQrCode();
      qrInterval = setInterval(fetchQrCode, 4000);
    }
    return () => {
      if (qrInterval) clearInterval(qrInterval);
    };
  }, [showQr]);

  // Force regenerate QR code
  const handleRefreshQr = async () => {
    setLoadingQr(true);
    setQrError(null);
    try {
      const res = await api('/api/user/device/refresh-qr', {
        method: 'POST',
        headers: authHeaders
      });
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

  // Hard Wipe Session & Generate Fresh QR Code
  const [resetting, setResetting] = useState(false);
  const handleResetSession = async () => {
    setResetting(true);
    setLoadingQr(true);
    setQrData(null);
    setQrError('Wiping session on server and generating fresh QR...');
    try {
      const res = await api('/api/user/device/reset', {
        method: 'POST',
        headers: authHeaders
      });
      const data = await res.json();
      if (data.success && data.qr) {
        setQrData(data.qr);
        setQrError(null);
      } else {
        setQrError('Session wiped. Starting fresh socket, fetching new QR code...');
        setTimeout(fetchQrCode, 2000);
      }
    } catch (err) {
      setQrError('Failed to reset session: ' + err.message);
    } finally {
      setResetting(false);
      setLoadingQr(false);
    }
  };

  // Disconnect device
  const handleDisconnect = async () => {
    if (!confirm('Disconnect your personal WhatsApp? Your daily limit will return to standard free tier.')) return;
    setDisconnecting(true);
    try {
      const res = await api('/api/user/device/disconnect', {
        method: 'POST',
        headers: authHeaders
      });
      const data = await res.json();
      if (data.success) {
        setShowQr(false);
        setQrData(null);
        setDeviceStatus({ success: true, ready: false });
        try {
          sessionStorage.removeItem(cacheKey);
        } catch { /* silent */ }
        fetchDeviceStatus();
        if (onStatusChange) onStatusChange();
      }
    } finally {
      setDisconnecting(false);
    }
  };

  const plan = (stats?.profile?.plan || user?.plan || 'free').toLowerCase();
  const isPro = plan === 'pro';
  const isBasic = plan === 'basic' || plan === 'starter_pro';
  const isOwnConnected = Boolean(
    (deviceStatus?.ready && deviceStatus?.phone) ||
    stats?.profile?.has_own_device
  );
  const connectedPhone = deviceStatus?.phone || stats?.profile?.connected_phone || 'Connected Phone';
  const ownLimitText = isPro ? 'Unlimited' : (isBasic ? '5,000/day' : '1,000/day');
  const sharedLimitText = isPro ? '5,000/day' : (isBasic ? '1,000/day' : '300/day');

  return (
    <div className="border border-[#E5E5E5] rounded-xl p-6 sm:p-8 bg-white shadow-sm space-y-6">
      {/* Top Header */}
      <div className="border-b border-[#E5E5E5] pb-5">
        <div className="flex items-center gap-2 mb-1">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#1A1916]">WhatsApp Device</h2>
        </div>
        <p className="text-[13px] text-[#6B6860] leading-relaxed">
          Use our Shared Gateway ({sharedLimitText}) or link your own WhatsApp to unlock <span className="font-semibold text-[#1A1916]">{ownLimitText}</span>.
        </p>
      </div>

      {/* STATE 1: ALREADY LINKED PERSONAL WHATSAPP */}
      {isOwnConnected ? (
        <div className="p-5 rounded-xl bg-[#ECFBF3] border border-[#25D366]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-full bg-[#25D366] text-white flex items-center justify-center shrink-0 shadow-sm">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-[#1A1916] text-sm">
                  Your WhatsApp is Connected: {connectedPhone}
                </span>
                <span className="text-[10.5px] font-mono uppercase bg-[#25D366] text-white px-2 py-0.5 rounded font-bold">
                  {ownLimitText} Active
                </span>
              </div>
              <p className="text-xs text-[#0F9B4B] mt-0.5">
                All messages from your API keys send directly through your own isolated WhatsApp session.
              </p>
            </div>
          </div>

          <button
            onClick={handleDisconnect}
            disabled={disconnecting}
            className="px-3.5 py-2 rounded-lg border border-[#E5E5E5] hover:border-red-200 bg-white hover:bg-red-50 text-xs font-medium text-[#6B6860] hover:text-red-600 transition-colors flex items-center gap-1.5 shrink-0 self-start sm:self-center cursor-pointer"
          >
            {disconnecting ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Disconnecting...</span>
              </>
            ) : (
              <>
                <LogOut className="w-3.5 h-3.5" />
                <span>Disconnect Device</span>
              </>
            )}
          </button>
        </div>
      ) : showQr ? (
        /* STATE 2: QR CODE SCANNER (Direct Linked Device) */
        <div className="p-6 rounded-xl bg-[#FAFAFA] border border-[#E5E5E5] space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E5E5E5] pb-4">
            <div>
              <h3 className="text-base font-semibold text-[#1A1916] flex items-center gap-2">
                <QrCode className="w-4 h-4 text-[#1A1916]" />
                <span>Scan WhatsApp QR Code</span>
                <span className="text-[10px] font-mono bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded">
                  Direct Session
                </span>
              </h3>
              <p className="text-xs text-[#6B6860] mt-0.5">
                Scan this QR code with WhatsApp on your phone to link your number and activate direct gateway delivery.
              </p>
            </div>

            <button
              onClick={() => setShowQr(false)}
              className="text-xs text-[#8E8B82] hover:text-[#1A1916] transition-colors self-start sm:self-auto cursor-pointer"
            >
              {isPro ? '← Back to Pro Gateway' : '← Back to Shared Gateway'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            {/* QR Code Container */}
            <div className="md:col-span-5 flex flex-col items-center justify-center p-6 bg-white border border-[#E5E5E5] rounded-xl shadow-xs">
              {loadingQr && !qrData ? (
                <div className="w-56 h-56 flex flex-col items-center justify-center text-center gap-3">
                  <RefreshCw className="w-8 h-8 text-[#1A1916] animate-spin" />
                  <p className="text-xs text-[#6B6860] font-mono">Generating QR Code...</p>
                </div>
              ) : qrData ? (
                <div className="space-y-3 flex flex-col items-center">
                  <img
                    src={qrData}
                    alt="WhatsApp Web QR Code"
                    className="w-56 h-56 object-contain rounded-lg border border-gray-100 shadow-2xs"
                  />
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Live QR Code
                    </span>
                    <button
                      onClick={handleRefreshQr}
                      disabled={loadingQr || resetting}
                      title="Refresh QR"
                      className="p-1 text-gray-400 hover:text-black rounded transition-colors cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingQr ? 'animate-spin' : ''}`} />
                    </button>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={handleRefreshQr}
                      disabled={loadingQr || resetting}
                      title="Refresh QR"
                      className="text-[11px] font-mono text-[#6B6860] hover:text-[#1A1916] bg-[#F5F5F5] hover:bg-[#EAEAEA] border border-[#E5E5E5] px-2.5 py-1 rounded-md flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <RefreshCw className={`w-3 h-3 ${loadingQr ? 'animate-spin' : ''}`} />
                      <span>Refresh</span>
                    </button>
                    <button
                      onClick={handleResetSession}
                      disabled={resetting || loadingQr}
                      title="Logout and delete current session"
                      className="text-[11px] font-mono text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 px-2.5 py-1 rounded-md flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <LogOut className="w-3 h-3" />
                      <span>Logout Session</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="w-56 min-h-[14rem] flex flex-col items-center justify-center text-center gap-2.5 p-3">
                  <AlertCircle className="w-7 h-7 text-amber-500 shrink-0" />
                  <p className="text-xs text-gray-700 font-medium">
                    {qrError || 'Initializing connection...'}
                  </p>
                  
                  <div className="flex flex-col gap-2 w-full pt-1">
                    <button
                      onClick={fetchQrCode}
                      disabled={loadingQr || resetting}
                      className="text-xs bg-[#1A1916] hover:bg-[#2C2B27] text-white px-3 py-1.5 rounded-lg font-medium cursor-pointer transition-colors flex items-center justify-center gap-1.5 shadow-xs"
                    >
                      <RefreshCw className={`w-3 h-3 ${loadingQr ? 'animate-spin' : ''}`} />
                      <span>{loadingQr ? 'Connecting...' : 'Click to Retry'}</span>
                    </button>
                    
                    <button
                      onClick={handleResetSession}
                      disabled={resetting || loadingQr}
                      className="text-xs bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 px-3 py-1.5 rounded-lg font-medium cursor-pointer transition-colors flex items-center justify-center gap-1.5"
                    >
                      <LogOut className="w-3 h-3" />
                      <span>{resetting ? 'Wiping...' : 'Logout & Reset Session'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Step-by-Step Instructions */}
            <div className="md:col-span-7 space-y-4">
              <div className="space-y-3">
                <h4 className="text-xs font-mono uppercase tracking-wider text-[#1A1916]">
                  How to link your WhatsApp:
                </h4>
                <ol className="text-xs text-[#6B6860] space-y-2.5 list-decimal list-inside leading-relaxed">
                  <li>
                    Open <strong>WhatsApp</strong> on your mobile phone.
                  </li>
                  <li>
                    Tap <strong>Menu</strong> (Android ⋮) or <strong>Settings</strong> (iPhone ⚙️) &gt; <strong>Linked Devices</strong>.
                  </li>
                  <li>
                    Tap <strong>Link a Device</strong> and point your phone camera at the QR code on the left.
                  </li>
                </ol>
              </div>

              {/* Troubleshooting & Session Reset Alert */}
              <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/60 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                  <AlertCircle className="w-4 h-4 text-amber-700" />
                  <span>Stuck or Session Error?</span>
                </div>
                <p className="text-[11px] text-amber-800 leading-relaxed">
                  If WhatsApp shows connection errors, click below to wipe the existing session on the server and generate a fresh clean QR code:
                </p>
                <button
                  onClick={handleResetSession}
                  disabled={resetting || loadingQr}
                  className="bg-amber-800 hover:bg-amber-900 text-white text-xs px-3 py-1.5 rounded-lg font-medium flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{resetting ? 'Wiping Session...' : 'Logout & Generate New Session'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* STATE 3: SHARED GATEWAY (Default) */
        <div className="p-5 rounded-xl bg-[#FAFAFA] border border-[#E5E5E5] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h4 className="text-sm font-semibold text-[#1A1916] flex items-center gap-2 flex-wrap">
              <span>Shared Gateway Active</span>
              <span className="text-[11px] font-mono text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded font-bold">
                {sharedLimitText} ({isPro ? 'Pro' : isBasic ? 'Basic' : 'Free'})
              </span>
            </h4>
            <p className="text-xs text-[#6B6860] leading-relaxed max-w-2xl">
              Sending through our Shared Admin Pool. Link your own WhatsApp below to unlock <strong className="text-[#1A1916]">{ownLimitText}</strong> and send directly from your number.
            </p>
          </div>

          <button
            onClick={() => setShowQr(true)}
            className="px-5 py-2.5 rounded-lg bg-[#1A1916] hover:bg-[#2C2B27] text-white text-xs font-medium transition-all shadow-sm flex items-center gap-2 shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>Link Own WhatsApp ({ownLimitText})</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
