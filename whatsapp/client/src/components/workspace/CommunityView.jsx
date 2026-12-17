import React, { useState } from 'react';
import {
  Globe,
  Plus,
  Copy,
  Check,
  Send,
  Trash2,
  Link2
} from 'lucide-react';
import {
  saveWorkspaceCommunity,
  postCommunityUpdate,
  deleteWorkspaceCommunity,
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
    groupJid: ''
  });
  const [updateDrafts, setUpdateDrafts] = useState({});
  const [copiedId, setCopiedId] = useState(null);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const nextWs = await saveWorkspaceCommunity(userId, workspace, {
      name: form.name.trim(),
      description: form.description.trim() || 'VIP customers & new arrival updates',
      inviteLink: safeHttpUrl(form.inviteLink),
      groupJid: form.groupJid.trim(),
      memberCount: 1
    });
    setWorkspace(nextWs);
    setForm({ name: '', description: '', inviteLink: '', groupJid: '' });
    if (showToast) showToast('Community created');
  };

  const handleCopy = (comm) => {
    navigator.clipboard.writeText(comm.inviteLink || '');
    setCopiedId(comm.id);
    setTimeout(() => setCopiedId(null), 1800);
    if (showToast) showToast('Invite link copied');
  };

  const handleAnnounce = async (e, comm) => {
    e.preventDefault();
    const text = (updateDrafts[comm.id] || '').trim();
    if (!text) return;
    const nextWs = await postCommunityUpdate(userId, workspace, comm, text);
    setWorkspace(nextWs);
    setUpdateDrafts((prev) => ({ ...prev, [comm.id]: '' }));
    if (showToast) showToast('New arrival update shared');
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this community?')) return;
    const nextWs = await deleteWorkspaceCommunity(userId, workspace, id);
    setWorkspace(nextWs);
    if (showToast) showToast('Community deleted');
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold tracking-tight text-[#171614]">Community</h3>
        <p className="text-[13px] text-[#7D7A72]">
          Create customer communities, invite by link, and announce new arrivals in one tap.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Create Community */}
        <form
          onSubmit={handleCreate}
          className="lg:col-span-5 rounded-2xl bg-white border border-[#EAE8E1] p-5 space-y-4"
        >
          <h4 className="text-[15px] font-semibold text-[#171614]">Create a community</h4>

          <div>
            <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">Community name</label>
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

          <div>
            <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">
              WhatsApp invite link <span className="text-[#9A968C] font-normal">(auto-generated if empty)</span>
            </label>
            <input
              type="text"
              value={form.inviteLink}
              onChange={(e) => setForm({ ...form, inviteLink: e.target.value })}
              placeholder="https://chat.whatsapp.com/..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-xs font-mono outline-none"
            />
          </div>

          <div>
            <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">
              Group / Channel ID <span className="text-[#9A968C] font-normal">(optional for live send)</span>
            </label>
            <input
              type="text"
              value={form.groupJid}
              onChange={(e) => setForm({ ...form, groupJid: e.target.value })}
              placeholder="120363...@g.us or ...@newsletter"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-xs font-mono outline-none"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#171614] hover:bg-[#2B2A27] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create community</span>
          </button>
        </form>

        {/* Communities List */}
        <div className="lg:col-span-7 space-y-4">
          {communities.map((comm) => (
            <div key={comm.id} className="rounded-2xl bg-white border border-[#EAE8E1] p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-[#128C4A]" />
                    <h4 className="text-[15px] font-semibold text-[#171614]">{comm.name}</h4>
                  </div>
                  <p className="text-xs text-[#7D7A72] mt-1">{comm.description}</p>
                </div>
                <button
                  onClick={() => handleDelete(comm.id)}
                  className="p-1.5 text-[#9A968C] hover:text-[#B42318] rounded-lg hover:bg-[#FEF3F2] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {/* Invite Link Pill */}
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

              {/* Share New Arrival Form */}
              <form onSubmit={(e) => handleAnnounce(e, comm)} className="flex items-center gap-2">
                <input
                  type="text"
                  value={updateDrafts[comm.id] || ''}
                  onChange={(e) => setUpdateDrafts((prev) => ({ ...prev, [comm.id]: e.target.value }))}
                  placeholder="Share a new arrival or offer with this community..."
                  className="flex-1 px-3.5 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-xs outline-none"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Post</span>
                </button>
              </form>

              {/* Recent Updates */}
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
              <p className="text-xs text-[#7D7A72]">Create your first community to get a shareable invite link and post new arrivals.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
