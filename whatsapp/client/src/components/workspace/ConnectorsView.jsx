import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  FileSpreadsheet,
  Bell,
  Check,
  Send,
  ExternalLink,
  Loader2,
  AlertCircle,
  CheckCircle2,
  LogOut,
  Database,
  Image as ImageIcon,
  Layers,
  Sparkles,
  RefreshCw
} from 'lucide-react';
import {
  fetchWorkspaceConnectors,
  saveWorkspaceConnectors,
  testGoogleSheetConnector,
  getGoogleSheetsAuthUrl,
  createOrganizedGoogleSheet,
  disconnectGoogleSheets
} from '../../lib/workspaceApi';

function GoogleLogo({ className = 'w-4 h-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z" />
      <path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z" />
      <path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

const SHEET_TABS = [
  {
    name: 'Summary',
    desc: 'Automatic live totals & overview across every tab',
    dot: 'bg-[#128C4A]'
  },
  {
    name: 'Bookings',
    desc: 'Slots, appointments & confirmed schedules',
    dot: 'bg-[#25D366]'
  },
  {
    name: 'Customer Answers',
    desc: 'Form replies & answers collected by automations',
    dot: 'bg-blue-500'
  },
  {
    name: 'Leads',
    desc: 'Incoming contacts, phone numbers & inquiries',
    dot: 'bg-amber-500'
  },
  {
    name: 'Automations & Media',
    desc: 'Orders, tickets, custom flow data & client images',
    dot: 'bg-violet-500'
  }
];

export default function ConnectorsView({ workspace, showToast }) {
  const [loading, setLoading] = useState(true);
  const [googleOAuthConfigured, setGoogleOAuthConfigured] = useState(true);
  const [googleRedirectUri, setGoogleRedirectUri] = useState('');
  const [connectingGoogle, setConnectingGoogle] = useState(false);
  const [provisioningSheet, setProvisioningSheet] = useState(false);
  const [disconnectingGoogle, setDisconnectingGoogle] = useState(false);
  const [testingSheet, setTestingSheet] = useState(false);
  const [savingAlerts, setSavingAlerts] = useState(false);
  const [sheetError, setSheetError] = useState(null);
  const [sheetSuccess, setSheetSuccess] = useState(null);
  const autoProvisionedRef = useRef(false);

  const defaultSheetTitle = workspace?.profile?.businessName && workspace.profile.businessName !== 'My Business'
    ? `${workspace.profile.businessName} — Whape Database`
    : 'Whape Business Database';

  const [connectors, setConnectors] = useState({
    googleSheet: {
      connected: false,
      googleConnected: false,
      googleEmail: '',
      spreadsheetId: '',
      spreadsheetUrl: '',
      sheetName: defaultSheetTitle,
      syncBookings: true,
      syncQuestions: true,
      syncNewLeads: true,
      lastSyncError: ''
    },
    whatsappAlert: {
      enabled: false,
      ownerPhone: '',
      notifyBookings: true,
      notifyQuestions: true,
      notifyHandover: true
    }
  });

  const provisionSheetIfNeeded = useCallback(async (gsCfg) => {
    if (!gsCfg?.googleConnected || gsCfg?.spreadsheetId || autoProvisionedRef.current) return;
    autoProvisionedRef.current = true;
    setProvisioningSheet(true);
    setSheetError(null);
    const res = await createOrganizedGoogleSheet(defaultSheetTitle);
    setProvisioningSheet(false);
    if (res.success && res.connectors) {
      setConnectors(res.connectors);
      setSheetSuccess('Your Google Sheet database was created and organized automatically.');
      if (showToast) showToast('Google Sheet database ready!');
    } else {
      autoProvisionedRef.current = false;
      setSheetError(res.error || 'Could not auto-create your Google Sheet. Click retry below.');
    }
  }, [defaultSheetTitle, showToast]);

  const loadConnectors = useCallback(async () => {
    const cRes = await fetchWorkspaceConnectors();
    if (cRes.success && cRes.connectors) {
      setConnectors(cRes.connectors);
      setGoogleOAuthConfigured(Boolean(cRes.googleOAuthConfigured));
      if (cRes.googleRedirectUri) setGoogleRedirectUri(cRes.googleRedirectUri);
      if (cRes.connectors.googleSheet?.googleConnected && !cRes.connectors.googleSheet?.spreadsheetId) {
        provisionSheetIfNeeded(cRes.connectors.googleSheet);
      }
    }
    setLoading(false);
  }, [provisionSheetIfNeeded]);

  useEffect(() => {
    loadConnectors();
  }, [loadConnectors]);

  // Listen for Google OAuth popup completion
  useEffect(() => {
    const onMessage = (event) => {
      const data = event?.data;
      if (!data || data.type !== 'whape_google_oauth') return;
      setConnectingGoogle(false);
      if (data.success) {
        setSheetError(null);
        setSheetSuccess(`Connected ${data.email ? `(${data.email}) ` : ''}— your Google Sheet database is ready.`);
        autoProvisionedRef.current = false;
        loadConnectors();
        if (showToast) showToast('Google Sheets connected!');
      } else {
        setSheetError(data.error || 'Could not connect Google account.');
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [loadConnectors, showToast]);

  // Handle same-tab redirect fallback (?google=connected)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const g = params.get('google');
      if (g === 'connected') {
        setSheetSuccess('Google account connected — your Google Sheet database is ready.');
        if (showToast) showToast('Google Sheets connected!');
        autoProvisionedRef.current = false;
        loadConnectors();
        window.history.replaceState({}, '', window.location.pathname);
      } else if (g === 'error') {
        setSheetError('Google sign-in was cancelled or failed. Please try again.');
        window.history.replaceState({}, '', window.location.pathname);
      }
    } catch { }
  }, [loadConnectors, showToast]);

  const handleConnectGoogle = async () => {
    setConnectingGoogle(true);
    setSheetError(null);
    setSheetSuccess(null);
    const res = await getGoogleSheetsAuthUrl();
    if (!res.success || !res.authUrl) {
      setConnectingGoogle(false);
      setSheetError(res.error || 'Could not start Google sign-in.');
      return;
    }

    const w = 520;
    const h = 640;
    const left = Math.max(0, (window.screen.width - w) / 2);
    const top = Math.max(0, (window.screen.height - h) / 2);
    const popup = window.open(
      res.authUrl,
      'whape_google_oauth',
      `width=${w},height=${h},left=${left},top=${top},noopener=no`
    );

    if (!popup) {
      window.location.href = res.authUrl;
      return;
    }

    const timer = setInterval(() => {
      if (popup.closed) {
        clearInterval(timer);
        setConnectingGoogle(false);
        loadConnectors();
      }
    }, 800);
  };

  const handleRetryProvision = async () => {
    autoProvisionedRef.current = false;
    await provisionSheetIfNeeded({ googleConnected: true, spreadsheetId: '' });
  };

  const handleDisconnectGoogle = async () => {
    if (!confirm('Disconnect Google Sheets from Whape? Your spreadsheet and data will stay untouched in your Google Drive.')) return;
    setDisconnectingGoogle(true);
    setSheetError(null);
    setSheetSuccess(null);
    const res = await disconnectGoogleSheets();
    setDisconnectingGoogle(false);
    autoProvisionedRef.current = false;
    if (res.success && res.connectors) {
      setConnectors(res.connectors);
      if (showToast) showToast('Google Sheets disconnected');
    } else {
      setSheetError(res.error || 'Could not disconnect Google account.');
    }
  };

  const handleTestSheet = async () => {
    setTestingSheet(true);
    setSheetError(null);
    setSheetSuccess(null);
    const res = await testGoogleSheetConnector();
    setTestingSheet(false);
    if (res.success) {
      if (res.connectors) setConnectors(res.connectors);
      setSheetSuccess('Test entry written to your Google Sheet.');
      if (showToast) showToast('Test entry added to Google Sheet!');
    } else {
      setSheetError(res.error || 'Could not write test entry to Google Sheet.');
    }
  };

  const handleSaveAlerts = async (e) => {
    if (e) e.preventDefault();
    setSavingAlerts(true);
    const payload = {
      ...connectors,
      googleSheet: {
        ...connectors.googleSheet,
        syncBookings: true,
        syncQuestions: true,
        syncNewLeads: true
      }
    };
    const res = await saveWorkspaceConnectors(payload);
    setSavingAlerts(false);
    if (res.success && res.connectors) {
      setConnectors(res.connectors);
      if (showToast) showToast('Owner alerts saved');
    } else if (showToast) {
      showToast(res.error || 'Could not save alerts');
    }
  };

  if (loading) {
    return (
      <div className="w-full py-16 text-center text-xs text-[#66635B]">
        Loading Storage &amp; Alerts...
      </div>
    );
  }

  const gs = connectors.googleSheet;
  const isConnected = Boolean(gs.googleConnected && gs.spreadsheetId);

  return (
    <div className="w-full max-w-5xl space-y-6 pb-10">
      {/* 1. GOOGLE SHEETS STORAGE (PRIMARY DATABASE — AUTO-ORGANIZED ON CONNECT) */}
      <div className="bg-white border border-[#DEDCD4] rounded-2xl overflow-hidden shadow-2xs">
        {/* Top Hero Strip */}
        <div className="p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5 border-b border-[#EFECE4]">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#EDF9F2] border border-[#CBEFD9] text-[#128C4A] flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-lg font-semibold text-[#171614] tracking-tight">
                  Google Sheets Storage
                </h2>
                {isConnected ? (
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#EDF9F2] text-[#128C4A] border border-[#CBEFD9]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#128C4A]" />
                    Connected
                  </span>
                ) : provisioningSheet ? (
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    Organizing Sheet...
                  </span>
                ) : null}
              </div>
              <p className="text-xs sm:text-[13px] text-[#66635B] max-w-xl leading-relaxed">
                Google Sheets is your client database — no external DB needed. Connect once and Whape automatically creates your sheet and organizes every automation record, answer, lead, booking, and client image into clean tabs.
              </p>
            </div>
          </div>

          {/* Primary Action */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {!gs.googleConnected ? (
              <button
                type="button"
                disabled={connectingGoogle}
                onClick={handleConnectGoogle}
                className="px-5 py-3 rounded-xl bg-[#171614] hover:bg-[#2B2A27] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60 shadow-xs"
              >
                {connectingGoogle ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <span className="w-5 h-5 rounded-full bg-white flex items-center justify-center">
                    <GoogleLogo className="w-3.5 h-3.5" />
                  </span>
                )}
                <span>{connectingGoogle ? 'Connecting...' : 'Connect Google Sheets'}</span>
              </button>
            ) : isConnected ? (
              <>
                {gs.spreadsheetUrl && (
                  <a
                    href={gs.spreadsheetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2.5 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span>Open Google Sheet</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                <button
                  type="button"
                  disabled={testingSheet}
                  onClick={handleTestSheet}
                  className="px-3.5 py-2.5 rounded-xl bg-[#F6F5F0] hover:bg-[#EAE8E1] border border-[#DEDCD4] text-[#171614] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {testingSheet ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5 text-[#128C4A]" />}
                  <span>{testingSheet ? 'Testing...' : 'Test Entry'}</span>
                </button>
                <button
                  type="button"
                  disabled={disconnectingGoogle}
                  onClick={handleDisconnectGoogle}
                  title="Disconnect Google account"
                  className="p-2.5 rounded-xl text-[#7D7A72] hover:text-red-600 hover:bg-red-50 border border-[#DEDCD4] hover:border-red-200 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={provisioningSheet}
                onClick={handleRetryProvision}
                className="px-4 py-2.5 rounded-xl bg-[#171614] hover:bg-[#2B2A27] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {provisioningSheet ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                <span>{provisioningSheet ? 'Setting up Sheet...' : 'Finish Sheet Setup'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Connected Account Bar */}
        {gs.googleConnected && (
          <div className="px-6 py-3 bg-[#FAF9F6] border-b border-[#EFECE4] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5 flex-wrap">
              <Database className="w-3.5 h-3.5 text-[#128C4A]" />
              <span className="font-semibold text-[#171614]">{gs.sheetName || defaultSheetTitle}</span>
              {gs.googleEmail && (
                <span className="text-[#66635B] font-mono text-[11px] bg-white px-2.5 py-0.5 rounded-md border border-[#E6E3DA]">
                  {gs.googleEmail}
                </span>
              )}
            </div>
            <span className="text-[11px] text-[#66635B] inline-flex items-center gap-1.5">
              <Sparkles className="w-3 h-3 text-[#128C4A]" />
              Auto-organized from all your automations
            </span>
          </div>
        )}

        {/* Auto-Organized Tabs Structure (Summary, Bookings, Customer Answers, Leads + Automations & Media) */}
        <div className="p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#171614]">
              <Layers className="w-4 h-4 text-[#128C4A]" />
              <span>Automatically Organized Tabs in Your Sheet</span>
            </div>
            <span className="text-[11px] text-[#7D7A72] inline-flex items-center gap-1">
              <ImageIcon className="w-3.5 h-3.5 text-violet-500" />
              Stores flow data &amp; client images directly in Drive
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {SHEET_TABS.map((tab) => (
              <div
                key={tab.name}
                className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] hover:border-[#D4D1C8] transition-colors"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-[#171614]">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${tab.dot}`} />
                  <span className="truncate">{tab.name}</span>
                </div>
                <p className="text-[11px] text-[#66635B] mt-1.5 leading-relaxed">
                  {tab.desc}
                </p>
              </div>
            ))}
          </div>

          {!googleOAuthConfigured && !gs.googleConnected && (
            <div className="p-3.5 rounded-xl text-xs text-amber-800 bg-amber-50 border border-amber-200">
              Server setup pending: add <code className="font-mono">GOOGLE_OAUTH_CLIENT_ID</code> &amp; <code className="font-mono">GOOGLE_OAUTH_CLIENT_SECRET</code> to VPS <code className="font-mono">.env</code> (redirect: <code className="font-mono">{googleRedirectUri || 'https://wapi.5araang.in/api/workspace/connectors/google/callback'}</code>).
            </div>
          )}

          {sheetSuccess && (
            <div className="p-3 rounded-xl bg-[#EDF9F2] border border-[#CBEFD9] text-xs text-[#128C4A] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{sheetSuccess}</span>
            </div>
          )}

          {(sheetError || gs.lastSyncError) && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{sheetError || gs.lastSyncError}</span>
            </div>
          )}
        </div>
      </div>

      {/* 2. COMPACT REDESIGNED OWNER ALERTS */}
      <form
        onSubmit={handleSaveAlerts}
        className="bg-white border border-[#DEDCD4] rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xs"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#F6F5F0] border border-[#E6E3DA] text-[#171614] flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#171614]">Owner Alerts</h3>
              <p className="text-xs text-[#66635B]">
                Optional calm alert to your WhatsApp when a customer needs human help or completes a flow.
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={connectors.whatsappAlert.enabled}
            onClick={() =>
              setConnectors({
                ...connectors,
                whatsappAlert: {
                  ...connectors.whatsappAlert,
                  enabled: !connectors.whatsappAlert.enabled
                }
              })
            }
            className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
              connectors.whatsappAlert.enabled ? 'bg-[#128C4A]' : 'bg-[#CFCBC0]'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                connectors.whatsappAlert.enabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {connectors.whatsappAlert.enabled && (
          <div className="pt-3 border-t border-[#EFECE4] space-y-3.5">
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="tel"
                value={connectors.whatsappAlert.ownerPhone}
                onChange={(e) =>
                  setConnectors({
                    ...connectors,
                    whatsappAlert: { ...connectors.whatsappAlert, ownerPhone: e.target.value }
                  })
                }
                placeholder="Your WhatsApp number (e.g. +91 98765 43210)"
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#D4D1C8] focus:border-[#171614] focus:bg-white text-xs font-mono outline-none"
              />
              <button
                type="submit"
                disabled={savingAlerts}
                className="px-5 py-2.5 rounded-xl bg-[#171614] hover:bg-[#2B2A27] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                {savingAlerts ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                <span>{savingAlerts ? 'Saving...' : 'Save Alert'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {[
                { key: 'notifyHandover', label: 'Human Handover' },
                { key: 'notifyBookings', label: 'Bookings' },
                { key: 'notifyQuestions', label: 'Automation Replies' }
              ].map((opt) => {
                const active = Boolean(connectors.whatsappAlert[opt.key]);
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() =>
                      setConnectors({
                        ...connectors,
                        whatsappAlert: {
                          ...connectors.whatsappAlert,
                          [opt.key]: !active
                        }
                      })
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                      active
                        ? 'bg-[#EDF9F2] border-[#CBEFD9] text-[#128C4A]'
                        : 'bg-[#FAF9F6] border-[#E6E3DA] text-[#66635B] hover:border-[#D4D1C8]'
                    }`}
                  >
                    <Check className={`w-3 h-3 ${active ? 'opacity-100' : 'opacity-30'}`} />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
