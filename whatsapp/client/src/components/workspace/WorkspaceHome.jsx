import React, { useState } from 'react';
import {
  Send,
  Zap,
  Smartphone,
  Users,
  MessageSquare,
  CheckCircle2,
  ArrowUpRight,
  Plus,
  Code2,
  Radio,
  Sparkles,
  Loader2,
  Check
} from 'lucide-react';
import { sendWorkspaceMessage, upsertWorkspaceAutomation, fetchWorkspaceOverview } from '../../lib/workspaceApi';

const QUICK_PRESETS = [
  {
    label: 'Order confirmed',
    text: 'Hi! Your order has been confirmed and is being packed. We will share tracking updates shortly.'
  },
  {
    label: 'Payment link',
    text: 'Hello! Thank you for choosing us. Please reply READY to receive your payment link and invoice.'
  },
  {
    label: 'New arrival',
    text: 'Fresh stock just arrived! Reply CATALOG to see photos and prices right here on WhatsApp.'
  },
  {
    label: 'Appointment',
    text: 'Reminder: Your appointment is confirmed for today. Reply RESCHEDULE if you need a different slot.'
  }
];

export default function WorkspaceHome({
  user,
  workspace,
  setWorkspace,
  stats,
  hasOwnDevice,
  connectedPhone,
  msgsToday,
  dailyLimit,
  isUnlimited,
  activeApiKey,
  onNavigate,
  onConvertToApi,
  onRefreshStats,
  showToast
}) {
  const [phone, setPhone] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sendFeedback, setSendFeedback] = useState(null);

  const userId = user?.id || user?.email;
  const activeAutomations = (workspace?.automations || []).filter((a) => a.enabled);
  const contacts = workspace?.crm?.contacts || [];
  const optedInCount = contacts.filter((c) => c.optedIn && !c.unsubscribed).length;
  const products = workspace?.crm?.products || [];
  const team = workspace?.team || [];

  const handleQuickSend = async (e) => {
    e.preventDefault();
    const cleanPhone = phone.trim();
    const cleanMsg = message.trim();
    if (!cleanPhone || !cleanMsg) {
      setSendFeedback({ ok: false, text: 'Enter a WhatsApp number and message.' });
      return;
    }
    setSending(true);
    setSendFeedback(null);
    const res = await sendWorkspaceMessage({
      userId,
      phone: cleanPhone,
      message: cleanMsg,
      name: recipientName.trim(),
      fallbackApiKey: activeApiKey
    });
    setSending(false);
    if (res.success) {
      setSendFeedback({ ok: true, text: `Delivered to ${res.data?.recipient || cleanPhone}` });
      setMessage('');
      if (showToast) showToast('Message sent on WhatsApp');
      if (onRefreshStats) onRefreshStats();
      fetchWorkspaceOverview(userId).then((ov) => {
        if (ov && setWorkspace) setWorkspace(ov);
      });
    } else {
      setSendFeedback({ ok: false, text: res.error || 'Could not send message.' });
    }
  };

  const handleToggleAutomation = async (auto) => {
    const nextWs = await upsertWorkspaceAutomation(userId, workspace, {
      ...auto,
      enabled: !auto.enabled
    });
    setWorkspace(nextWs);
    if (showToast) showToast(`${auto.name} ${!auto.enabled ? 'turned on' : 'paused'}`);
  };

  const setupSteps = [
    {
      done: hasOwnDevice,
      label: 'Connect your WhatsApp number',
      action: () => onNavigate('device'),
      cta: hasOwnDevice ? 'Connected' : 'Scan QR'
    },
    {
      done: activeAutomations.length > 0,
      label: 'Turn on an auto-reply rule',
      action: () => onNavigate('automations'),
      cta: activeAutomations.length > 0 ? `${activeAutomations.length} live` : 'Create'
    },
    {
      done: products.length > 0 || contacts.length > 0,
      label: 'Add products or customer chats',
      action: () => onNavigate('crm'),
      cta: products.length > 0 ? `${products.length} items` : 'Set up'
    },
    {
      done: team.length > 0,
      label: 'Add a team member by phone',
      action: () => onNavigate('team'),
      cta: team.length > 0 ? `${team.length} added` : 'Invite'
    }
  ];
  const completedSteps = setupSteps.filter((s) => s.done).length;

  return (
    <div className="space-y-6">
      {/* Top Connection & Storage Strip */}
      <div className="rounded-2xl bg-white border border-[#EAE8E1] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
            hasOwnDevice
              ? 'bg-[#EDF9F2] border-[#CBEFD9] text-[#128C4A]'
              : 'bg-[#FAF9F6] border-[#EAE8E1] text-[#66635B]'
          }`}>
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-[15px] font-semibold tracking-tight text-[#171614]">
                {workspace?.profile?.businessName || 'My Workspace'}
              </h3>
              <span className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${
                hasOwnDevice
                  ? 'bg-[#EDF9F2] text-[#128C4A] border-[#CBEFD9]'
                  : 'bg-[#FAF9F6] text-[#66635B] border-[#EAE8E1]'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${hasOwnDevice ? 'bg-[#25D366]' : 'bg-[#B0AEA8]'}`} />
                {hasOwnDevice ? `WhatsApp Live · ${connectedPhone || 'Own Device'}` : 'Shared Gateway · Connect Own WA'}
              </span>
            </div>
            <div className="flex items-center gap-2.5 mt-1 text-[12px] text-[#7D7A72] flex-wrap">
              <span>{workspace?.profile?.businessType || 'Retail & D2C'}</span>
              <span className="text-[#D9D6CE]">•</span>
              <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium ${
                workspace?.synced
                  ? 'bg-[#EDF9F2] text-[#128C4A]'
                  : 'bg-[#F3F2EE] text-[#66635B]'
              }`}>
                {workspace?.synced ? 'Synced' : 'Saved'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!hasOwnDevice && (
            <button
              onClick={() => onNavigate('device')}
              className="px-3.5 py-2 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] text-white text-xs font-medium transition-colors cursor-pointer"
            >
              Connect WhatsApp
            </button>
          )}
          <button
            onClick={() => onNavigate('automations')}
            className="px-3.5 py-2 rounded-xl bg-[#FAF9F6] hover:bg-[#F2F0EA] text-[#171614] border border-[#EAE8E1] text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Automation</span>
          </button>
        </div>
      </div>

      {/* Clean Editorial Metrics Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-white border border-[#EAE8E1] p-4 sm:p-5">
          <div className="flex items-center justify-between text-[12px] text-[#7D7A72]">
            <span>Sent today</span>
            <Send className="w-3.5 h-3.5 text-[#9A968C]" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[#171614] tabular-nums">
              {msgsToday}
            </span>
            <span className="text-xs font-mono text-[#9A968C]">
              / {isUnlimited ? '∞' : dailyLimit.toLocaleString()}
            </span>
          </div>
        </div>

        <button
          onClick={() => onNavigate('automations')}
          className="text-left rounded-2xl bg-white border border-[#EAE8E1] hover:border-[#D5D2C9] p-4 sm:p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-[12px] text-[#7D7A72]">
            <span>Active automations</span>
            <Zap className="w-3.5 h-3.5 text-[#128C4A]" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[#171614] tabular-nums">
              {activeAutomations.length}
            </span>
            <span className="text-xs text-[#7D7A72]">
              of {(workspace?.automations || []).length} rules
            </span>
          </div>
        </button>

        <button
          onClick={() => onNavigate('crm')}
          className="text-left rounded-2xl bg-white border border-[#EAE8E1] hover:border-[#D5D2C9] p-4 sm:p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-[12px] text-[#7D7A72]">
            <span>CRM contacts</span>
            <MessageSquare className="w-3.5 h-3.5 text-[#9A968C]" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[#171614] tabular-nums">
              {contacts.length}
            </span>
            <span className="text-xs text-[#128C4A]">
              {optedInCount} opted-in
            </span>
          </div>
        </button>

        <button
          onClick={() => onNavigate('team')}
          className="text-left rounded-2xl bg-white border border-[#EAE8E1] hover:border-[#D5D2C9] p-4 sm:p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-[12px] text-[#7D7A72]">
            <span>Team &amp; Catalog</span>
            <Users className="w-3.5 h-3.5 text-[#9A968C]" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[#171614] tabular-nums">
              {team.length}
            </span>
            <span className="text-xs text-[#7D7A72]">
              · {products.length} products
            </span>
          </div>
        </button>
      </div>

      {/* Main Split: Quick Send Composer (Left) + Live Automations & Quick Setup (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* QUICK MESSAGE COMPOSER */}
        <div className="lg:col-span-7 rounded-2xl bg-white border border-[#EAE8E1] overflow-hidden">
          <div className="px-5 sm:px-6 py-4 border-b border-[#F0EFEA] flex items-center justify-between gap-3">
            <div>
              <h3 className="text-[15px] font-semibold tracking-tight text-[#171614]">
                Send a WhatsApp message
              </h3>
              <p className="text-[12.5px] text-[#7D7A72] mt-0.5">
                Message any customer directly — no code or templates required.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onConvertToApi({ phone: phone || '919876543210', message: message || 'Hello from Whape!' })}
              className="hidden sm:inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#66635B] hover:text-[#171614] px-2.5 py-1.5 rounded-lg border border-[#EAE8E1] hover:border-[#D0CDC4] bg-[#FAF9F6] transition-colors cursor-pointer shrink-0"
              title="Convert this message into an API request"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Convert to API</span>
            </button>
          </div>

          <form onSubmit={handleQuickSend} className="p-5 sm:p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">
                  Customer WhatsApp number
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-[13.5px] font-mono text-[#171614] placeholder:text-[#A8A59C] outline-none transition-colors"
                />
              </div>

              <div>
                <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">
                  Customer name <span className="text-[#A8A59C] font-normal">(optional)</span>
                </label>
                <input
                  type="text"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="Riya Sharma"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-[13.5px] text-[#171614] placeholder:text-[#A8A59C] outline-none transition-colors"
                />
              </div>
            </div>

            {contacts.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] text-[#9A968C] mr-1">Recent:</span>
                {contacts.slice(0, 4).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setPhone(c.phone);
                      setRecipientName(c.name);
                    }}
                    className="text-[11.5px] px-2.5 py-1 rounded-full bg-[#FAF9F6] hover:bg-[#F0EFEA] border border-[#EAE8E1] text-[#171614] transition-colors cursor-pointer"
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[11.5px] font-medium text-[#66635B]">
                  Message
                </label>
                <span className="text-[11px] font-mono text-[#A8A59C]">
                  {message.length} chars
                </span>
              </div>
              <textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write your message here..."
                className="w-full px-3.5 py-3 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-[13.5px] text-[#171614] placeholder:text-[#A8A59C] outline-none resize-none transition-colors leading-relaxed"
              />
            </div>

            {/* Quick Presets */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] text-[#9A968C] mr-1">Quick fill:</span>
              {QUICK_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setMessage(preset.text)}
                  className="text-[11.5px] px-2.5 py-1 rounded-lg bg-[#FAF9F6] hover:bg-[#EDF9F2] hover:text-[#128C4A] border border-[#EAE8E1] hover:border-[#CBEFD9] text-[#66635B] transition-colors cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {sendFeedback && (
              <div className={`px-3.5 py-2.5 rounded-xl text-xs flex items-center gap-2 border ${
                sendFeedback.ok
                  ? 'bg-[#EDF9F2] border-[#CBEFD9] text-[#128C4A]'
                  : 'bg-[#FEF3F2] border-[#FECDCA] text-[#B42318]'
              }`}>
                {sendFeedback.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <Sparkles className="w-4 h-4 shrink-0" />}
                <span>{sendFeedback.text}</span>
              </div>
            )}

            <div className="pt-1 flex items-center justify-between gap-3 flex-wrap">
              <span className="text-[11.5px] text-[#9A968C]">
                Sends via {hasOwnDevice ? 'your connected WhatsApp' : 'Whape shared gateway'}
              </span>
              <button
                type="submit"
                disabled={sending}
                className="px-5 py-2.5 rounded-xl bg-[#171614] hover:bg-[#2B2A27] disabled:opacity-60 text-white text-xs font-semibold transition-colors inline-flex items-center gap-2 cursor-pointer"
              >
                {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                <span>{sending ? 'Sending...' : 'Send message'}</span>
              </button>
            </div>
          </form>
        </div>

        {/* RIGHT COLUMN: ACTIVE AUTOMATIONS + SETUP CHECKLIST */}
        <div className="lg:col-span-5 space-y-5">
          {/* Automations Quick Control */}
          <div className="rounded-2xl bg-white border border-[#EAE8E1] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#F0EFEA] flex items-center justify-between">
              <div>
                <h3 className="text-[15px] font-semibold tracking-tight text-[#171614]">
                  Automations
                </h3>
                <p className="text-[12px] text-[#7D7A72] mt-0.5">
                  Instant replies when customers message you.
                </p>
              </div>
              <button
                onClick={() => onNavigate('automations')}
                className="text-xs font-medium text-[#128C4A] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Manage all</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="divide-y divide-[#F3F2EE]">
              {(workspace?.automations || []).slice(0, 4).map((auto) => (
                <div key={auto.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[13.5px] font-medium text-[#171614] truncate">
                        {auto.name}
                      </span>
                      <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#FAF9F6] border border-[#EAE8E1] text-[#7D7A72]">
                        {auto.triggerType === 'welcome' ? 'Welcome' : 'Keyword'}
                      </span>
                    </div>
                    <p className="text-[12px] text-[#7D7A72] truncate mt-0.5">
                      {auto.triggerType === 'welcome'
                        ? 'Runs on first customer message'
                        : `Triggers on: ${(auto.keywords || []).join(', ') || 'any'}`}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleAutomation(auto)}
                    aria-label={`Toggle ${auto.name}`}
                    className={`w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
                      auto.enabled ? 'bg-[#128C4A]' : 'bg-[#DDDAD2]'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                        auto.enabled ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              ))}

              {(workspace?.automations || []).length === 0 && (
                <div className="p-6 text-center space-y-2">
                  <p className="text-xs text-[#7D7A72]">No automations yet.</p>
                  <button
                    onClick={() => onNavigate('automations')}
                    className="text-xs font-medium text-[#128C4A] hover:underline cursor-pointer"
                  >
                    + Create your first auto-reply
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Easy Setup Checklist */}
          <div className="rounded-2xl bg-white border border-[#EAE8E1] p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-semibold tracking-tight text-[#171614]">
                Quick setup
              </h3>
              <span className="text-[11px] font-mono text-[#7D7A72]">
                {completedSteps}/{setupSteps.length} done
              </span>
            </div>

            <div className="space-y-2">
              {setupSteps.map((step) => (
                <button
                  key={step.label}
                  onClick={step.action}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-[#FAF9F6] hover:bg-[#F3F1EB] border border-[#F0EFEA] transition-colors text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                      step.done
                        ? 'bg-[#128C4A] text-white'
                        : 'bg-white border border-[#D9D6CE] text-transparent'
                    }`}>
                      <Check className="w-3 h-3" />
                    </span>
                    <span className={`text-[12.5px] truncate ${
                      step.done ? 'text-[#7D7A72] line-through' : 'text-[#171614] font-medium'
                    }`}>
                      {step.label}
                    </span>
                  </div>
                  <span className="text-[11px] font-medium text-[#128C4A] shrink-0">
                    {step.cta}
                  </span>
                </button>
              ))}
            </div>

            {/* Quick module jump strip */}
            <div className="pt-2 border-t border-[#F0EFEA] grid grid-cols-2 gap-2">
              <button
                onClick={() => onNavigate('broadcast')}
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#FAF9F6] hover:bg-[#F2F0EA] text-xs font-medium text-[#171614] transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5 text-[#128C4A]" />
                  Broadcast
                </span>
                <ArrowUpRight className="w-3 h-3 text-[#9A968C]" />
              </button>
              <button
                onClick={() => onNavigate('community')}
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#FAF9F6] hover:bg-[#F2F0EA] text-xs font-medium text-[#171614] transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#128C4A]" />
                  Community
                </span>
                <ArrowUpRight className="w-3 h-3 text-[#9A968C]" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
