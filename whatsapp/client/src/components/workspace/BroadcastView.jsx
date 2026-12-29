import React, { useState } from 'react';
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
  Phone
} from 'lucide-react';
import {
  createWorkspaceBroadcast,
  deleteWorkspaceBroadcast,
  fetchWorkspaceOverview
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

  const [name, setName] = useState('');
  const [audienceTag, setAudienceTag] = useState('all');
  const [customPhonesText, setCustomPhonesText] = useState('');
  const [message, setMessage] = useState('');
  const [includeStopFooter, setIncludeStopFooter] = useState(true);
  const [dailyLimit, setDailyLimit] = useState(defaultCap);
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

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
    eligibleContacts.forEach((c) => set.add(String(c.phone || '').replace(/\D/g, '')));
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold tracking-tight text-[#171614]">
            Broadcast
          </h3>
          <p className="text-[13px] text-[#7D7A72]">
            Send campaigns to your CRM audience or pasted phone numbers with STOP unsubscribe &amp; anti-ban pacing.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#EDF9F2] border border-[#CBEFD9] text-xs text-[#128C4A] self-start">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>{totalUniqueEstimate} ready · {unsubscribedCount} skipped (STOP)</span>
        </div>
      </div>

      {/* Composer + Live Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 rounded-2xl bg-white border border-[#EAE8E1] p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">
                Campaign name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Weekend New Arrivals"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-[13.5px] outline-none"
              />
            </div>

            <div>
              <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">
                Audience
              </label>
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
            <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">
              Broadcast message
            </label>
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

          {totalUniqueEstimate === 0 && (
            <div className="px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] flex items-center justify-between gap-3 text-xs text-[#66635B]">
              <span className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-[#9A968C] shrink-0" />
                Paste phone numbers above or add customers in CRM Chats.
              </span>
              <button
                type="button"
                onClick={() => onNavigate('crm')}
                className="font-semibold text-[#128C4A] hover:underline cursor-pointer shrink-0"
              >
                Open CRM →
              </button>
            </div>
          )}

          <div className="pt-2 border-t border-[#F0EFEA] flex items-center justify-between gap-3 flex-wrap">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleDispatch(false)}
              className="px-4 py-2.5 rounded-xl bg-[#FAF9F6] hover:bg-[#F2F0EA] border border-[#EAE8E1] text-xs font-medium text-[#171614] cursor-pointer"
            >
              Save draft
            </button>

            <button
              type="button"
              disabled={submitting || totalUniqueEstimate === 0}
              onClick={() => handleDispatch(true)}
              className="px-5 py-2.5 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span>Send to {targetCount} recipient{targetCount === 1 ? '' : 's'}</span>
            </button>
          </div>
        </div>

        {/* WhatsApp Message Preview */}
        <div className="lg:col-span-5 rounded-2xl bg-[#FAF9F6] border border-[#EAE8E1] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#9A968C]">
              Live preview
            </span>
            <span className="text-[11px] text-[#7D7A72] inline-flex items-center gap-1">
              <Users className="w-3.5 h-3.5" />
              {targetCount} recipients
            </span>
          </div>

          <div className="rounded-2xl bg-white border border-[#EAE8E1] p-4 space-y-3">
            <div className="flex items-center gap-2.5 pb-2.5 border-b border-[#F3F2EE]">
              <div className="w-8 h-8 rounded-full bg-[#128C4A] text-white text-xs font-bold flex items-center justify-center">
                {(workspace?.profile?.businessName || 'W')[0]}
              </div>
              <div>
                <div className="text-xs font-semibold text-[#171614]">
                  {workspace?.profile?.businessName || 'My Business'}
                </div>
                <div className="text-[10.5px] text-[#7D7A72]">WhatsApp broadcast</div>
              </div>
            </div>

            <div className="rounded-2xl rounded-tl-sm bg-[#EDF9F2] border border-[#CBEFD9] p-3.5 text-[13px] text-[#171614] whitespace-pre-wrap leading-relaxed">
              {previewText}
            </div>
          </div>

          <div className="text-[11.5px] text-[#7D7A72] space-y-1">
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#128C4A]" />
              <span>Works with both QR WhatsApp &amp; Meta Verified Cloud API</span>
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#128C4A]" />
              <span>Anyone who replies STOP is excluded automatically</span>
            </div>
          </div>
        </div>
      </div>

      {/* Campaign History */}
      <div className="rounded-2xl bg-white border border-[#EAE8E1] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#F0EFEA] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-[#128C4A]" />
            <h4 className="text-sm font-semibold text-[#171614]">Recent campaigns</h4>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono text-[#7D7A72]">{broadcasts.length} total</span>
            <button
              type="button"
              disabled={refreshing}
              onClick={handleRefreshHistory}
              className="p-1.5 rounded-lg bg-[#FAF9F6] hover:bg-[#EAE8E1] border border-[#EAE8E1] text-[#66635B] hover:text-[#171614] cursor-pointer"
              title="Refresh delivery status"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div className="divide-y divide-[#F3F2EE]">
          {broadcasts.map((b) => (
            <div key={b.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold text-[#171614]">{b.name}</span>
                  <span className={`text-[10.5px] font-mono uppercase px-2 py-0.5 rounded-full ${
                    b.status === 'completed'
                      ? 'bg-[#EDF9F2] text-[#128C4A]'
                      : b.status === 'failed'
                        ? 'bg-red-50 text-red-700'
                        : b.status === 'partial' || b.status === 'queued'
                          ? 'bg-amber-50 text-amber-800'
                          : 'bg-[#F3F2EE] text-[#66635B]'
                  }`}>
                    {b.status}
                  </span>
                </div>
                <p className="text-xs text-[#66635B] line-clamp-2">{b.message}</p>
                <div className="text-[11px] font-mono text-[#9A968C]">
                  Sent: {b.sentCount || 0} / {b.totalRecipients || 0}
                  {b.failedCount > 0 ? ` · Failed: ${b.failedCount}` : ''}
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleDelete(b.id)}
                className="p-2 rounded-lg text-[#9A968C] hover:text-[#B42318] hover:bg-[#FEF3F2] self-start sm:self-center cursor-pointer"
                title="Delete campaign"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}

          {broadcasts.length === 0 && (
            <div className="p-8 text-center text-xs text-[#7D7A72]">
              No broadcast campaigns yet. Write your first campaign above.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
