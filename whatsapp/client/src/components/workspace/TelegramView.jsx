import React, { useState, useEffect, useCallback } from 'react';
import {
  Send,
  Bot,
  Smartphone,
  Plus,
  Check,
  Trash2,
  Edit3,
  LogOut,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Users,
  Radio,
  Sparkles,
  RefreshCw,
  X,
  Database,
  GitBranch
} from 'lucide-react';
import {
  fetchWorkspaceTelegram,
  connectTelegramBot,
  disconnectTelegramBot,
  saveTelegramSettings,
  saveTelegramRule,
  deleteTelegramRule,
  sendTelegramBroadcast,
  fetchWorkspaceRecords,
  deleteWorkspaceRecord
} from '../../lib/workspaceApi';

const EMPTY_RULE = {
  id: '',
  name: '',
  triggerType: 'keyword',
  triggersText: '/price, price, catalog',
  matchMode: 'contains',
  replyMode: 'static',
  replyText: '',
  buttons: [],
  enabled: true
};

export default function TelegramView({ isPro = false, onNavigate, onOpenUpgrade, showToast }) {
  const [loading, setLoading] = useState(true);
  const [subTab, setSubTab] = useState('rules'); // 'rules' | 'broadcast' | 'subscribers'
  const [tg, setTg] = useState({
    botConnected: false,
    botId: '',
    botUsername: '',
    botName: '',
    webhookActive: false,
    welcomeEnabled: true,
    welcomeText: '',
    welcomeButtons: [],
    aiAutoReplyEnabled: false,
    rules: [],
    subscribers: [],
    totalRepliesSent: 0,
    totalBroadcastsSent: 0
  });

  // Connect Bot state
  const [botToken, setBotToken] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [statusError, setStatusError] = useState(null);
  const [statusSuccess, setStatusSuccess] = useState(null);

  // Welcome + AI Settings
  const [welcomeEnabled, setWelcomeEnabled] = useState(true);
  const [welcomeText, setWelcomeText] = useState('');
  const [welcomeButtons, setWelcomeButtons] = useState([]);
  const [aiAutoReply, setAiAutoReply] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  // Rule form
  const [showRuleForm, setShowRuleForm] = useState(false);
  const [ruleForm, setRuleForm] = useState(EMPTY_RULE);
  const [savingRule, setSavingRule] = useState(false);

  // Broadcast form
  const [bcTarget, setBcTarget] = useState('subscribers'); // 'subscribers' | 'channel'
  const [bcChannel, setBcChannel] = useState('');
  const [bcText, setBcText] = useState('');
  const [bcBtnLabel, setBcBtnLabel] = useState('');
  const [bcBtnUrl, setBcBtnUrl] = useState('');
  const [sendingBc, setSendingBc] = useState(false);

  // Recorded bookings/orders from multi-step flows
  const [recordCollections, setRecordCollections] = useState({});

  const hydrate = (data) => {
    setTg(data);
    setWelcomeEnabled(Boolean(data.welcomeEnabled));
    setWelcomeText(data.welcomeText || '');
    setWelcomeButtons(data.welcomeButtons || []);
    setAiAutoReply(Boolean(data.aiAutoReplyEnabled));
  };

  const loadTelegram = useCallback(async () => {
    const [res, recRes] = await Promise.all([fetchWorkspaceTelegram(), fetchWorkspaceRecords()]);
    if (res.success && res.telegram) {
      hydrate(res.telegram);
    }
    if (recRes.success) {
      setRecordCollections(recRes.collections || {});
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadTelegram();
  }, [loadTelegram]);

  const handleConnectBot = async (e) => {
    e.preventDefault();
    if (!botToken.trim()) return;
    setConnecting(true);
    setStatusError(null);
    setStatusSuccess(null);
    const res = await connectTelegramBot(botToken.trim());
    setConnecting(false);
    if (res.success && res.telegram) {
      hydrate(res.telegram);
      setBotToken('');
      setStatusSuccess(`Connected @${res.telegram.botUsername}! Webhook is live — send /start to your bot to test.`);
      if (showToast) showToast(`Connected @${res.telegram.botUsername}`);
    } else {
      setStatusError(res.error || 'Could not connect Telegram bot.');
    }
  };

  const handleDisconnect = async () => {
    if (!confirm('Disconnect this Telegram bot? Your saved rules will stay ready if you reconnect later.')) return;
    setDisconnecting(true);
    setStatusError(null);
    setStatusSuccess(null);
    const res = await disconnectTelegramBot();
    setDisconnecting(false);
    if (res.success && res.telegram) {
      hydrate(res.telegram);
      setShowRuleForm(false);
      if (showToast) showToast('Telegram bot disconnected');
    } else {
      setStatusError(res.error || 'Could not disconnect bot.');
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    setStatusError(null);
    const res = await saveTelegramSettings({
      welcomeEnabled,
      welcomeText,
      welcomeButtons,
      aiAutoReplyEnabled: aiAutoReply
    });
    setSavingSettings(false);
    if (res.success && res.telegram) {
      hydrate(res.telegram);
      if (showToast) showToast('Bot welcome & AI settings saved');
    } else {
      setStatusError(res.error || 'Could not save settings.');
    }
  };

  const openNewRule = () => {
    setRuleForm(EMPTY_RULE);
    setShowRuleForm(true);
  };

  const openEditRule = (rule) => {
    setRuleForm({
      id: rule.id,
      name: rule.name || '',
      triggerType: rule.triggerType || 'keyword',
      triggersText: (rule.triggers || []).join(', '),
      matchMode: rule.matchMode || 'contains',
      replyMode: rule.replyMode || 'static',
      replyText: rule.replyText || '',
      buttons: rule.buttons || [],
      enabled: Boolean(rule.enabled)
    });
    setShowRuleForm(true);
  };

  const addRuleButton = () => {
    if (ruleForm.buttons.length >= 6) return;
    setRuleForm({
      ...ruleForm,
      buttons: [...ruleForm.buttons, { label: '', type: 'reply', value: '' }]
    });
  };

  const updateRuleButton = (idx, patch) => {
    const next = ruleForm.buttons.map((b, i) => (i === idx ? { ...b, ...patch } : b));
    setRuleForm({ ...ruleForm, buttons: next });
  };

  const removeRuleButton = (idx) => {
    setRuleForm({ ...ruleForm, buttons: ruleForm.buttons.filter((_, i) => i !== idx) });
  };

  const handleSaveRule = async (e) => {
    e.preventDefault();
    setSavingRule(true);
    setStatusError(null);
    const triggers = ruleForm.triggersText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const res = await saveTelegramRule({
      id: ruleForm.id || '',
      name: ruleForm.name.trim() || 'Telegram Rule',
      triggerType: ruleForm.triggerType,
      triggers: triggers.length ? triggers : ['price'],
      matchMode: ruleForm.triggerType === 'any' ? 'any' : ruleForm.matchMode,
      replyMode: ruleForm.replyMode,
      replyText: ruleForm.replyText.trim(),
      buttons: ruleForm.buttons.filter((b) => b.label.trim() && b.value.trim()),
      enabled: ruleForm.enabled
    });
    setSavingRule(false);
    if (res.success && res.telegram) {
      hydrate(res.telegram);
      setShowRuleForm(false);
      setRuleForm(EMPTY_RULE);
      if (showToast) showToast(ruleForm.id ? 'Rule updated' : 'Telegram rule created');
    } else {
      setStatusError(res.error || 'Could not save rule.');
    }
  };

  const handleToggleRule = async (rule) => {
    const res = await saveTelegramRule({ ...rule, enabled: !rule.enabled });
    if (res.success && res.telegram) {
      hydrate(res.telegram);
      if (showToast) showToast(`${rule.name} ${!rule.enabled ? 'activated' : 'paused'}`);
    }
  };

  const handleDeleteRule = async (id) => {
    if (!confirm('Delete this Telegram rule?')) return;
    const res = await deleteTelegramRule(id);
    if (res.success && res.telegram) {
      hydrate(res.telegram);
      if (showToast) showToast('Rule deleted');
    }
  };

  const handleSendBroadcast = async (e) => {
    e.preventDefault();
    if (!bcText.trim()) return;
    setSendingBc(true);
    setStatusError(null);
    setStatusSuccess(null);
    const button = bcBtnLabel.trim() && bcBtnUrl.trim()
      ? { label: bcBtnLabel.trim(), type: 'url', value: bcBtnUrl.trim() }
      : null;
    const res = await sendTelegramBroadcast({
      targetMode: bcTarget,
      channelChatId: bcChannel.trim(),
      text: bcText.trim(),
      button
    });
    setSendingBc(false);
    if (res.success) {
      if (res.telegram) hydrate(res.telegram);
      setBcText('');
      setBcBtnLabel('');
      setBcBtnUrl('');
      const msg = bcTarget === 'channel'
        ? `Posted to ${bcChannel.trim()}!`
        : `Broadcast delivered to ${res.sent} subscriber(s)${res.failed ? ` (${res.failed} failed)` : ''}.`;
      setStatusSuccess(msg);
      if (showToast) showToast(msg);
    } else {
      setStatusError(res.error || 'Broadcast failed.');
    }
  };

  const handleDeleteRecord = async (col, id) => {
    if (!confirm('Delete this saved booking/record?')) return;
    const res = await deleteWorkspaceRecord(col, id);
    if (res.success) {
      loadTelegram();
      if (showToast) showToast('Record deleted');
    }
  };

  if (loading) {
    return (
      <div className="w-full py-16 text-center text-xs text-[#66635B]">
        Loading Telegram Bot...
      </div>
    );
  }

  const activeSubscribers = (tg.subscribers || []).filter((s) => s.optedIn);
  const totalRecords = Object.values(recordCollections).reduce((sum, list) => sum + (list?.length || 0), 0);

  return (
    <div className="w-full space-y-5 pb-8">
      {/* UNIFIED WHATSAPP + TELEGRAM AUTOMATION & WAPP AI BANNER */}
      <div className="bg-[#FAF9F6] border border-[#EAE8E1] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold text-[#171614]">
              Combined with WhatsApp Automations &amp; Wapp AI
            </span>
            <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-[#EDF9F2] text-[#128C4A] border border-[#CBEFD9]">
              WA + TG Unified
            </span>
          </div>
          <p className="text-[11.5px] text-[#66635B]">
            Your visual flows, Wapp AI, BUSINESS.md, Google Sheets &amp; Home analytics work across both WhatsApp and Telegram automatically.{' '}
            {!isPro && (
              <button
                type="button"
                onClick={() => onOpenUpgrade && onOpenUpgrade('pro')}
                className="text-[#128C4A] font-semibold hover:underline cursor-pointer"
              >
                Upgrade to Pro
              </button>
            )}
            {!isPro ? ' to split WhatsApp-only or Telegram-only flows.' : 'Pro unlocked: split WA-only or TG-only flows anytime in Automations.'}
          </p>
        </div>
        {onNavigate && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('automations')}
              className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#EDF9F2] border border-[#DEDCD4] text-xs font-semibold text-[#171614] cursor-pointer"
            >
              Open Automations
            </button>
            <button
              type="button"
              onClick={() => onNavigate('ai')}
              className="px-3 py-1.5 rounded-xl bg-[#171614] hover:bg-[#2B2A27] text-white text-xs font-semibold cursor-pointer"
            >
              Open Wapp AI
            </button>
          </div>
        )}
      </div>

      {/* TOP BAR */}
      <div className="bg-white border border-[#DEDCD4] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#EDF9F2] border border-[#CBEFD9] text-[#128C4A] flex items-center justify-center shrink-0">
            <Send className="w-5 h-5" />
          </div>

          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-semibold text-[#171614] tracking-tight">
                {tg.botConnected ? `@${tg.botUsername}` : 'Telegram Automation'}
              </h2>
              {tg.botConnected ? (
                <span className="text-[10.5px] font-semibold px-2.5 py-0.5 rounded-full bg-[#EDF9F2] text-[#128C4A] border border-[#CBEFD9]">
                  Bot Live
                </span>
              ) : (
                <span className="text-[10.5px] font-semibold px-2.5 py-0.5 rounded-full bg-[#EDF9F2] text-[#128C4A] border border-[#CBEFD9]">
                  Bot Ready
                </span>
              )}
              {tg.botConnected && tg.botUsername && (
                <a
                  href={`https://t.me/${tg.botUsername}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-medium text-[#128C4A] hover:underline inline-flex items-center gap-1"
                >
                  <span>Open in Telegram</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
            <p className="text-xs text-[#66635B] mt-0.5">
              {tg.botConnected
                ? `${activeSubscribers.length} subscribers · ${tg.totalRepliesSent || 0} auto-replies · ${tg.totalBroadcastsSent || 0} broadcasts`
                : 'Connect your Telegram Bot for instant /commands, inline buttons, Whape AI replies, and Channel broadcasts.'}
            </p>
          </div>
        </div>

        {tg.botConnected && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-1 rounded-xl bg-[#F6F5F0] border border-[#DEDCD4]">
              {[
                { id: 'rules', label: 'Bot Rules' },
                { id: 'records', label: `Records (${totalRecords})` },
                { id: 'broadcast', label: 'Broadcast & Channels' },
                { id: 'subscribers', label: `Subscribers (${activeSubscribers.length})` }
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubTab(t.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    subTab === t.id ? 'bg-white text-[#171614] shadow-2xs font-semibold' : 'text-[#66635B] hover:text-[#171614]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={disconnecting}
              onClick={handleDisconnect}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-red-50 border border-[#DEDCD4] hover:border-red-200 text-xs font-medium text-red-600 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{disconnecting ? 'Disconnecting...' : 'Disconnect'}</span>
            </button>
          </div>
        )}
      </div>

      {statusSuccess && (
        <div className="p-3.5 rounded-xl bg-[#EDF9F2] border border-[#CBEFD9] text-xs text-[#128C4A] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusSuccess}</span>
        </div>
      )}

      {statusError && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{statusError}</span>
        </div>
      )}

      {/* NOT CONNECTED: BOT CONNECT (LIVE) + PERSONAL USER ACCOUNT (COMING SOON) */}
      {!tg.botConnected && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Card 1: Connect Telegram Bot (Live Now) */}
          <form onSubmit={handleConnectBot} className="lg:col-span-7 bg-white border border-[#DEDCD4] rounded-2xl p-6 space-y-5">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EDF9F2] border border-[#CBEFD9] text-[#128C4A] text-[11px] font-semibold">
                <Bot className="w-3.5 h-3.5" />
                <span>Available Now · Official Telegram Bot API</span>
              </div>
              <h3 className="text-lg font-semibold text-[#171614] tracking-tight">
                Connect your Telegram Bot in 30 seconds
              </h3>
              <ol className="text-xs text-[#66635B] space-y-1.5 list-decimal list-inside leading-relaxed pt-1">
                <li>
                  Open{' '}
                  <a href="https://t.me/BotFather" target="_blank" rel="noopener noreferrer" className="text-[#128C4A] font-semibold hover:underline">
                    @BotFather
                  </a>{' '}
                  on Telegram and send <code className="font-mono bg-[#F5F5F5] px-1.5 py-0.5 rounded">/newbot</code>.
                </li>
                <li>Choose a name &amp; username ending in <code className="font-mono bg-[#F5F5F5] px-1.5 py-0.5 rounded">bot</code> (e.g. <code className="font-mono">myshop_bot</code>).</li>
                <li>Copy the Bot Token @BotFather sends you and paste it below.</li>
              </ol>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-[#171614]">Bot Token from @BotFather</label>
              <input
                type="password"
                required
                value={botToken}
                onChange={(e) => setBotToken(e.target.value)}
                placeholder="1234567890:AAHxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F5F0] border border-[#D4D1C8] focus:border-[#171614] focus:bg-white text-xs font-mono outline-none"
              />
              <p className="text-[11px] text-[#7D7A72]">
                Encrypted securely on our server. Whape automatically sets up your live webhook and inline button handler.
              </p>
            </div>

            <button
              type="submit"
              disabled={connecting || !botToken.trim()}
              className="px-5 py-3 rounded-xl bg-[#171614] hover:bg-[#2B2A27] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              {connecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              <span>{connecting ? 'Connecting Bot...' : 'Connect Telegram Bot'}</span>
            </button>
          </form>

          {/* Card 2: Personal Telegram User Account (Coming Soon) */}
          <div className="lg:col-span-5 bg-[#FAF9F6] border border-[#DEDCD4] rounded-2xl p-6 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="w-10 h-10 rounded-xl bg-white border border-[#EAE8E1] text-[#66635B] flex items-center justify-center">
                  <Smartphone className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#EDF9F2] text-[#128C4A] border border-[#CBEFD9]">
                  Coming soon
                </span>
              </div>
              <h3 className="text-base font-semibold text-[#171614]">
                Personal Telegram Account Login
              </h3>
              <p className="text-xs text-[#66635B] leading-relaxed">
                Link your personal Telegram account via QR code or Phone OTP to reply directly from your personal Telegram inbox and manage CRM chats.
              </p>
              <ul className="text-xs text-[#66635B] space-y-1.5 pt-1">
                <li>• Scan QR or verify with 5-digit Telegram code</li>
                <li>• Reply directly as your personal Telegram account</li>
                <li>• Personal CRM inbox &amp; smart AI handover</li>
              </ul>
            </div>

            <div className="pt-3 border-t border-[#EAE8E1] text-[11px] text-[#7D7A72]">
              Tip: Telegram Premium users can already connect their Whape Bot to personal DMs via <strong>Telegram Settings → Telegram Business → Chatbots</strong>!
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: BOT RULES + WELCOME & AI SETTINGS */}
      {tg.botConnected && subTab === 'rules' && (
        <div className="space-y-5">
          {/* Welcome Message & AI Assistant Settings */}
          <form onSubmit={handleSaveSettings} className="bg-white border border-[#DEDCD4] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-8 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-sm font-semibold text-[#171614] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={welcomeEnabled}
                      onChange={(e) => setWelcomeEnabled(e.target.checked)}
                      className="accent-[#128C4A] w-4 h-4"
                    />
                    <span>Welcome Message (when someone taps /start)</span>
                  </label>
                </div>
                <textarea
                  rows={2}
                  value={welcomeText}
                  onChange={(e) => setWelcomeText(e.target.value)}
                  placeholder="Welcome! Choose an option below or ask us anything."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F5F0] border border-[#D4D1C8] focus:border-[#171614] focus:bg-white text-xs outline-none resize-none"
                />
              </div>

              <div className="lg:col-span-4 p-4 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#171614]">
                    <Sparkles className="w-3.5 h-3.5 text-[#128C4A]" />
                    <span>Whape AI Auto-Reply</span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={aiAutoReply}
                    onClick={() => setAiAutoReply(!aiAutoReply)}
                    className={`w-10 h-5.5 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                      aiAutoReply ? 'bg-[#128C4A]' : 'bg-[#CFCBC0]'
                    }`}
                  >
                    <span className={`block w-4.5 h-4.5 rounded-full bg-white transition-transform ${aiAutoReply ? 'translate-x-4.5' : 'translate-x-0'}`} />
                  </button>
                </div>
                <p className="text-[11px] text-[#66635B] leading-relaxed">
                  Automatically answer unmatched Telegram questions using your configured Whape AI Assistant (Lite / Pro / Max).
                </p>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="w-full py-2 rounded-xl bg-[#171614] hover:bg-[#2B2A27] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {savingSettings ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>{savingSettings ? 'Saving...' : 'Save Bot Settings'}</span>
                </button>
              </div>
            </div>
          </form>

          {/* Rules Header */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-[#171614]">Commands, Keywords &amp; Inline Buttons</h3>
              <p className="text-xs text-[#66635B]">
                Respond instantly to <code className="font-mono">/commands</code>, customer keywords, or inline button taps.
              </p>
            </div>
            <button
              type="button"
              onClick={openNewRule}
              className="px-4 py-2.5 rounded-xl bg-[#171614] hover:bg-[#2B2A27] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New Bot Rule</span>
            </button>
          </div>

          {/* RULE BUILDER */}
          {showRuleForm && (
            <form onSubmit={handleSaveRule} className="bg-white border border-[#171614] rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#EFECE4] pb-3">
                <h4 className="text-sm font-semibold text-[#171614]">
                  {ruleForm.id ? 'Edit Bot Rule' : 'Create Telegram Bot Rule'}
                </h4>
                <button
                  type="button"
                  onClick={() => setShowRuleForm(false)}
                  className="text-xs text-[#66635B] hover:text-[#171614] cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#171614] mb-1.5">Rule Name</label>
                  <input
                    type="text"
                    required
                    value={ruleForm.name}
                    onChange={(e) => setRuleForm({ ...ruleForm, name: e.target.value })}
                    placeholder="e.g. Price & Catalog"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F5F0] border border-[#D4D1C8] focus:border-[#171614] focus:bg-white text-xs outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#171614] mb-1.5">Trigger Type</label>
                  <select
                    value={ruleForm.triggerType}
                    onChange={(e) => setRuleForm({ ...ruleForm, triggerType: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F5F0] border border-[#D4D1C8] focus:border-[#171614] focus:bg-white text-xs outline-none"
                  >
                    <option value="keyword">Keyword or Button Tap</option>
                    <option value="command">Telegram /command (e.g. /price)</option>
                    <option value="any">Any Message</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#171614] mb-1.5">Reply Type</label>
                  <select
                    value={ruleForm.replyMode}
                    onChange={(e) => setRuleForm({ ...ruleForm, replyMode: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F5F0] border border-[#D4D1C8] focus:border-[#171614] focus:bg-white text-xs outline-none"
                  >
                    <option value="static">Fixed Reply Message</option>
                    <option value="ai">Whape AI Assistant Reply</option>
                  </select>
                </div>
              </div>

              {ruleForm.triggerType !== 'any' && (
                <div>
                  <label className="block text-xs font-medium text-[#171614] mb-1.5">
                    Triggers <span className="text-[#7D7A72] font-normal">(comma-separated, e.g. /price, price, menu)</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={ruleForm.triggersText}
                    onChange={(e) => setRuleForm({ ...ruleForm, triggersText: e.target.value })}
                    placeholder="/price, price, catalog"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F5F0] border border-[#D4D1C8] focus:border-[#171614] focus:bg-white text-xs font-mono outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#171614] mb-1.5">
                  {ruleForm.replyMode === 'ai' ? 'Optional Extra AI Instruction' : 'Reply Message'}
                </label>
                <textarea
                  rows={3}
                  required={ruleForm.replyMode === 'static'}
                  value={ruleForm.replyText}
                  onChange={(e) => setRuleForm({ ...ruleForm, replyText: e.target.value })}
                  placeholder={ruleForm.replyMode === 'ai' ? 'e.g. Share our latest prices and ask if they want to book.' : 'Write the reply your Telegram bot sends...'}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F5F0] border border-[#D4D1C8] focus:border-[#171614] focus:bg-white text-xs outline-none resize-none"
                />
              </div>

              {/* Inline Keyboard Buttons Builder */}
              <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold text-[#171614]">Inline Keyboard Buttons (optional)</div>
                    <div className="text-[11px] text-[#66635B]">Clickable buttons shown directly underneath this Telegram reply.</div>
                  </div>
                  <button
                    type="button"
                    onClick={addRuleButton}
                    className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#F3F2EE] border border-[#DEDCD4] text-xs font-medium text-[#171614] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Button</span>
                  </button>
                </div>

                {ruleForm.buttons.map((btn, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      value={btn.label}
                      onChange={(e) => updateRuleButton(idx, { label: e.target.value })}
                      placeholder="Button label (e.g. Visit Store)"
                      className="sm:col-span-4 px-3 py-2 rounded-lg bg-white border border-[#D4D1C8] text-xs outline-none"
                    />
                    <select
                      value={btn.type}
                      onChange={(e) => updateRuleButton(idx, { type: e.target.value })}
                      className="sm:col-span-3 px-3 py-2 rounded-lg bg-white border border-[#D4D1C8] text-xs outline-none"
                    >
                      <option value="reply">Trigger keyword</option>
                      <option value="url">Open URL link</option>
                    </select>
                    <input
                      type="text"
                      value={btn.value}
                      onChange={(e) => updateRuleButton(idx, { value: e.target.value })}
                      placeholder={btn.type === 'url' ? 'https://...' : 'keyword to trigger (e.g. book)'}
                      className="sm:col-span-4 px-3 py-2 rounded-lg bg-white border border-[#D4D1C8] text-xs font-mono outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => removeRuleButton(idx)}
                      className="sm:col-span-1 p-2 text-[#7D7A72] hover:text-red-600 cursor-pointer flex justify-center"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#EFECE4]">
                <button
                  type="button"
                  onClick={() => setShowRuleForm(false)}
                  className="px-4 py-2 rounded-xl bg-white border border-[#DEDCD4] text-xs font-medium text-[#66635B] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingRule}
                  className="px-5 py-2 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {savingRule ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>{savingRule ? 'Saving...' : 'Save Rule'}</span>
                </button>
              </div>
            </form>
          )}

          {/* RULES GRID */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {(tg.rules || []).map((r) => (
              <div key={r.id} className="bg-white border border-[#DEDCD4] rounded-2xl p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm font-semibold text-[#171614]">{r.name}</h4>
                        <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-[#F6F5F0] border border-[#EAE8E1] text-[#66635B]">
                          {r.replyMode === 'ai' ? 'AI Reply' : r.triggerType}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={r.enabled}
                      onClick={() => handleToggleRule(r)}
                      className={`w-10 h-5.5 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                        r.enabled ? 'bg-[#128C4A]' : 'bg-[#CFCBC0]'
                      }`}
                    >
                      <span className={`block w-4.5 h-4.5 rounded-full bg-white transition-transform ${r.enabled ? 'translate-x-4.5' : 'translate-x-0'}`} />
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] text-[#7D7A72]">Triggers:</span>
                    {r.triggerType === 'any' ? (
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#EDF9F2] text-[#128C4A] border border-[#CBEFD9]">
                        Any message
                      </span>
                    ) : (
                      (r.triggers || []).map((kw) => (
                        <span key={kw} className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#FAF9F6] border border-[#EAE8E1] text-[#171614]">
                          {kw}
                        </span>
                      ))
                    )}
                  </div>

                  {Array.isArray(r.steps) && r.steps.length > 0 ? (
                    <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase text-[#128C4A]">
                        <GitBranch className="w-3 h-3" />
                        <span>{r.steps.length}-Step Logic Pipeline</span>
                      </div>
                      <ol className="space-y-1 text-[11.5px] text-[#4A4842]">
                        {r.steps.map((st, si) => (
                          <li key={st.id || si} className="flex items-start gap-2">
                            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white border border-[#EAE8E1] text-[#66635B] shrink-0">
                              {si + 1}. {st.type}
                            </span>
                            <span className="truncate">
                              {st.title || st.prompt || st.field || st.collection}
                              {st.collection ? ` (${st.collection})` : ''}
                            </span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  ) : r.replyText ? (
                    <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs text-[#171614] whitespace-pre-wrap">
                      {r.replyText}
                    </div>
                  ) : null}

                  {(r.buttons || []).length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {r.buttons.map((b, i) => (
                        <span key={i} className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-[#EDF9F2] border border-[#CBEFD9] text-[#128C4A]">
                          {b.label} {b.type === 'url' ? '↗' : ''}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-[#EFECE4] flex items-center justify-between text-[11px] text-[#7D7A72]">
                  <span className="font-mono">{r.hitCount || 0} replies sent</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditRule(r)}
                      className="p-1.5 rounded-lg hover:bg-[#FAF9F6] text-[#66635B] hover:text-[#171614] cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteRule(r.id)}
                      className="p-1.5 rounded-lg hover:bg-red-50 text-[#66635B] hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Compact Personal Account Coming Soon Strip */}
          <div className="rounded-2xl bg-[#FAF9F6] border border-[#DEDCD4] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Smartphone className="w-4 h-4 text-[#66635B]" />
              <div className="text-xs text-[#4A4842]">
                <strong>Personal Telegram Account Login</strong> (QR / Phone OTP for personal DMs) is on the way.
              </div>
            </div>
            <span className="text-[10.5px] font-semibold px-2.5 py-1 rounded-full bg-[#EDF9F2] text-[#128C4A] border border-[#CBEFD9]">
              Coming soon
            </span>
          </div>
        </div>
      )}

      {/* TAB 1B: SAVED RECORDS (Bookings, Orders, Submissions) */}
      {tg.botConnected && subTab === 'records' && (
        <div className="bg-white border border-[#DEDCD4] rounded-2xl p-5 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-[#128C4A]" />
              <div>
                <h3 className="text-sm font-semibold text-[#171614]">Saved Bookings &amp; Orders ({totalRecords})</h3>
                <p className="text-[11.5px] text-[#66635B]">
                  Every completed booking or order flow is saved automatically and checked live for date/slot availability.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={loadTelegram}
              className="px-3 py-1.5 rounded-lg bg-[#F6F5F0] hover:bg-[#EAE8E1] border border-[#DEDCD4] text-xs font-medium text-[#171614] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>

          {totalRecords === 0 ? (
            <div className="py-12 text-center text-xs text-[#7D7A72]">
              No bookings or orders recorded yet. Test your bot by sending <code className="font-mono">/book</code> — every completed booking will appear here immediately!
            </div>
          ) : (
            <div className="space-y-5">
              {Object.entries(recordCollections).map(([colName, recs]) => (
                <div key={colName} className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#171614]">{colName.replace(/_/g, ' ')}</span>
                    <span className="text-[10.5px] font-mono px-2 py-0.5 rounded-full bg-[#EDF9F2] text-[#128C4A] border border-[#CBEFD9]">
                      {recs.length}
                    </span>
                  </div>
                  <div className="divide-y divide-[#EFECE4] rounded-xl border border-[#EAE8E1] overflow-hidden">
                    {recs.map((rec) => (
                      <div key={rec.id} className="p-3.5 bg-[#FAF9F6]/50 flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1.5 min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-semibold text-[#171614]">{rec.customer || 'Customer'}</span>
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white border border-[#EAE8E1] text-[#66635B]">
                              {rec.id}
                            </span>
                            <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-[#EDF9F2] text-[#128C4A]">
                              {rec.status}
                            </span>
                            <span className="text-[10.5px] text-[#9A968C]">
                              {rec.createdAt ? new Date(rec.createdAt).toLocaleString() : ''}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {Object.entries(rec.fields || {}).map(([fk, fv]) => (
                              <span key={fk} className="text-[11px] px-2 py-0.5 rounded-lg bg-white border border-[#EAE8E1] text-[#4A4842]">
                                <strong className="text-[#171614]">{fk.replace(/_/g, ' ')}:</strong> {fv}
                              </span>
                            ))}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteRecord(colName, rec.id)}
                          className="p-1.5 rounded-lg text-[#9A968C] hover:text-red-600 hover:bg-red-50 cursor-pointer"
                          title="Delete record (frees slot)"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: BROADCAST & CHANNELS */}
      {tg.botConnected && subTab === 'broadcast' && (
        <form onSubmit={handleSendBroadcast} className="bg-white border border-[#DEDCD4] rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-2.5 border-b border-[#EFECE4] pb-4">
            <Radio className="w-4 h-4 text-[#128C4A]" />
            <div>
              <h3 className="text-base font-semibold text-[#171614]">Broadcast &amp; Channel Announcements</h3>
              <p className="text-xs text-[#66635B]">
                Message all opted-in bot subscribers or publish directly to a Telegram Channel where @{tg.botUsername} is an admin.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setBcTarget('subscribers')}
              className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                bcTarget === 'subscribers' ? 'border-[#128C4A] bg-[#EDF9F2]/60' : 'border-[#DEDCD4] bg-[#FAF9F6]'
              }`}
            >
              <div className="text-xs font-semibold text-[#171614]">All Bot Subscribers ({activeSubscribers.length})</div>
              <div className="text-[11px] text-[#66635B] mt-0.5">Everyone who started @{tg.botUsername} and hasn’t sent /stop.</div>
            </button>
            <button
              type="button"
              onClick={() => setBcTarget('channel')}
              className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                bcTarget === 'channel' ? 'border-[#128C4A] bg-[#EDF9F2]/60' : 'border-[#DEDCD4] bg-[#FAF9F6]'
              }`}
            >
              <div className="text-xs font-semibold text-[#171614]">Telegram Channel / Group</div>
              <div className="text-[11px] text-[#66635B] mt-0.5">Add @{tg.botUsername} as Admin in your channel, then enter @channelname.</div>
            </button>
          </div>

          {bcTarget === 'channel' && (
            <div>
              <label className="block text-xs font-medium text-[#171614] mb-1.5">Channel @username or Chat ID</label>
              <input
                type="text"
                required
                value={bcChannel}
                onChange={(e) => setBcChannel(e.target.value)}
                placeholder="@myshop_updates or -1001234567890"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F5F0] border border-[#D4D1C8] focus:border-[#171614] focus:bg-white text-xs font-mono outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#171614] mb-1.5">Announcement Message</label>
            <textarea
              rows={4}
              required
              value={bcText}
              onChange={(e) => setBcText(e.target.value)}
              placeholder="New weekend collection is live! Tap the button below to browse."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F5F0] border border-[#D4D1C8] focus:border-[#171614] focus:bg-white text-xs outline-none resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#171614] mb-1.5">Optional Button Label</label>
              <input
                type="text"
                value={bcBtnLabel}
                onChange={(e) => setBcBtnLabel(e.target.value)}
                placeholder="Shop Now"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F5F0] border border-[#D4D1C8] text-xs outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#171614] mb-1.5">Optional Button URL</label>
              <input
                type="url"
                value={bcBtnUrl}
                onChange={(e) => setBcBtnUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F5F0] border border-[#D4D1C8] text-xs font-mono outline-none"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-[#EFECE4] flex justify-end">
            <button
              type="submit"
              disabled={sendingBc || !bcText.trim()}
              className="px-5 py-2.5 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              {sendingBc ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              <span>{sendingBc ? 'Sending...' : bcTarget === 'channel' ? 'Post to Channel' : `Send to ${activeSubscribers.length} Subscriber(s)`}</span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: SUBSCRIBERS */}
      {tg.botConnected && subTab === 'subscribers' && (
        <div className="bg-white border border-[#DEDCD4] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#128C4A]" />
              <h3 className="text-sm font-semibold text-[#171614]">Bot Subscribers ({(tg.subscribers || []).length})</h3>
            </div>
            <button
              type="button"
              onClick={loadTelegram}
              className="px-3 py-1.5 rounded-lg bg-[#F6F5F0] hover:bg-[#EAE8E1] border border-[#DEDCD4] text-xs font-medium text-[#171614] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>

          {(tg.subscribers || []).length === 0 ? (
            <div className="py-12 text-center text-xs text-[#7D7A72]">
              No subscribers yet. Open{' '}
              <a href={`https://t.me/${tg.botUsername}`} target="_blank" rel="noopener noreferrer" className="text-[#128C4A] font-semibold hover:underline">
                t.me/{tg.botUsername}
              </a>{' '}
              and tap <strong>Start</strong> to test!
            </div>
          ) : (
            <div className="divide-y divide-[#EFECE4]">
              {(tg.subscribers || []).map((sub) => (
                <div key={sub.chatId} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#171614]">{sub.firstName || 'Telegram User'}</span>
                      {sub.username && <span className="text-[11px] font-mono text-[#66635B]">@{sub.username}</span>}
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                        sub.optedIn ? 'bg-[#EDF9F2] text-[#128C4A]' : 'bg-[#F3F2EE] text-[#7D7A72]'
                      }`}>
                        {sub.optedIn ? 'Opted-in' : 'Unsubscribed'}
                      </span>
                    </div>
                    {sub.lastMessage && (
                      <p className="text-xs text-[#66635B] mt-0.5">Last: “{sub.lastMessage}”</p>
                    )}
                  </div>
                  <div className="text-[11px] font-mono text-[#9A968C]">
                    ID: {sub.chatId}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
