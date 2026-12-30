import React, { useState, useEffect } from 'react';
import {
  Globe,
  Plus,
  Copy,
  Check,
  Send,
  Trash2,
  Loader2,
  AlertCircle,
  RefreshCw,
  Users,
  ExternalLink
} from 'lucide-react';
import {
  saveWorkspaceCommunity,
  postCommunityUpdate,
  deleteWorkspaceCommunity,
  fetchWhatsAppGroups,
  sendWorkspaceMessage,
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
    initialMembers: ''
  });
  const [creating, setCreating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [warningMsg, setWarningMsg] = useState('');

  // Existing Live WhatsApp Groups already on the connected device
  const [waGroups, setWaGroups] = useState([]);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [groupDrafts, setGroupDrafts] = useState({});
  const [postingJid, setPostingJid] = useState('');
  const [copiedKey, setCopiedKey] = useState('');

  // Saved Whape communities update drafts
  const [updateDrafts, setUpdateDrafts] = useState({});
  const [postingCommId, setPostingCommId] = useState(null);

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

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setWarningMsg('');
    if (!form.name.trim()) {
      setErrorMsg('Enter a group name.');
      return;
    }
    const participantPhones = form.initialMembers
      .split(/[\n,;]+/)
      .map((p) => p.trim())
      .filter((p) => p.replace(/\D/g, '').length >= 7);

    setCreating(true);
    const res = await saveWorkspaceCommunity(userId, workspace, {
      name: form.name.trim(),
      description: form.description.trim() || 'Community updates & announcements',
      participantPhones,
      createOnWhatsApp: true,
      memberCount: Math.max(1, participantPhones.length + 1)
    });
    setCreating(false);

    if (res?.ok === false) {
      setErrorMsg(res.error || 'Could not create group.');
      return;
    }
    setWorkspace(res.workspace || res);
    setForm({ name: '', description: '', initialMembers: '' });
    if (res.warning) setWarningMsg(res.warning);
    if (showToast) showToast('WhatsApp group created!');
    loadWaGroups();
  };

  const handlePostToLiveGroup = async (e, grp) => {
    e.preventDefault();
    const txt = (groupDrafts[grp.jid] || '').trim();
    if (!txt || postingJid) return;
    setPostingJid(grp.jid);
    const res = await sendWorkspaceMessage({
      userId,
      phone: grp.jid,
      name: grp.name,
      message: txt
    });
    setPostingJid('');
    if (res.success) {
      setGroupDrafts((prev) => ({ ...prev, [grp.jid]: '' }));
      if (showToast) showToast(`Sent live to "${grp.name}"!`);
    } else if (showToast) {
      showToast(res.error || 'Could not send message to group');
    }
  };

  const handleCopy = (link, key) => {
    if (!link) return;
    navigator.clipboard.writeText(link);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1800);
    if (showToast) showToast('Group invite link copied');
  };

  const handleAnnounceSaved = async (e, comm) => {
    e.preventDefault();
    const text = (updateDrafts[comm.id] || '').trim();
    if (!text) return;
    setPostingCommId(comm.id);
    try {
      const nextWs = await postCommunityUpdate(userId, workspace, comm, text);
      setWorkspace(nextWs);
      setUpdateDrafts((prev) => ({ ...prev, [comm.id]: '' }));
      if (showToast) showToast('Announcement posted!');
    } catch (error) {
      showToast?.(error.message || 'Could not post update');
    } finally {
      setPostingCommId(null);
    }
  };

  const handleDeleteSaved = async (id) => {
    if (!confirm('Remove this saved community entry?')) return;
    const nextWs = await deleteWorkspaceCommunity(userId, workspace, id);
    setWorkspace(nextWs);
    if (showToast) showToast('Removed');
  };

  // Avoid duplicating groups that already show in the live WhatsApp groups grid
  const liveJids = new Set(waGroups.map((g) => g.jid));
  const extraSaved = communities.filter((c) => !c.groupJid || !liveJids.has(c.groupJid));

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold tracking-tight text-[#171614]">Community &amp; Groups</h3>
          <p className="text-[13px] text-[#7D7A72]">
            View all existing WhatsApp groups on your connected device, post announcements live, or create new groups.
          </p>
        </div>

        <button
          type="button"
          disabled={loadingGroups}
          onClick={loadWaGroups}
          className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#FAF9F6] border border-[#EAE8E1] text-xs font-medium text-[#171614] inline-flex items-center gap-1.5 self-start cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#128C4A] ${loadingGroups ? 'animate-spin' : ''}`} />
          <span>{loadingGroups ? 'Syncing groups...' : `Refresh Groups (${waGroups.length})`}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Create New WhatsApp Group */}
        <form
          onSubmit={handleCreateGroup}
          className="lg:col-span-4 rounded-2xl bg-white border border-[#EAE8E1] p-5 space-y-4"
        >
          <h4 className="text-[15px] font-semibold text-[#171614]">Create WhatsApp Group</h4>
          <div>
            <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">Group name *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. VIP Customers Club"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-xs outline-none"
            />
          </div>
          <div>
            <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Updates, launches & offers."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-xs outline-none resize-none"
            />
          </div>
          <div>
            <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">
              Initial member phone(s)
            </label>
            <input
              type="text"
              value={form.initialMembers}
              onChange={(e) => setForm({ ...form, initialMembers: e.target.value })}
              placeholder="+91 98765 43210, +91 91234 56789"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-xs font-mono outline-none"
            />
          </div>

          {errorMsg && (
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
          {warningMsg && (
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
              {warningMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={creating}
            className="w-full py-2.5 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{creating ? 'Creating...' : 'Create Group on WhatsApp'}</span>
          </button>
        </form>

        {/* Right: ALL Existing Live WhatsApp Groups + Saved Communities */}
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-[#171614] inline-flex items-center gap-2">
              <Users className="w-4 h-4 text-[#128C4A]" />
              <span>Your Existing WhatsApp Groups ({waGroups.length})</span>
            </h4>
          </div>

          {loadingGroups && waGroups.length === 0 ? (
            <div className="bg-white border border-[#EAE8E1] rounded-2xl p-8 flex items-center justify-center gap-2 text-xs text-[#7D7A72]">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading existing WhatsApp groups...
            </div>
          ) : waGroups.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {waGroups.map((g) => (
                <div key={g.jid} className="rounded-2xl bg-white border border-[#EAE8E1] p-4 space-y-3 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h5 className="text-[13.5px] font-semibold text-[#171614] leading-snug">
                        {g.name || 'Unnamed Group'}
                      </h5>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#EDF9F2] text-[#128C4A] shrink-0">
                        {g.memberCount || 0} members
                      </span>
                    </div>
                    {g.topic && <p className="text-[11.5px] text-[#66635B] line-clamp-2">{g.topic}</p>}
                    {g.inviteLink && (
                      <div className="flex items-center gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => handleCopy(g.inviteLink, g.jid)}
                          className="px-2 py-1 rounded-lg bg-[#FAF9F6] hover:bg-[#EDF9F2] border border-[#EAE8E1] text-[10.5px] font-medium text-[#171614] inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedKey === g.jid ? <Check className="w-3 h-3 text-[#128C4A]" /> : <Copy className="w-3 h-3" />}
                          <span>Copy Invite</span>
                        </button>
                        <a
                          href={safeHttpUrl(g.inviteLink)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1 rounded-lg bg-[#FAF9F6] border border-[#EAE8E1] text-[#66635B] hover:text-[#128C4A]"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    )}
                  </div>

                  <form onSubmit={(e) => handlePostToLiveGroup(e, g)} className="flex items-center gap-1.5 pt-2 border-t border-[#F3F2EE]">
                    <input
                      type="text"
                      value={groupDrafts[g.jid] || ''}
                      onChange={(e) => setGroupDrafts((prev) => ({ ...prev, [g.jid]: e.target.value }))}
                      placeholder="Send message to group..."
                      className="flex-1 px-3 py-1.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-xs outline-none"
                    />
                    <button
                      type="submit"
                      disabled={postingJid === g.jid || !(groupDrafts[g.jid] || '').trim()}
                      className="p-2 rounded-xl bg-[#171614] hover:bg-[#2B2A27] disabled:opacity-50 text-white cursor-pointer"
                      title="Send to group"
                    >
                      {postingJid === g.jid ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    </button>
                  </form>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-white border border-dashed border-[#DEDCD4] rounded-2xl p-8 text-center space-y-2">
              <Globe className="w-7 h-7 mx-auto text-[#CFCBC0]" />
              <p className="text-xs font-medium text-[#171614]">No existing WhatsApp groups found yet</p>
              <p className="text-[11.5px] text-[#7D7A72]">
                Click <strong>Refresh Groups</strong> once your WhatsApp QR session is online, or create a new group on the left.
              </p>
            </div>
          )}

          {/* Extra Saved Communities (if not already in live groups) */}
          {extraSaved.length > 0 && (
            <div className="space-y-3 pt-2">
              <h4 className="text-xs font-mono uppercase tracking-wider text-[#8E8B82]">
                Saved Communities ({extraSaved.length})
              </h4>
              {extraSaved.map((comm) => (
                <div key={comm.id} className="rounded-2xl bg-white border border-[#EAE8E1] p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h5 className="text-xs font-semibold text-[#171614]">{comm.name}</h5>
                      <p className="text-[11.5px] text-[#7D7A72]">{comm.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteSaved(comm.id)}
                      className="p-1 text-[#9A968C] hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <form onSubmit={(e) => handleAnnounceSaved(e, comm)} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={updateDrafts[comm.id] || ''}
                      onChange={(e) => setUpdateDrafts((prev) => ({ ...prev, [comm.id]: e.target.value }))}
                      placeholder="Post update..."
                      className="flex-1 px-3 py-1.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none"
                    />
                    <button
                      type="submit"
                      disabled={postingCommId === comm.id}
                      className="px-3 py-1.5 rounded-xl bg-[#171614] text-white text-xs font-semibold cursor-pointer"
                    >
                      Post
                    </button>
                  </form>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
