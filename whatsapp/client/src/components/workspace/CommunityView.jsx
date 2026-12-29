import React, { useState, useEffect } from 'react';
import {
  Globe,
  Plus,
  Copy,
  Check,
  Send,
  Trash2,
  Link2,
  Loader2,
  AlertCircle,
  RefreshCw,
  Users
} from 'lucide-react';
import {
  saveWorkspaceCommunity,
  postCommunityUpdate,
  deleteWorkspaceCommunity,
  fetchWhatsAppGroups,
  safeHttpUrl
} from '../../lib/workspaceApi';

export default function CommunityView({
  user,
  workspace,
  setWorkspace,
  showToast
}) {
  const userId = user?.id || user?.email;
  const communities = workspace?.communities || [];

  const [form, setForm] = useState({
    name: '',
    description: '',
    inviteLink: '',
    groupJid: '',
    initialMembers: '',
    createOnWhatsApp: true
  });
  const [creating, setCreating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [warningMsg, setWarningMsg] = useState('');
  const [updateDrafts, setUpdateDrafts] = useState({});
  const [postingId, setPostingId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  // Live WhatsApp groups fetched from user's connected QR device
  const [waGroups, setWaGroups] = useState([]);
  const [loadingGroups, setLoadingGroups] = useState(false);

  const loadWaGroups = async () => {
    setLoadingGroups(true);
    const res = await fetchWhatsAppGroups();
    setLoadingGroups(false);
    if (res.success) {
      setWaGroups(res.groups || []);
    }
  };

  useEffect(() => {
    loadWaGroups();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setWarningMsg('');
    if (!form.name.trim()) {
      setErrorMsg('Enter a community name.');
      return;
    }

    const participantPhones = form.initialMembers
      .split(/[\n,;]+/)
      .map((p) => p.trim())
      .filter((p) => p.replace(/\D/g, '').length >= 7);

    let normalizedLink = form.inviteLink.trim();
    if (normalizedLink && !/^https?:\/\//i.test(normalizedLink)) {
      normalizedLink = 'https://' + normalizedLink;
    }

    setCreating(true);
    const res = await saveWorkspaceCommunity(userId, workspace, {
      name: form.name.trim(),
      description: form.description.trim() || 'Customer updates & announcements',
      inviteLink: safeHttpUrl(normalizedLink),
      groupJid: form.groupJid.trim(),
      participantPhones,
      createOnWhatsApp: Boolean(form.createOnWhatsApp && !form.groupJid.trim()),
      memberCount: Math.max(1, participantPhones.length + 1)
    });
    setCreating(false);

    if (res?.ok === false) {
      setErrorMsg(res.error || 'Could not create community.');
      if (showToast) showToast(res.error || 'Could not create community');
      return;
    }

    setWorkspace(res.workspace || res);
    setForm({ name: '', description: '', inviteLink: '', groupJid: '', initialMembers: '', createOnWhatsApp: true });
    if (res.warning) {
      setWarningMsg(res.warning);
      if (showToast) showToast('Community saved (check notice)');
    } else {
      if (showToast) showToast('Community created!');
    }
    loadWaGroups();
  };

  const handlePickExistingGroup = (jid) => {
    const grp = waGroups.find((g) => g.jid === jid);
    if (!grp) {
      setForm((f) => ({ ...f, groupJid: '' }));
      return;
    }
    setForm((f) => ({
      ...f,
      groupJid: grp.jid,
      name: f.name || grp.name || '',
      description: f.description || grp.topic || '',
      createOnWhatsApp: false
    }));
  };

  const handleCopy = (comm) => {
    if (!comm.inviteLink) return;
    navigator.clipboard.writeText(comm.inviteLink);
    setCopiedId(comm.id);
    setTimeout(() => setCopiedId(null), 1800);
    if (showToast) showToast('Invite link copied');
  };

  const handleAnnounce = async (e, comm) => {
    e.preventDefault();
    const text = (updateDrafts[comm.id] || '').trim();
    if (!text) return;
    setPostingId(comm.id);
    try {
      const nextWs = await postCommunityUpdate(userId, workspace, comm, text);
      setWorkspace(nextWs);
      setUpdateDrafts((prev) => ({ ...prev, [comm.id]: '' }));
      if (showToast) {
        showToast(comm.groupJid ? 'Posted live to WhatsApp group!' : 'Update saved to community');
      }
    } catch (error) {
      showToast?.(error.message || 'Could not post update');
    } finally {
      setPostingId(null);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this community from Whape?')) return;
    const nextWs = await deleteWorkspaceCommunity(userId, workspace, id);
    setWorkspace(nextWs);
    if (showToast) showToast('Community deleted');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold tracking-tight text-[#171614]">Community</h3>
          <p className="text-[13px] text-[#7D7A72]">
            Create real WhatsApp groups with live invite links or connect your existing groups to post updates.
          </p>
        </div>

        <button
          type="button"
          disabled={loadingGroups}
          onClick={loadWaGroups}
          className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#FAF9F6] border border-[#EAE8E1] text-xs font-medium text-[#171614] inline-flex items-center gap-1.5 self-start cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#128C4A] ${loadingGroups ? 'animate-spin' : ''}`} />
          <span>{loadingGroups ? 'Loading groups...' : `Sync WhatsApp Groups (${waGroups.length})`}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Create / Link Community */}
        <form
          onSubmit={handleCreate}
          className="lg:col-span-5 rounded-2xl bg-white border border-[#EAE8E1] p-5 space-y-4"
        >
          <h4 className="text-[15px] font-semibold text-[#171614]">Create or link a community</h4>

          {waGroups.length > 0 && (
            <div>
              <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">
                Link an existing WhatsApp group (optional)
              </label>
              <select
                value={form.groupJid}
                onChange={(e) => handlePickExistingGroup(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-xs outline-none"
              >
                <option value="">+ Create a brand new WhatsApp group</option>
                {waGroups.map((g) => (
                  <option key={g.jid} value={g.jid}>
                    {g.name} ({g.memberCount} members)
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">Community / Group name</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. VIP New Arrivals Club"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-[13.5px] outline-none"
            />
          </div>

          <div>
            <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Early access to weekly drops, restocks, and member-only offers."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-[13px] outline-none resize-none"
            />
          </div>

          {!form.groupJid && (
            <>
              <div>
                <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">
                  Initial member phone(s) <span className="text-[#9A968C] font-normal">(recommended for live WhatsApp group creation)</span>
                </label>
                <input
                  type="text"
                  value={form.initialMembers}
                  onChange={(e) => setForm({ ...form, initialMembers: e.target.value })}
                  placeholder="+91 98765 43210, +91 91234 56789"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-xs font-mono outline-none"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-[#171614] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.createOnWhatsApp}
                  onChange={(e) => setForm({ ...form, createOnWhatsApp: e.target.checked })}
                  className="accent-[#128C4A] w-4 h-4"
                />
                <span>Create real WhatsApp Group &amp; fetch live invite link</span>
              </label>
            </>
          )}

          <div>
            <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">
              Existing WhatsApp invite link <span className="text-[#9A968C] font-normal">(optional)</span>
            </label>
            <input
              type="text"
              value={form.inviteLink}
              onChange={(e) => setForm({ ...form, inviteLink: e.target.value })}
              placeholder="https://chat.whatsapp.com/..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-xs font-mono outline-none"
            />
          </div>

          {errorMsg && (
            <div className="px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {warningMsg && (
            <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{warningMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={creating}
            className="w-full py-2.5 rounded-xl bg-[#171614] hover:bg-[#2B2A27] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{creating ? 'Creating...' : form.groupJid ? 'Link group' : 'Create community'}</span>
          </button>
        </form>

        {/* Communities List */}
        <div className="lg:col-span-7 space-y-4">
          {communities.map((comm) => (
            <div key={comm.id} className="rounded-2xl bg-white border border-[#EAE8E1] p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Globe className="w-4 h-4 text-[#128C4A] shrink-0" />
                    <h4 className="text-[15px] font-semibold text-[#171614]">{comm.name}</h4>
                    {comm.groupJid ? (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#EDF9F2] text-[#128C4A] border border-[#CBEFD9]">
                        Live WhatsApp Group
                      </span>
                    ) : (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#F3F2EE] text-[#7D7A72]">
                        Saved List
                      </span>
                    )}
                    {comm.memberCount > 0 && (
                      <span className="text-[10.5px] text-[#7D7A72] inline-flex items-center gap-1">
                        <Users className="w-3 h-3" />
                        {comm.memberCount}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#7D7A72] mt-1">{comm.description}</p>
                </div>
                <button
                  onClick={() => handleDelete(comm.id)}
                  className="p-1.5 text-[#9A968C] hover:text-[#B42318] rounded-lg hover:bg-[#FEF3F2] cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {comm.inviteLink && (
                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1]">
                  <div className="flex items-center gap-2 min-w-0">
                    <Link2 className="w-3.5 h-3.5 text-[#128C4A] shrink-0" />
                    <span className="text-xs font-mono text-[#171614] truncate">{comm.inviteLink}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(comm)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-[#EAE8E1] hover:border-[#171614] text-[11px] font-medium text-[#171614] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    {copiedId === comm.id ? <Check className="w-3 h-3 text-[#128C4A]" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedId === comm.id ? 'Copied' : 'Copy link'}</span>
                  </button>
                </div>
              )}

              {/* Share Update Form */}
              <form onSubmit={(e) => handleAnnounce(e, comm)} className="flex items-center gap-2">
                <input
                  type="text"
                  value={updateDrafts[comm.id] || ''}
                  onChange={(e) => setUpdateDrafts((prev) => ({ ...prev, [comm.id]: e.target.value }))}
                  placeholder={comm.groupJid ? 'Post a live message to this WhatsApp group...' : 'Post an update to this community...'}
                  className="flex-1 px-3.5 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-xs outline-none"
                />
                <button
                  type="submit"
                  disabled={postingId === comm.id}
                  className="px-3.5 py-2 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  {postingId === comm.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  <span>Post</span>
                </button>
              </form>

              {(comm.updates || []).length > 0 && (
                <div className="pt-2 border-t border-[#F0EFEA] space-y-2">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[#9A968C]">
                    Recent updates ({comm.updates.length})
                  </div>
                  {comm.updates.slice(0, 3).map((u) => (
                    <div key={u.id} className="px-3 py-2 rounded-xl bg-[#FAF9F6] text-xs text-[#171614] flex items-center justify-between gap-3">
                      <span className="truncate">{u.text}</span>
                      <span className="text-[10.5px] font-mono text-[#9A968C] shrink-0">
                        {new Date(u.sentAt).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}

          {communities.length === 0 && (
            <div className="rounded-2xl bg-white border border-dashed border-[#DDDAD2] p-10 text-center space-y-1.5">
              <Globe className="w-6 h-6 text-[#C4C1B8] mx-auto" />
              <p className="text-sm font-medium text-[#171614]">No communities yet</p>
              <p className="text-xs text-[#7D7A72]">Create a WhatsApp group or pick an existing one to post announcements.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
