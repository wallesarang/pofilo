import React, { useState, useEffect } from 'react';
import {
  Radio,
  Send,
  ShieldCheck,
  Trash2,
  Users,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  Phone,
  Megaphone,
  Plus,
  Copy,
  Check,
  ExternalLink
} from 'lucide-react';
import {
  createWorkspaceBroadcast,
  deleteWorkspaceBroadcast,
  fetchWorkspaceOverview,
  fetchWhatsAppChannels,
  createWhatsAppChannel,
  postWhatsAppChannel
} from '../../lib/workspaceApi';

export default function BroadcastView({
  user,
  workspace,
  setWorkspace,
  onNavigate,
  showToast
}) {
  const userId = user?.id || user?.email;
  const contacts = workspace?.crm?.contacts || [];
  const broadcasts = workspace?.broadcasts || [];
  const defaultCap = workspace?.profile?.dailySafeCap || 200;

  const [modeTab, setModeTab] = useState('broadcast'); // 'broadcast' | 'channels'

  // Direct Broadcast State
  const [name, setName] = useState('');
  const [audienceTag, setAudienceTag] = useState('all');
  const [customPhonesText, setCustomPhonesText] = useState('');
  const [message, setMessage] = useState('');
  const [includeStopFooter, setIncludeStopFooter] = useState(true);
  const [dailyLimit, setDailyLimit] = useState(defaultCap);
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // WhatsApp Channels (Newsletters) State
  const [channels, setChannels] = useState([]);
  const [loadingChannels, setLoadingChannels] = useState(false);
  const [channelWarn, setChannelWarn] = useState('');
  const [newChName, setNewChName] = useState('');
  const [newChDesc, setNewChDesc] = useState('');
  const [creatingCh, setCreatingCh] = useState(false);
  const [chPostDrafts, setChPostDrafts] = useState({});
  const [postingChJid, setPostingChJid] = useState('');
  const [copiedChJid, setCopiedChJid] = useState('');

  const loadChannels = async () => {
    setLoadingChannels(true);
    setChannelWarn('');
    const res = await fetchWhatsAppChannels();
    setLoadingChannels(false);
    if (res.success) {
      setChannels(res.channels || []);
      if (res.warning) setChannelWarn(res.warning);
    }
  };

  useEffect(() => {
    loadChannels();
  }, []);

  const parsedCustomPhones = customPhonesText
    .split(/[\n,;]+/)
    .map((p) => p.trim())
    .filter((p) => p.replace(/\D/g, '').length >= 7);

  const eligibleContacts = contacts.filter((c) => {
    if (c.unsubscribed) return false;
    if (audienceTag === 'custom') return false;
    if (audienceTag !== 'all' && (c.tag || '').toLowerCase() !== audienceTag.toLowerCase()) return false;
    return true;
  });

  const unsubscribedCount = contacts.filter((c) => c.unsubscribed).length;
  const totalUniqueEstimate = (() => {
    const set = new Set();
    eligibleContacts.forEach((c) => set.add(c.chatJid || String(c.phone || '').replace(/\D/g, '')));
    parsedCustomPhones.forEach((p) => set.add(p.replace(/\D/g, '')));
    return set.size;
  })();
  const targetCount = Math.min(totalUniqueEstimate, Math.max(1, Number(dailyLimit) || 100));

  const previewText = (() => {
    const trimmed = message.trim() || 'New weekend collection is now live! Reply CATALOG to see photos and prices.';
    if (includeStopFooter && !/stop/i.test(trimmed)) {
      return `${trimmed}\n\nReply STOP to unsubscribe.`;
    }
    return trimmed;
  })();

  const handleRefreshHistory = async () => {
    setRefreshing(true);
    const fresh = await fetchWorkspaceOverview(userId);
    setRefreshing(false);
    if (fresh) {
      setWorkspace(fresh);
      if (showToast) showToast('Broadcast statuses refreshed');
    }
  };

  const handleDispatch = async (sendNow) => {
    setErrorMsg('');
    if (!message.trim()) {
      setErrorMsg('Write a broadcast message first.');
      return;
    }
    if (sendNow && totalUniqueEstimate === 0) {
      setErrorMsg('Add contacts in CRM Chats or paste at least one phone number below.');
      return;
    }
    setSubmitting(true);
    const res = await createWorkspaceBroadcast(userId, workspace, {
      name: name.trim(),
      message: message.trim(),
      audienceTag,
      customPhones: parsedCustomPhones,
      includeStopFooter,
      dailyLimit: Number(dailyLimit) || 100,
      sendNow
    });
    setSubmitting(false);
    if (res.ok === false) {
      setErrorMsg(res.error || 'Could not queue broadcast.');
      if (showToast) showToast(res.error || 'Could not queue broadcast');
      return;
    }
    setWorkspace(res.workspace);
    setName('');
    setMessage('');
    setCustomPhonesText('');
    if (showToast) {
      showToast(sendNow ? `Broadcast sending to ${targetCount} recipient(s)` : 'Broadcast saved as draft');
    }
    if (sendNow) {
      setTimeout(async () => {
        const fresh = await fetchWorkspaceOverview(userId);
        if (fresh) setWorkspace(fresh);
      }, 3500);
    }
  };

  const handleDelete = async (id) => {
    const nextWs = await deleteWorkspaceBroadcast(userId, workspace, id);
    setWorkspace(nextWs);
    if (showToast) showToast('Campaign removed');
  };

  const handleCreateChannel = async (e) => {
    e.preventDefault();
    if (!newChName.trim() || creatingCh) return;
    setCreatingCh(true);
    const res = await createWhatsAppChannel({
      name: newChName.trim(),
      description: newChDesc.trim()
    });
    setCreatingCh(false);
    if (res.success && res.channel) {
      setChannels((prev) => [res.channel, ...prev]);
      setNewChName('');
      setNewChDesc('');
      if (showToast) showToast(`Channel "${res.channel.name}" created live on WhatsApp!`);
    } else if (showToast) {
      showToast(res.error || 'Could not create WhatsApp channel');
    }
  };

  const handlePostChannel = async (e, ch) => {
    e.preventDefault();
    const txt = (chPostDrafts[ch.jid] || '').trim();
    if (!txt || postingChJid) return;
    setPostingChJid(ch.jid);
    const res = await postWhatsAppChannel({ channelJid: ch.jid, message: txt });
    setPostingChJid('');
    if (res.success) {
      setChPostDrafts((prev) => ({ ...prev, [ch.jid]: '' }));
      if (showToast) showToast(`Posted live to ${ch.name}!`);
    } else if (showToast) {
      showToast(res.error || 'Could not post to channel');
    }
  };

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold tracking-tight text-[#171614]">
            Broadcast &amp; Channels
          </h3>
          <p className="text-[13px] text-[#7D7A72]">
            Send paced campaigns to WhatsApp &amp; Telegram contacts, or create and post to live WhatsApp Channels.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-white border border-[#EAE8E1] self-start">
          <button
            type="button"
            onClick={() => setModeTab('broadcast')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              modeTab === 'broadcast' ? 'bg-[#171614] text-white' : 'text-[#66635B] hover:text-[#171614]'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>Direct Broadcast</span>
          </button>
          <button
            type="button"
            onClick={() => setModeTab('channels')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              modeTab === 'channels' ? 'bg-[#171614] text-white' : 'text-[#66635B] hover:text-[#171614]'
            }`}
          >
            <Megaphone className="w-3.5 h-3.5" />
            <span>Channels ({channels.length})</span>
          </button>
        </div>
      </div>

      {/* TAB 1: DIRECT BROADCAST */}
      {modeTab === 'broadcast' && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 rounded-2xl bg-white border border-[#EAE8E1] p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[#171614]">New Campaign</span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EDF9F2] border border-[#CBEFD9] text-[11px] text-[#128C4A] font-medium">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {totalUniqueEstimate} ready · {unsubscribedCount} skipped (STOP)
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">Campaign name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Weekend New Arrivals"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-[13.5px] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">Audience</label>
                  <select
                    value={audienceTag}
                    onChange={(e) => setAudienceTag(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-[13.5px] outline-none"
                  >
                    <option value="all">All CRM contacts ({contacts.filter((c) => !c.unsubscribed).length})</option>
                    <option value="VIP">VIP only</option>
                    <option value="Lead">Leads only</option>
                    <option value="Order">Recent orders</option>
                    <option value="Support">Support</option>
                    <option value="custom">Direct phone numbers only</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="flex items-center justify-between text-[11.5px] font-medium text-[#66635B] mb-1.5">
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-[#128C4A]" />
                    <span>Direct phone numbers (optional — comma or new line)</span>
                  </span>
                  {parsedCustomPhones.length > 0 && (
                    <span className="font-mono text-[10.5px] text-[#128C4A]">
                      +{parsedCustomPhones.length} number{parsedCustomPhones.length === 1 ? '' : 's'}
                    </span>
                  )}
                </label>
                <textarea
                  rows={2}
                  value={customPhonesText}
                  onChange={(e) => setCustomPhonesText(e.target.value)}
                  placeholder="+91 98765 43210, +91 91234 56789"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-xs font-mono outline-none resize-none"
                />
              </div>

              <div>
                <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">Broadcast message</label>
                <textarea
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Write your update for customers..."
                  className="w-full px-3.5 py-3 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-[13.5px] outline-none resize-none leading-relaxed"
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#171614] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeStopFooter}
                    onChange={(e) => setIncludeStopFooter(e.target.checked)}
                    className="accent-[#128C4A] w-4 h-4"
                  />
                  <span>Add &ldquo;Reply STOP to unsubscribe&rdquo;</span>
                </label>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#66635B]">Daily cap:</span>
                  <input
                    type="number"
                    min={1}
                    max={2000}
                    value={dailyLimit}
                    onChange={(e) => setDailyLimit(e.target.value)}
                    className="w-20 px-2.5 py-1.5 rounded-lg bg-[#FAF9F6] border border-[#EAE8E1] text-xs font-mono outline-none"
                  />
                </div>
              </div>

              {errorMsg && (
                <div className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 flex items-center gap-2 text-xs text-red-700">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="flex items-center gap-2.5 pt-1 flex-wrap">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleDispatch(true)}
                  className="px-5 py-2.5 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  <span>Send Broadcast ({targetCount})</span>
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleDispatch(false)}
                  className="px-4 py-2.5 rounded-xl bg-[#FAF9F6] hover:bg-[#F0EFEA] border border-[#EAE8E1] text-xs font-medium text-[#171614] cursor-pointer"
                >
                  Save Draft
                </button>
              </div>
            </div>

            {/* Live Message Preview */}
            <div className="lg:col-span-5 rounded-2xl bg-white border border-[#EAE8E1] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-[#171614]">Live Message Preview</h4>
                <span className="text-[11px] font-mono text-[#7D7A72]">{targetCount} target(s)</span>
              </div>
              <div className="rounded-2xl bg-[#F6F5F1] border border-[#EAE8E1] p-4">
                <div className="max-w-[90%] rounded-2xl rounded-bl-sm bg-[#EDF9F2] border border-[#CBEFD9] px-3.5 py-2.5 text-xs text-[#171614] whitespace-pre-wrap leading-relaxed">
                  {previewText}
                </div>
              </div>
              <div className="text-[11.5px] text-[#7D7A72] space-y-1">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#128C4A]" />
                  <span>Works seamlessly across both WhatsApp &amp; Telegram CRM contacts</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#128C4A]" />
                  <span>Built-in anti-ban pacing + STOP opt-out protection</span>
                </div>
              </div>
            </div>
          </div>

          {/* Campaign History */}
          <div className="rounded-2xl bg-white border border-[#EAE8E1] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#F0EFEA] flex items-center justify-between">
              <h4 className="text-sm font-semibold text-[#171614]">Campaign History ({broadcasts.length})</h4>
              <button
                type="button"
                disabled={refreshing}
                onClick={handleRefreshHistory}
                className="px-3 py-1.5 rounded-xl bg-[#FAF9F6] hover:bg-[#F0EFEA] border border-[#EAE8E1] text-xs font-medium text-[#171614] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            <div className="divide-y divide-[#F3F2EE]">
              {broadcasts.map((bc) => (
                <div key={bc.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-[#171614]">{bc.name}</span>
                      <span className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded-full ${
                        bc.status === 'completed'
                          ? 'bg-[#EDF9F2] text-[#128C4A]'
                          : bc.status === 'failed'
                            ? 'bg-red-50 text-red-600'
                            : 'bg-amber-50 text-amber-800'
                      }`}>
                        {bc.status}
                      </span>
                      <span className="text-[11px] font-mono text-[#7D7A72]">
                        {bc.sentCount || 0}/{bc.totalRecipients || 0} sent
                        {bc.failedCount > 0 ? ` · ${bc.failedCount} failed` : ''}
                      </span>
                    </div>
                    <p className="text-xs text-[#66635B] truncate mt-1">{bc.message}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(bc.id)}
                    className="p-1.5 text-[#9A968C] hover:text-red-600 rounded-lg cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {broadcasts.length === 0 && (
                <div className="p-8 text-center text-xs text-[#8E8B82]">No broadcast campaigns yet.</div>
              )}
            </div>
          </div>
        </>
      )}

      {/* TAB 2: WHATSAPP CHANNELS (CREATE + LIST + POST LIVE) */}
      {modeTab === 'channels' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Create WhatsApp Channel */}
          <form
            onSubmit={handleCreateChannel}
            className="lg:col-span-5 rounded-2xl bg-white border border-[#EAE8E1] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-[#128C4A]" />
                <h4 className="text-[15px] font-semibold text-[#171614]">Create WhatsApp Channel</h4>
              </div>
              <button
                type="button"
                disabled={loadingChannels}
                onClick={loadChannels}
                className="text-xs text-[#128C4A] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${loadingChannels ? 'animate-spin' : ''}`} />
                Sync
              </button>
            </div>
            <p className="text-xs text-[#7D7A72]">
              Create a real public WhatsApp Channel directly on your linked WhatsApp account and broadcast unlimited updates.
            </p>
            <div>
              <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">Channel Name *</label>
              <input
                type="text"
                required
                value={newChName}
                onChange={(e) => setNewChName(e.target.value)}
                placeholder="e.g. Official Deals & Updates"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-xs outline-none"
              />
            </div>
            <div>
              <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">Description</label>
              <textarea
                rows={3}
                value={newChDesc}
                onChange={(e) => setNewChDesc(e.target.value)}
                placeholder="Daily announcements, launches, and exclusive offers."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-xs outline-none resize-none"
              />
            </div>
            <button
              type="submit"
              disabled={creatingCh || !newChName.trim()}
              className="w-full py-2.5 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {creatingCh ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{creatingCh ? 'Creating Channel...' : 'Create Channel on WhatsApp'}</span>
            </button>
          </form>

          {/* Existing & Created Channels List + Live Post Composer */}
          <div className="lg:col-span-7 space-y-3.5">
            {channelWarn && (
              <div className="px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{channelWarn}</span>
              </div>
            )}

            {channels.map((ch) => (
              <div key={ch.jid} className="rounded-2xl bg-white border border-[#EAE8E1] p-5 space-y-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-semibold text-[#171614]">{ch.name || 'WhatsApp Channel'}</h4>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#EDF9F2] text-[#128C4A]">
                        {ch.subscriberCount || 0} followers
                      </span>
                      {ch.role && (
                        <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#FAF9F6] border border-[#EAE8E1] text-[#66635B]">
                          {ch.role}
                        </span>
                      )}
                    </div>
                    {ch.description && <p className="text-xs text-[#66635B] mt-1">{ch.description}</p>}
                  </div>
                  {ch.inviteLink && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(ch.inviteLink);
                          setCopiedChJid(ch.jid);
                          setTimeout(() => setCopiedChJid(''), 1800);
                          if (showToast) showToast('Channel link copied');
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#FAF9F6] hover:bg-[#EDF9F2] border border-[#EAE8E1] text-[11px] font-medium text-[#171614] inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedChJid === ch.jid ? <Check className="w-3 h-3 text-[#128C4A]" /> : <Copy className="w-3 h-3" />}
                        <span>Copy Link</span>
                      </button>
                      <a
                        href={ch.inviteLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded-lg bg-[#FAF9F6] border border-[#EAE8E1] text-[#66635B] hover:text-[#128C4A]"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}
                </div>

                <form onSubmit={(e) => handlePostChannel(e, ch)} className="flex items-center gap-2 pt-2 border-t border-[#F3F2EE]">
                  <input
                    type="text"
                    value={chPostDrafts[ch.jid] || ''}
                    onChange={(e) => setChPostDrafts((prev) => ({ ...prev, [ch.jid]: e.target.value }))}
                    placeholder={`Post a live update to ${ch.name}...`}
                    className="flex-1 px-3.5 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-xs outline-none"
                  />
                  <button
                    type="submit"
                    disabled={postingChJid === ch.jid || !(chPostDrafts[ch.jid] || '').trim()}
                    className="px-3.5 py-2 rounded-xl bg-[#171614] hover:bg-[#2B2A27] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {postingChJid === ch.jid ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    <span>Post</span>
                  </button>
                </form>
              </div>
            ))}

            {channels.length === 0 && !loadingChannels && (
              <div className="rounded-2xl bg-white border border-dashed border-[#DEDCD4] p-10 text-center space-y-2">
                <Megaphone className="w-7 h-7 mx-auto text-[#CFCBC0]" />
                <p className="text-xs font-semibold text-[#171614]">No WhatsApp Channels yet</p>
                <p className="text-xs text-[#7D7A72]">Create your first WhatsApp Channel on the left to broadcast updates to unlimited followers.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
