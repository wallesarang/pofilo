import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Bell,
  Check,
  Send,
  ExternalLink,
  Loader2,
  AlertCircle,
  CheckCircle2,
  LogOut,
  Sparkles,
  RefreshCw,
  Database,
  Table2,
  KeyRound,
  Eye,
  EyeOff,
  Activity,
  FlaskConical,
  ShieldCheck,
  Trash2,
  Server
} from 'lucide-react';
import {
  fetchWorkspaceConnectors,
  saveWorkspaceConnectors,
  testGoogleSheetConnector,
  getGoogleSheetsAuthUrl,
  createOrganizedGoogleSheet,
  disconnectGoogleSheets,
  saveDatabaseConnector,
  testDatabaseConnector,
  disconnectDatabaseConnector,
  saveAiModelConnector,
  testAiModelConnector,
  disconnectAiModelConnector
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

function GoogleSheetsLogo({ className = 'w-8 h-8' }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#0F9D58"
        d="M37 45H11c-1.657 0-3-1.343-3-3V6c0-1.657 1.343-3 3-3h18l11 11v28c0 1.657-1.343 3-3 3z"
      />
      <path fill="#87CEAC" d="M29 3v11h11L29 3z" />
      <path fill="#0B8043" d="M29 14l11 11V14H29z" opacity="0.22" />
      <path
        fill="#FFFFFF"
        d="M15 22v15h18V22H15zm8 12.5h-5.5V31H23v3.5zm0-5.5h-5.5v-3.5H23V29zm7.5 5.5H25V31h5.5v3.5zm0-5.5H25v-3.5h5.5V29z"
      />
    </svg>
  );
}

function SupabaseLogo({ className = 'w-5 h-5' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M13.5 21.4c-.5.6-1.5.3-1.5-.5v-7.4h7.4c1 0 1.6 1.1 1 1.9l-6.9 6z" fill="#3ECF8E" />
      <path d="M10.5 2.6c.5-.6 1.5-.3 1.5.5v7.4H4.6c-1 0-1.6-1.1-1-1.9l6.9-6z" fill="#1F9E67" />
    </svg>
  );
}

function CloudflareLogo({ className = 'w-5 h-5' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M17.6 16.5H6.8a3.3 3.3 0 0 1-.4-6.58 4.8 4.8 0 0 1 9.18-1.15A3.6 3.6 0 0 1 17.6 16.5z"
        fill="#F38020"
      />
      <path d="M18.2 12.3a2.6 2.6 0 0 1 2.5 2.6c0 1.4-1.1 2.6-2.5 2.6h-1.2" stroke="#FAAE40" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function NeonLogo({ className = 'w-5 h-5' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="4.5" fill="#0B1F1A" />
      <path d="M7.5 16.5V7.5L14 14.5V7.5h2.5v9L10 9.5v7H7.5z" fill="#00E599" />
    </svg>
  );
}

const DB_PROVIDERS = [
  {
    id: 'supabase',
    name: 'Supabase',
    badge: 'Active Testing',
    tagline: 'Postgres REST API & automatic table discovery',
    urlLabel: 'Supabase Project URL',
    urlPlaceholder: 'https://your-project-ref.supabase.co',
    keyLabel: 'Supabase API Key (Secret)',
    keyPlaceholder: 'eyJhbGciOi... or sb_secret_...',
    pwLabel: 'Database Password (Secret)',
    pwPlaceholder: 'Optional Postgres password',
    Logo: SupabaseLogo,
    accentBg: 'bg-[#EDF9F2]',
    accentBorder: 'border-[#CBEFD9]',
    accentText: 'text-[#128C4A]'
  },
  {
    id: 'cloudflare',
    name: 'Cloudflare',
    badge: 'Early Access',
    tagline: 'Inspect API token & available D1, KV, R2 & Workers',
    urlLabel: 'Cloudflare Endpoint / Account URL (Optional)',
    urlPlaceholder: 'https://api.cloudflare.com/client/v4/accounts/your-account-id',
    keyLabel: 'Cloudflare API Token (Secret)',
    keyPlaceholder: 'Your Cloudflare API token',
    pwLabel: 'Database Secret / Password (Optional)',
    pwPlaceholder: 'Optional D1 / Worker secret',
    Logo: CloudflareLogo,
    accentBg: 'bg-orange-50',
    accentBorder: 'border-orange-200',
    accentText: 'text-orange-700'
  },
  {
    id: 'neon',
    name: 'Neon DB',
    badge: 'Early Access',
    tagline: 'Serverless Postgres URL & Neon API status check',
    urlLabel: 'Neon Database URL / Endpoint',
    urlPlaceholder: 'postgres://user:pass@ep-xxxx.aws.neon.tech/neondb',
    keyLabel: 'Neon API Key (Secret)',
    keyPlaceholder: 'napi_... (for project & status inspection)',
    pwLabel: 'Database Password (Secret)',
    pwPlaceholder: 'Neon role password',
    Logo: NeonLogo,
    accentBg: 'bg-emerald-50',
    accentBorder: 'border-emerald-200',
    accentText: 'text-emerald-800'
  }
];

const AI_MODEL_PROVIDERS = [
  { id: 'openai', name: 'OpenAI / ChatGPT', defModel: 'gpt-4o-mini', placeholder: 'sk-proj-...' },
  { id: 'anthropic', name: 'Anthropic (Claude)', defModel: 'claude-3-5-haiku-latest', placeholder: 'sk-ant-...' },
  { id: 'deepseek', name: 'DeepSeek', defModel: 'deepseek-chat', placeholder: 'sk-...' },
  { id: 'openrouter', name: 'OpenRouter (Router Key)', defModel: 'openrouter/free', placeholder: 'sk-or-v1-...' },
  { id: 'gemini', name: 'Google Gemini', defModel: 'gemini-2.0-flash', placeholder: 'AIza...' },
  { id: 'groq', name: 'Groq', defModel: 'llama-3.3-70b-versatile', placeholder: 'gsk_...' }
];

const TABLE_SLOTS = [
  { key: 'leads', label: 'Leads Table', hint: 'Incoming contacts & inquiries' },
  { key: 'bookings', label: 'Bookings Table', hint: 'Slots & appointments' },
  { key: 'orders', label: 'Orders Table', hint: 'Payments & store orders' },
  { key: 'messages', label: 'Messages Table', hint: 'Automation & chat logs' },
  { key: 'catalog', label: 'Catalog Table', hint: 'Products & pricing items' }
];

const DEFAULT_TABLES = {
  leads: 'leads',
  bookings: 'bookings',
  orders: 'orders',
  messages: 'messages',
  catalog: 'products'
};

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

  // Database Connector state (ONLY Supabase, Cloudflare, Neon DB)
  const [activeDb, setActiveDb] = useState('supabase');
  const [dbForms, setDbForms] = useState({
    supabase: { url: '', accountId: '', apiKey: '', password: '', tables: { ...DEFAULT_TABLES } },
    cloudflare: { url: '', accountId: '', apiKey: '', password: '', tables: { ...DEFAULT_TABLES } },
    neon: { url: '', accountId: '', apiKey: '', password: '', tables: { ...DEFAULT_TABLES } }
  });
  const [showKey, setShowKey] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [savingDb, setSavingDb] = useState(false);
  const [testingDb, setTestingDb] = useState(false);
  const [disconnectingDb, setDisconnectingDb] = useState(false);
  const [dbNotice, setDbNotice] = useState(null); // { type: 'ok' | 'err', text: string }

  // Early Access AI Model Connectors (Text Only)
  const [activeAiProv, setActiveAiProv] = useState('openai');
  const [aiKeyInput, setAiKeyInput] = useState('');
  const [aiModelInput, setAiModelInput] = useState('gpt-4o-mini');
  const [savingAiKey, setSavingAiKey] = useState(false);
  const [testingAiKey, setTestingAiKey] = useState(false);
  const [aiNotice, setAiNotice] = useState(null);

  const defaultSheetTitle =
    workspace?.profile?.businessName &&
    workspace.profile.businessName !== 'My Business' &&
    workspace.profile.businessName !== 'Untitled'
      ? `${workspace.profile.businessName} — Whape Sheet`
      : 'Whape Business Sheet';

  const [connectors, setConnectors] = useState({
    googleSheet: {
      connected: false,
      googleConnected: false,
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
    },
    databases: {
      supabase: { provider: 'supabase', status: 'unconfigured', tables: { ...DEFAULT_TABLES } },
      cloudflare: { provider: 'cloudflare', status: 'unconfigured', tables: { ...DEFAULT_TABLES } },
      neon: { provider: 'neon', status: 'unconfigured', tables: { ...DEFAULT_TABLES } }
    }
  });

  const syncDbFormsFromConfig = useCallback((dbs) => {
    if (!dbs) return;
    setDbForms((prev) => ({
      supabase: {
        url: dbs.supabase?.url || prev.supabase.url || '',
        accountId: '',
        apiKey: '',
        password: '',
        tables: { ...DEFAULT_TABLES, ...(dbs.supabase?.tables || {}) }
      },
      cloudflare: {
        url: dbs.cloudflare?.url || prev.cloudflare.url || '',
        accountId: dbs.cloudflare?.accountId || prev.cloudflare.accountId || '',
        apiKey: '',
        password: '',
        tables: { ...DEFAULT_TABLES, ...(dbs.cloudflare?.tables || {}) }
      },
      neon: {
        url: dbs.neon?.url || prev.neon.url || '',
        accountId: '',
        apiKey: '',
        password: '',
        tables: { ...DEFAULT_TABLES, ...(dbs.neon?.tables || {}) }
      }
    }));
  }, []);

  const provisionSheetIfNeeded = useCallback(async (gsCfg) => {
    if (!gsCfg?.googleConnected || gsCfg?.spreadsheetId || autoProvisionedRef.current) return;
    autoProvisionedRef.current = true;
    setProvisioningSheet(true);
    setSheetError(null);
    const res = await createOrganizedGoogleSheet(defaultSheetTitle);
    setProvisioningSheet(false);
    if (res.success && res.connectors) {
      setConnectors(res.connectors);
      setSheetSuccess('Your Google Sheet was created and organized automatically.');
      if (showToast) showToast('Google Sheet ready!');
    } else {
      autoProvisionedRef.current = false;
      setSheetError(res.error || 'Could not auto-create your Google Sheet. Click retry below.');
    }
  }, [defaultSheetTitle, showToast]);

  const loadConnectors = useCallback(async () => {
    const cRes = await fetchWorkspaceConnectors();
    if (cRes.success && cRes.connectors) {
      setConnectors(cRes.connectors);
      if (cRes.connectors.databases) {
        syncDbFormsFromConfig(cRes.connectors.databases);
      }
      if (cRes.connectors.aiModels?.[activeAiProv]?.model) {
        setAiModelInput(cRes.connectors.aiModels[activeAiProv].model);
      }
      setGoogleOAuthConfigured(Boolean(cRes.googleOAuthConfigured));
      if (cRes.googleRedirectUri) setGoogleRedirectUri(cRes.googleRedirectUri);
      if (cRes.connectors.googleSheet?.googleConnected && !cRes.connectors.googleSheet?.spreadsheetId) {
        provisionSheetIfNeeded(cRes.connectors.googleSheet);
      }
    }
    setLoading(false);
  }, [provisionSheetIfNeeded, syncDbFormsFromConfig]);

  useEffect(() => {
    loadConnectors();
  }, [loadConnectors]);

  useEffect(() => {
    const onMessage = (event) => {
      const data = event?.data;
      if (!data || data.type !== 'whape_google_oauth') return;
      setConnectingGoogle(false);
      if (data.success) {
        setSheetError(null);
        setSheetSuccess('Connected — your Google Sheet is ready.');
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

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const g = params.get('google');
      if (g === 'connected') {
        setSheetSuccess('Connected — your Google Sheet is ready.');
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
    if (!confirm('Disconnect Google Sheets from Whape? Your spreadsheet stays untouched in Google Drive.')) return;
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

  const handleSaveDb = async (e, runTestAfter = false) => {
    if (e) e.preventDefault();
    const form = dbForms[activeDb];
    setSavingDb(true);
    setDbNotice(null);
    const res = await saveDatabaseConnector(activeDb, {
      url: form.url.trim(),
      accountId: activeDb === 'cloudflare' ? form.accountId.trim() : '',
      apiKey: form.apiKey.trim(),
      password: form.password.trim(),
      enabled: true,
      tables: form.tables
    });
    setSavingDb(false);
    if (!res.success) {
      setDbNotice({ type: 'err', text: res.error || 'Could not save database credentials.' });
      return;
    }
    if (res.databases) {
      setConnectors((prev) => ({ ...prev, databases: res.databases }));
      syncDbFormsFromConfig(res.databases);
    }
    if (runTestAfter) {
      await handleTestDb();
    } else {
      setDbNotice({ type: 'ok', text: 'Credentials & table assignments saved securely.' });
      if (showToast) showToast('Database connector saved');
    }
  };

  const handleTestDb = async () => {
    setTestingDb(true);
    setDbNotice(null);
    const res = await testDatabaseConnector(activeDb);
    setTestingDb(false);
    if (res.databases) {
      setConnectors((prev) => ({ ...prev, databases: res.databases }));
    }
    if (res.success) {
      setDbNotice({
        type: 'ok',
        text: res.database?.statusMessage || 'Database connected and reachable.'
      });
      if (showToast) showToast('Database status verified!');
    } else {
      setDbNotice({
        type: 'err',
        text: res.error || res.database?.statusMessage || 'Could not reach database.'
      });
    }
  };

  const handleDisconnectDb = async () => {
    if (!confirm(`Disconnect ${activeDb.toUpperCase()} and clear saved secret credentials?`)) return;
    setDisconnectingDb(true);
    setDbNotice(null);
    const res = await disconnectDatabaseConnector(activeDb);
    setDisconnectingDb(false);
    if (res.success && res.databases) {
      setConnectors((prev) => ({ ...prev, databases: res.databases }));
      setDbForms((prev) => ({
        ...prev,
        [activeDb]: { url: '', accountId: '', apiKey: '', password: '', tables: { ...DEFAULT_TABLES } }
      }));
      setDbNotice({ type: 'ok', text: 'Database disconnected and credentials removed.' });
      if (showToast) showToast('Database disconnected');
    } else {
      setDbNotice({ type: 'err', text: res.error || 'Could not disconnect database.' });
    }
  };

  const handleSaveAiModel = async (activate = false) => {
    setSavingAiKey(true);
    setAiNotice(null);
    const res = await saveAiModelConnector(activeAiProv, {
      apiKey: aiKeyInput.trim(),
      model: aiModelInput.trim(),
      activate
    });
    setSavingAiKey(false);
    if (res.success && res.aiModels) {
      setConnectors((prev) => ({ ...prev, aiModels: res.aiModels }));
      setAiKeyInput('');
      setAiNotice({
        type: 'ok',
        text: activate ? 'API key saved and activated for Wapp AI (Text Only).' : 'API key saved securely.'
      });
      if (showToast) showToast(activate ? 'AI model activated' : 'AI model key saved');
    } else {
      setAiNotice({ type: 'err', text: res.error || 'Could not save API key.' });
    }
  };

  const handleTestAiModel = async () => {
    setTestingAiKey(true);
    setAiNotice(null);
    const res = await testAiModelConnector(activeAiProv);
    setTestingAiKey(false);
    if (res.aiModels) setConnectors((prev) => ({ ...prev, aiModels: res.aiModels }));
    if (res.success) {
      setAiNotice({ type: 'ok', text: res.model?.statusMessage || 'API key verified.' });
      if (showToast) showToast('AI API key verified!');
    } else {
      setAiNotice({ type: 'err', text: res.error || 'API key verification failed.' });
    }
  };

  const handleRemoveAiModel = async () => {
    const res = await disconnectAiModelConnector(activeAiProv);
    if (res.success && res.aiModels) {
      setConnectors((prev) => ({ ...prev, aiModels: res.aiModels }));
      setAiKeyInput('');
      setAiNotice({ type: 'ok', text: 'API key removed.' });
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
      if (showToast) showToast('WhatsApp alerts saved');
    } else if (showToast) {
      showToast(res.error || 'Could not save alerts');
    }
  };

  if (loading) {
    return (
      <div className="w-full py-16 text-center text-xs text-[#66635B]">
        Loading Connectors...
      </div>
    );
  }

  const gs = connectors.googleSheet;
  const isSheetConnected = Boolean(gs.googleConnected && gs.spreadsheetId);
  const currentMeta = DB_PROVIDERS.find((p) => p.id === activeDb) || DB_PROVIDERS[0];
  const currentDbCfg = connectors.databases?.[activeDb] || {
    provider: activeDb,
    status: 'unconfigured',
    tables: { ...DEFAULT_TABLES }
  };
  const currentDbForm = dbForms[activeDb];
  const ActiveLogo = currentMeta.Logo;

  return (
    <div className="w-full max-w-5xl space-y-6 pb-12">
      {/* SINGLE-WORD PAGE TITLE */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#171614]">Connectors</h1>
          <p className="text-xs text-[#66635B] mt-0.5">
            Connect Google Sheets or Early Access testing databases (Supabase, Cloudflare, Neon DB) and assign tables.
          </p>
        </div>
      </div>

      {/* 1. GOOGLE SHEETS CONNECTOR */}
      <div className="bg-white border border-[#DEDCD4] rounded-2xl overflow-hidden shadow-2xs">
        <div className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#F4FBF7] border border-[#DCEFE4] flex items-center justify-center shrink-0">
              <GoogleSheetsLogo className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-base font-semibold text-[#171614] tracking-tight">
                  Google Sheets
                </h2>
                {isSheetConnected ? (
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
              <p className="text-xs text-[#66635B] max-w-xl leading-relaxed">
                Connect once — Whape automatically creates and organizes your Google Sheet for automations, leads, bookings, and media.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {!gs.googleConnected ? (
              <button
                type="button"
                disabled={connectingGoogle}
                onClick={handleConnectGoogle}
                className="px-5 py-2.5 rounded-xl bg-[#171614] hover:bg-[#2B2A27] text-white text-xs font-semibold inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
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
            ) : isSheetConnected ? (
              <>
                {gs.spreadsheetUrl && (
                  <a
                    href={gs.spreadsheetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2.5 rounded-xl bg-[#0F9D58] hover:bg-[#0B8043] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span>Open Sheet</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                <button
                  type="button"
                  disabled={testingSheet}
                  onClick={handleTestSheet}
                  className="px-3.5 py-2.5 rounded-xl bg-[#F6F5F0] hover:bg-[#EAE8E1] border border-[#DEDCD4] text-[#171614] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {testingSheet ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5 text-[#0F9D58]" />}
                  <span>{testingSheet ? 'Testing...' : 'Test Entry'}</span>
                </button>
                <button
                  type="button"
                  disabled={disconnectingGoogle}
                  onClick={handleDisconnectGoogle}
                  title="Disconnect Google Sheets"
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

        {gs.googleConnected && (
          <div className="px-6 py-3 bg-[#FAF9F6] border-t border-[#EFECE4] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <GoogleSheetsLogo className="w-4 h-4 shrink-0" />
              <span className="font-semibold text-[#171614]">{gs.sheetName || defaultSheetTitle}</span>
            </div>
            <span className="text-[11px] text-[#66635B] inline-flex items-center gap-1.5">
              <Sparkles className="w-3 h-3 text-[#0F9D58]" />
              Auto-organized from your automations
            </span>
          </div>
        )}

        {((!googleOAuthConfigured && !gs.googleConnected) || sheetSuccess || sheetError || gs.lastSyncError) && (
          <div className="px-6 pb-5 pt-3 border-t border-[#EFECE4] space-y-2.5">
            {!googleOAuthConfigured && !gs.googleConnected && (
              <div className="p-3 rounded-xl text-xs text-amber-800 bg-amber-50 border border-amber-200">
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
        )}
      </div>

      {/* 2. DATABASE CONNECTORS (EARLY ACCESS · TESTING ONLY — SUPABASE, CLOUDFLARE, NEON DB) */}
      <div className="bg-white border border-[#DEDCD4] rounded-2xl overflow-hidden shadow-2xs">
        <div className="p-6 border-b border-[#EFECE4] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#FAF9F6] border border-[#E6E3DA] flex items-center justify-center shrink-0 text-[#171614]">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-semibold text-[#171614] tracking-tight">
                  Database Connectors
                </h2>
                <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                  <FlaskConical className="w-3 h-3" />
                  Early Access · Testing Only
                </span>
              </div>
              <p className="text-xs text-[#66635B] mt-0.5">
                Supported databases: <strong>Supabase</strong>, <strong>Cloudflare</strong>, and <strong>Neon DB</strong> only. Not enabled for production workloads — currently for testing, status checks, and table assignment (Supabase recommended first).
              </p>
            </div>
          </div>
        </div>

        {/* 3 Supported Database Cards */}
        <div className="p-6 pb-0 grid grid-cols-1 md:grid-cols-3 gap-3">
          {DB_PROVIDERS.map((p) => {
            const cfg = connectors.databases?.[p.id];
            const isSelected = activeDb === p.id;
            const isLive = Boolean(cfg?.connected);
            const Icon = p.Logo;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setActiveDb(p.id);
                  setDbNotice(null);
                  setShowKey(false);
                  setShowPassword(false);
                }}
                className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#171614] text-white border-[#171614] shadow-xs'
                    : 'bg-[#FAF9F6] hover:bg-white text-[#171614] border-[#E6E3DA]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-2.5">
                    <span className={`w-8 h-8 rounded-lg flex items-center justify-center ${isSelected ? 'bg-white/10' : 'bg-white border border-[#E6E3DA]'}`}>
                      <Icon className="w-4.5 h-4.5" />
                    </span>
                    <span className="text-sm font-semibold">{p.name}</span>
                  </div>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                      isLive
                        ? 'bg-[#EDF9F2] text-[#128C4A] border-[#CBEFD9]'
                        : isSelected
                          ? 'bg-white/10 text-amber-300 border-white/15'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {isLive ? 'Connected' : p.badge}
                  </span>
                </div>
                <p className={`text-[11.5px] leading-snug ${isSelected ? 'text-white/75' : 'text-[#66635B]'}`}>
                  {p.tagline}
                </p>
              </button>
            );
          })}
        </div>

        {/* Active Database Config + Status + Table Mapping Panel */}
        <form onSubmit={(e) => handleSaveDb(e, false)} className="p-6 space-y-5">
          {/* Live Status Banner */}
          <div className="rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className={`w-9 h-9 rounded-xl ${currentMeta.accentBg} border ${currentMeta.accentBorder} flex items-center justify-center shrink-0`}>
                <ActiveLogo className="w-5 h-5" />
              </div>
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold text-[#171614]">{currentMeta.name} Status</span>
                  <span
                    className={`inline-flex items-center gap-1 text-[10.5px] font-semibold px-2 py-0.5 rounded-full border ${
                      currentDbCfg.connected
                        ? 'bg-[#EDF9F2] text-[#128C4A] border-[#CBEFD9]'
                        : currentDbCfg.status === 'error'
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : 'bg-white text-[#66635B] border-[#DEDCD4]'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        currentDbCfg.connected
                          ? 'bg-[#128C4A]'
                          : currentDbCfg.status === 'error'
                            ? 'bg-red-500'
                            : 'bg-[#A8A49B]'
                      }`}
                    />
                    {currentDbCfg.connected
                      ? 'Connected (Testing)'
                      : currentDbCfg.status === 'error'
                        ? 'Connection Error'
                        : 'Not Connected'}
                  </span>
                  {currentDbCfg.latencyMs > 0 && (
                    <span className="text-[10.5px] font-mono text-[#66635B]">
                      {currentDbCfg.latencyMs}ms
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#66635B]">
                  {currentDbCfg.statusMessage || 'Add your URL and secret credentials below, then check database status.'}
                </p>
                {currentDbCfg.hasApiKey && currentDbCfg.apiKeyMask && (
                  <div className="flex items-center gap-2 pt-1 flex-wrap">
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono bg-white border border-[#E6E3DA] text-[#171614] px-2 py-0.5 rounded-md">
                      <KeyRound className="w-3 h-3 text-[#128C4A]" />
                      Current API Key: {currentDbCfg.apiKeyMask}
                    </span>
                    {currentDbCfg.hasPassword && currentDbCfg.passwordMask && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono bg-white border border-[#E6E3DA] text-[#66635B] px-2 py-0.5 rounded-md">
                        Password: {currentDbCfg.passwordMask}
                      </span>
                    )}
                    {currentDbCfg.lastCheckedAt && (
                      <span className="text-[10.5px] text-[#8E8B82]">
                        Checked {new Date(currentDbCfg.lastCheckedAt).toLocaleTimeString()}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={testingDb}
                onClick={handleTestDb}
                className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#F3F2EE] border border-[#DEDCD4] text-xs font-semibold text-[#171614] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {testingDb ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Activity className="w-3.5 h-3.5 text-[#128C4A]" />}
                <span>{testingDb ? 'Checking...' : 'Check Status'}</span>
              </button>
              {(currentDbCfg.hasApiKey || currentDbCfg.url) && (
                <button
                  type="button"
                  disabled={disconnectingDb}
                  onClick={handleDisconnectDb}
                  title="Disconnect database"
                  className="p-2 rounded-xl text-[#7D7A72] hover:text-red-600 hover:bg-red-50 border border-[#DEDCD4] hover:border-red-200 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Credentials Inputs */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className={activeDb === 'cloudflare' ? '' : 'md:col-span-2'}>
              <label className="block text-[11.5px] font-medium text-[#42403B] mb-1.5">
                {currentMeta.urlLabel}
              </label>
              <input
                type="text"
                value={currentDbForm.url}
                onChange={(e) =>
                  setDbForms((prev) => ({
                    ...prev,
                    [activeDb]: { ...prev[activeDb], url: e.target.value }
                  }))
                }
                placeholder={currentMeta.urlPlaceholder}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] focus:bg-white border border-[#DEDCD4] focus:border-[#171614] text-xs font-mono text-[#171614] outline-none"
              />
            </div>

            {activeDb === 'cloudflare' && (
              <div>
                <label className="block text-[11.5px] font-medium text-[#42403B] mb-1.5">
                  Cloudflare Account ID <span className="text-[#8E8B82] font-normal">(auto-detected if blank)</span>
                </label>
                <input
                  type="text"
                  value={currentDbForm.accountId}
                  onChange={(e) =>
                    setDbForms((prev) => ({
                      ...prev,
                      cloudflare: { ...prev.cloudflare, accountId: e.target.value }
                    }))
                  }
                  placeholder="32-char Cloudflare Account ID"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] focus:bg-white border border-[#DEDCD4] focus:border-[#171614] text-xs font-mono text-[#171614] outline-none"
                />
              </div>
            )}

            <div>
              <label className="flex items-center justify-between text-[11.5px] font-medium text-[#42403B] mb-1.5">
                <span>{currentMeta.keyLabel}</span>
                <span className="text-[10px] text-[#128C4A] inline-flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" /> Encrypted secret
                </span>
              </label>
              <div className="relative">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={currentDbForm.apiKey}
                  onChange={(e) =>
                    setDbForms((prev) => ({
                      ...prev,
                      [activeDb]: { ...prev[activeDb], apiKey: e.target.value }
                    }))
                  }
                  placeholder={currentDbCfg.hasApiKey ? `Saved (${currentDbCfg.apiKeyMask}) — enter to replace` : currentMeta.keyPlaceholder}
                  className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#FAF9F6] focus:bg-white border border-[#DEDCD4] focus:border-[#171614] text-xs font-mono text-[#171614] outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7D7A72] hover:text-[#171614] cursor-pointer"
                >
                  {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11.5px] font-medium text-[#42403B] mb-1.5">
                {currentMeta.pwLabel}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={currentDbForm.password}
                  onChange={(e) =>
                    setDbForms((prev) => ({
                      ...prev,
                      [activeDb]: { ...prev[activeDb], password: e.target.value }
                    }))
                  }
                  placeholder={currentDbCfg.hasPassword ? `Saved (${currentDbCfg.passwordMask}) — enter to replace` : currentMeta.pwPlaceholder}
                  className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#FAF9F6] focus:bg-white border border-[#DEDCD4] focus:border-[#171614] text-xs font-mono text-[#171614] outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7D7A72] hover:text-[#171614] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          {/* Cloudflare Services Discovery Panel */}
          {activeDb === 'cloudflare' && Array.isArray(currentDbCfg.cloudflareServices) && currentDbCfg.cloudflareServices.length > 0 && (
            <div className="rounded-xl border border-[#EAE8E1] bg-[#FAF9F6] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#171614]">
                  <Server className="w-4 h-4 text-orange-600" />
                  <span>Available Cloudflare Services for Current API Key</span>
                </div>
                {currentDbCfg.accountId && (
                  <span className="text-[10.5px] font-mono text-[#66635B]">
                    Account: {currentDbCfg.accountId.slice(0, 8)}...
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {currentDbCfg.cloudflareServices.map((svc) => (
                  <div
                    key={svc.key}
                    className={`p-3 rounded-xl border bg-white ${
                      svc.available ? 'border-[#CBEFD9]' : 'border-[#EAE8E1]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#171614]">{svc.name}</span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                          svc.available
                            ? 'bg-[#EDF9F2] text-[#128C4A]'
                            : 'bg-[#F3F2EE] text-[#7D7A72]'
                        }`}
                      >
                        {svc.available ? `Available (${svc.count})` : 'Unavailable'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#66635B] mt-1">{svc.detail}</p>
                    {Array.isArray(svc.items) && svc.items.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {svc.items.map((item) => (
                          <span key={item} className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#FAF9F6] border border-[#EAE8E1] text-[#171614]">
                            {item}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Discovered Tables / Projects Chips */}
          {Array.isArray(currentDbCfg.discoveredTables) && currentDbCfg.discoveredTables.length > 0 && (
            <div className="rounded-xl border border-[#EAE8E1] bg-[#FAF9F6] p-3.5 space-y-2">
              <div className="text-[11px] font-semibold text-[#171614] flex items-center gap-1.5">
                <Table2 className="w-3.5 h-3.5 text-[#128C4A]" />
                <span>
                  {activeDb === 'neon' ? 'Detected Neon Projects' : activeDb === 'cloudflare' ? 'Detected D1 Databases' : 'Discovered Tables in Database'}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {currentDbCfg.discoveredTables.map((tbl) => (
                  <span
                    key={tbl}
                    className="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-white border border-[#DEDCD4] text-[#171614]"
                  >
                    {tbl}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Table Assignments */}
          <div className="pt-2 border-t border-[#EFECE4] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Table2 className="w-4 h-4 text-[#171614]" />
                <div>
                  <h3 className="text-xs font-semibold text-[#171614]">Assign Database Tables</h3>
                  <p className="text-[11px] text-[#7D7A72]">
                    Map each Whape data stream to your {currentMeta.name} table name.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {TABLE_SLOTS.map((slot) => (
                <div key={slot.key} className="p-3 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] space-y-1.5">
                  <div className="flex items-center justify-between gap-1">
                    <label className="text-[11.5px] font-semibold text-[#171614]">{slot.label}</label>
                    <span className="text-[10px] text-[#8E8B82]">{slot.hint}</span>
                  </div>
                  <input
                    type="text"
                    list={`whape-tables-${activeDb}`}
                    value={currentDbForm.tables?.[slot.key] || ''}
                    onChange={(e) =>
                      setDbForms((prev) => ({
                        ...prev,
                        [activeDb]: {
                          ...prev[activeDb],
                          tables: {
                            ...prev[activeDb].tables,
                            [slot.key]: e.target.value
                          }
                        }
                      }))
                    }
                    placeholder={DEFAULT_TABLES[slot.key]}
                    className="w-full px-3 py-1.5 rounded-lg bg-white border border-[#DEDCD4] focus:border-[#171614] text-xs font-mono text-[#171614] outline-none"
                  />
                </div>
              ))}
            </div>
            <datalist id={`whape-tables-${activeDb}`}>
              {(currentDbCfg.discoveredTables || []).map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
          </div>

          {dbNotice && (
            <div
              className={`p-3 rounded-xl text-xs flex items-center gap-2 border ${
                dbNotice.type === 'ok'
                  ? 'bg-[#EDF9F2] border-[#CBEFD9] text-[#128C4A]'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {dbNotice.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{dbNotice.text}</span>
            </div>
          )}

          {/* Save & Test Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-[11px] text-[#7D7A72]">
              Testing-only preview · Secrets are AES-encrypted on the server and never exposed in plaintext.
            </span>
            <div className="flex items-center gap-2.5">
              <button
                type="submit"
                disabled={savingDb || testingDb}
                className="px-4 py-2.5 rounded-xl bg-white hover:bg-[#FAF9F6] border border-[#DEDCD4] text-[#171614] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {savingDb ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                <span>Save Tables &amp; Keys</span>
              </button>
              <button
                type="button"
                disabled={savingDb || testingDb}
                onClick={(e) => handleSaveDb(e, true)}
                className="px-4 py-2.5 rounded-xl bg-[#171614] hover:bg-[#2B2A27] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {savingDb || testingDb ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Activity className="w-3.5 h-3.5 text-[#25D366]" />}
                <span>Save &amp; Test Connection</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* 2B. AI MODEL API KEYS (EARLY ACCESS · TEXT ONLY — OPENAI, ANTHROPIC, DEEPSEEK, OPENROUTER, GEMINI, GROQ) */}
      <div className="bg-white border border-[#DEDCD4] rounded-2xl overflow-hidden shadow-2xs">
        <div className="p-6 border-b border-[#EFECE4] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#EDF9F2] border border-[#CBEFD9] flex items-center justify-center shrink-0 text-[#128C4A]">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-semibold text-[#171614] tracking-tight">
                  AI Model API Keys
                </h2>
                <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                  <FlaskConical className="w-3 h-3" />
                  Early Access · Text Only
                </span>
              </div>
              <p className="text-xs text-[#66635B] mt-0.5">
                Connect your own OpenAI (ChatGPT), Anthropic (Claude), DeepSeek, OpenRouter, Gemini, or Groq API key for unlimited text generation. Sent messages cost ₹0.10 each.
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <div className="flex flex-wrap gap-2">
            {AI_MODEL_PROVIDERS.map((p) => {
              const cfg = connectors.aiModels?.[p.id];
              const selected = activeAiProv === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setActiveAiProv(p.id);
                    setAiKeyInput('');
                    setAiModelInput(cfg?.model || p.defModel);
                    setAiNotice(null);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-2 ${
                    selected
                      ? 'bg-[#171614] text-white border-[#171614]'
                      : 'bg-[#FAF9F6] text-[#171614] border-[#E6E3DA] hover:bg-white'
                  }`}
                >
                  <span>{p.name}</span>
                  {cfg?.active && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#25D366]" title="Active in Wapp AI" />
                  )}
                  {!cfg?.active && cfg?.hasApiKey && (
                    <span className="text-[10px] opacity-70">Saved</span>
                  )}
                </button>
              );
            })}
          </div>

          {(() => {
            const pMeta = AI_MODEL_PROVIDERS.find((x) => x.id === activeAiProv) || AI_MODEL_PROVIDERS[0];
            const pCfg = connectors.aiModels?.[activeAiProv] || {};
            return (
              <div className="rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#171614]">{pMeta.name}</span>
                      {pCfg.active && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#EDF9F2] text-[#128C4A] border border-[#CBEFD9]">
                          Active
                        </span>
                      )}
                    </div>
                    {pCfg.hasApiKey && pCfg.apiKeyMask && (
                      <div className="text-[11px] font-mono text-[#128C4A]">
                        Saved Key: {pCfg.apiKeyMask} {pCfg.statusMessage ? `· ${pCfg.statusMessage}` : ''}
                      </div>
                    )}
                  </div>
                  {pCfg.hasApiKey && (
                    <button
                      type="button"
                      onClick={handleRemoveAiModel}
                      className="text-xs text-red-600 hover:underline cursor-pointer"
                    >
                      Remove Key
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[#42403B] mb-1">
                      Secret API Key
                    </label>
                    <input
                      type="password"
                      value={aiKeyInput}
                      onChange={(e) => setAiKeyInput(e.target.value)}
                      placeholder={pCfg.hasApiKey ? `Saved (${pCfg.apiKeyMask}) — enter to replace` : pMeta.placeholder}
                      className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#DEDCD4] focus:border-[#171614] text-xs font-mono outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#42403B] mb-1">
                      Model ID
                    </label>
                    <input
                      type="text"
                      value={aiModelInput}
                      onChange={(e) => setAiModelInput(e.target.value)}
                      placeholder={pMeta.defModel}
                      className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#DEDCD4] focus:border-[#171614] text-xs font-mono outline-none"
                    />
                  </div>
                </div>

                {aiNotice && (
                  <div
                    className={`p-2.5 rounded-xl text-xs border flex items-center gap-2 ${
                      aiNotice.type === 'ok'
                        ? 'bg-[#EDF9F2] border-[#CBEFD9] text-[#128C4A]'
                        : 'bg-red-50 border-red-200 text-red-700'
                    }`}
                  >
                    {aiNotice.type === 'ok' ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
                    <span>{aiNotice.text}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={testingAiKey || !pCfg.hasApiKey}
                    onClick={handleTestAiModel}
                    className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#F3F2EE] border border-[#DEDCD4] disabled:opacity-50 text-xs font-semibold text-[#171614] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {testingAiKey ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Activity className="w-3.5 h-3.5 text-[#128C4A]" />}
                    <span>Test Key</span>
                  </button>
                  <button
                    type="button"
                    disabled={savingAiKey}
                    onClick={() => handleSaveAiModel(false)}
                    className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#F3F2EE] border border-[#DEDCD4] text-xs font-semibold text-[#171614] cursor-pointer"
                  >
                    Save Key
                  </button>
                  <button
                    type="button"
                    disabled={savingAiKey}
                    onClick={() => handleSaveAiModel(true)}
                    className="px-4 py-2 rounded-xl bg-[#171614] hover:bg-[#2B2A27] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {savingAiKey ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5 text-[#25D366]" />}
                    <span>Save &amp; Activate</span>
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* 3. COMPACT WHATSAPP OWNER ALERTS (NO EMAIL) */}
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
              <h3 className="text-sm font-semibold text-[#171614]">WhatsApp Owner Alerts</h3>
              <p className="text-xs text-[#66635B]">
                Optional WhatsApp alert when a customer requests human help or completes a flow.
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
              connectors.whatsappAlert.enabled ? 'bg-[#0F9D58]' : 'bg-[#CFCBC0]'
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
                        ? 'bg-[#EDF9F2] border-[#CBEFD9] text-[#0F9D58]'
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
