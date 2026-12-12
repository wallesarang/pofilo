import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { Lock, RefreshCw, Smartphone, QrCode, CheckCircle2, AlertCircle, LogOut } from 'lucide-react';

export default function AdminConnectModal({ isOpen, onClose }) {
  const [adminKey, setAdminKey] = useState(localStorage.getItem('wh_admin_secret') || '');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authError, setAuthError] = useState(null);

  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('qr'); // 'qr' or 'pairing'
  const [pairingPhone, setPairingPhone] = useState('');
  const [pairingCode, setPairingCode] = useState(null);
  const [pairingLoading, setPairingLoading] = useState(false);

  useEffect(() => {
    if (isOpen && adminKey) {
      fetchStatus(adminKey);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !isAuthenticated) return;
    const interval = setInterval(() => {
      fetchStatus(adminKey, false);
    }, 4000);
    return () => clearInterval(interval);
  }, [isOpen, isAuthenticated, adminKey]);

  const fetchStatus = async (keyToUse, showSpinner = true) => {
    if (showSpinner) setLoading(true);
    setAuthError(null);
    try {
      const res = await api('/api/admin/whatsapp/status', {
        headers: { 'X-Admin-Key': keyToUse }
      });
      const data = await res.json();

      if (!res.ok) {
        setIsAuthenticated(false);
        setAuthError(data.error || 'Invalid Admin Secret key.');
      } else {
        setIsAuthenticated(true);
        setStatus(data);
        localStorage.setItem('wh_admin_secret', keyToUse);
      }
    } catch (err) {
      setAuthError('Failed to communicate with gateway server.');
    } finally {
      if (showSpinner) setLoading(false);
    }
  };

  const handleAdminLogin = (e) => {
    e.preventDefault();
    fetchStatus(adminKey);
  };

  const handleRequestPairingCode = async (e) => {
    e.preventDefault();
    if (!pairingPhone.trim()) return;

    setPairingLoading(true);
    setPairingCode(null);
    try {
      const res = await api('/api/admin/whatsapp/pairing-code', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Key': adminKey
        },
        body: JSON.stringify({ phone: pairingPhone.trim() })
      });
      const data = await res.json();
      if (data.success && data.code) {
        setPairingCode(data.code);
      } else {
        alert(data.error || 'Failed to request pairing code');
      }
    } catch (err) {
      alert('Error: ' + err.message);
    } finally {
      setPairingLoading(false);
    }
  };

  const handleLogoutSession = async () => {
    if (!confirm('Are you sure you want to disconnect this WhatsApp instance? All outbound messages will halt until re-linked.')) return;

    setLoading(true);
    try {
      await api('/api/admin/whatsapp/logout', {
        method: 'POST',
        headers: { 'X-Admin-Key': adminKey }
      });
      await fetchStatus(adminKey);
    } catch (err) {
      alert('Failed to disconnect: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A1916]/60 backdrop-blur-sm animate-in fade-in"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white border border-[#E5E5E5] rounded-xl w-full max-w-md p-8 relative shadow-2xl">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-[#B0AEA8] hover:text-[#1A1916] text-xl font-sans w-7 h-7 flex items-center justify-center rounded hover:bg-[#F5F5F5] transition-colors"
        >
          ✕
        </button>

        {/* Modal Header */}
        <div className="border-b border-[#E5E5E5] pb-4 mb-6">
          <div className="flex items-center space-x-2 text-[#0F9B4B] font-mono text-[11px] mb-1">
            <Lock className="w-3 h-3" />
            <span>OWNER PORTAL</span>
          </div>
          <h2 className="font-sans text-2xl text-[#1A1916]">Link WhatsApp Session</h2>
          <p className="text-[13px] text-[#6B6860] font-light mt-1">Connect your WhatsApp account to power all outbound API requests.</p>
        </div>

        {/* If Not Authenticated as Admin */}
        {!isAuthenticated ? (
          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label className="font-mono text-[11px] font-light text-[#6B6860] block mb-1.5 tracking-wider">
                ADMIN SECRET KEY
              </label>
              <input
                type="password"
                value={adminKey}
                onChange={(e) => setAdminKey(e.target.value)}
                placeholder="Enter ADMIN_SECRET"
                className="w-full px-3.5 py-2.5 bg-white border border-[#E5E5E5] rounded-md text-[#1A1916] font-mono text-[13px] outline-none focus:border-[#1A1916] transition-colors"
              />
              <p className="text-[11px] text-[#B0AEA8] font-mono mt-1">
                Enter your private gateway ADMIN_SECRET configured on your server
              </p>
            </div>

            {authError && (
              <div className="p-2.5 rounded bg-red-50 border border-red-200 text-xs text-red-600 font-mono">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-md bg-[#1A1916] hover:bg-[#33312B] disabled:opacity-50 text-white font-sans text-[14px] font-medium transition-all"
            >
              {loading ? 'Verifying...' : 'Unlock Owner Controls'}
            </button>
          </form>
        ) : (
          /* Authenticated Admin View */
          <div className="space-y-6">
            {status?.ready ? (
              /* State: Connected */
              <div className="text-center py-4 space-y-4">
                <div className="w-12 h-12 rounded-full bg-[#ECFBF3] border border-[rgba(37,211,102,0.3)] flex items-center justify-center mx-auto text-[#0F9B4B]">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-sans text-2xl text-[#1A1916]">Connected</h3>
                  <p className="font-mono text-[13px] text-[#0F9B4B] font-medium mt-1">
                    Phone: {status.phone || 'Online'}
                  </p>
                  <p className="text-[12px] text-[#6B6860] font-light mt-2 max-w-xs mx-auto leading-relaxed">
                    Direct connection is live and ready. Outbound API requests will dispatch immediately.
                  </p>
                </div>

                <div className="pt-2 flex justify-center">
                  <button
                    onClick={handleLogoutSession}
                    disabled={loading}
                    className="px-4 py-2 rounded-md bg-[#FAFAFA] hover:bg-[#F0EEEA] text-[#1A1916] border border-[#E5E5E5] font-mono text-xs flex items-center space-x-2 transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5 text-red-600" />
                    <span>Disconnect Session</span>
                  </button>
                </div>
              </div>
            ) : (
              /* State: Awaiting Pairing */
              <div className="space-y-4">
                {/* Tabs */}
                <div className="flex border border-[#E5E5E5] rounded-md overflow-hidden p-0.5 bg-[#FAFAFA]">
                  <button
                    onClick={() => setActiveTab('qr')}
                    className={`flex-1 py-1.5 text-xs font-mono transition-all rounded ${
                      activeTab === 'qr' ? 'bg-white shadow-sm font-medium text-[#1A1916]' : 'text-[#6B6860]'
                    }`}
                  >
                    📷 QR Code Scan
                  </button>
                  <button
                    onClick={() => setActiveTab('pairing')}
                    className={`flex-1 py-1.5 text-xs font-mono transition-all rounded ${
                      activeTab === 'pairing' ? 'bg-white shadow-sm font-medium text-[#1A1916]' : 'text-[#6B6860]'
                    }`}
                  >
                    🔢 8-Digit Code
                  </button>
                </div>

                {/* Tab 1: QR */}
                {activeTab === 'qr' && (
                  <div className="text-center space-y-4 py-2">
                    <div className="p-3 bg-[#FAFAFA] border border-[#E5E5E5] rounded-xl inline-block shadow-sm">
                      {status?.qr ? (
                        <img
                          src={status.qr}
                          alt="WhatsApp Linking QR Code"
                          className="w-52 h-52 block rounded mx-auto"
                        />
                      ) : (
                        <div className="w-52 h-52 flex flex-col items-center justify-center text-[#6B6860] font-mono text-xs space-y-2">
                          <RefreshCw className="w-5 h-5 animate-spin text-[#1A1916]" />
                          <span>Generating QR...</span>
                        </div>
                      )}
                    </div>

                    <div className="text-[12px] text-[#6B6860] font-light space-y-1">
                      <p>1. Open WhatsApp &rarr; <b>Linked Devices</b></p>
                      <p>2. Tap <b>Link a device</b> and scan the code above.</p>
                      <p className="text-[11px] text-[#B0AEA8] font-mono pt-1">Auto-updates every 4 seconds.</p>
                    </div>
                  </div>
                )}

                {/* Tab 2: Pairing Code */}
                {activeTab === 'pairing' && (
                  <form onSubmit={handleRequestPairingCode} className="space-y-4 py-2">
                    <p className="text-[12px] text-[#6B6860] font-light">
                      Link without camera: enter your phone number to receive an 8-digit pairing code on your notification.
                    </p>

                    <div>
                      <input
                        type="tel"
                        placeholder="e.g. 9544686861"
                        value={pairingPhone}
                        onChange={(e) => setPairingPhone(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-white border border-[#E5E5E5] rounded-md text-[#1A1916] font-mono text-sm text-center outline-none focus:border-[#1A1916]"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={pairingLoading}
                      className="w-full py-2.5 rounded-md bg-[#1A1916] hover:bg-[#33312B] disabled:opacity-50 text-white font-sans text-[13px] font-medium transition-all"
                    >
                      {pairingLoading ? 'Requesting Code...' : 'Generate 8-Digit Pairing Code'}
                    </button>

                    {pairingCode && (
                      <div className="p-4 rounded-lg bg-[#FAFAFA] border border-[#E5E5E5] text-center space-y-1">
                        <span className="text-[11px] font-mono text-[#6B6860]">Enter this code on your phone:</span>
                        <div className="text-2xl font-mono font-medium tracking-widest text-[#1A1916]">
                          {pairingCode}
                        </div>
                      </div>
                    )}
                  </form>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
