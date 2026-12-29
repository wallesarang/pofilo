import React, { useState } from 'react';
import {
  Users,
  Plus,
  Trash2,
  Send,
  Phone,
  Briefcase,
  Loader2,
  AlertCircle,
  Pencil,
  Check,
  X
} from 'lucide-react';
import {
  saveWorkspaceTeamMember,
  deleteWorkspaceTeamMember,
  sendWorkspaceMessage
} from '../../lib/workspaceApi';

const ROLES = ['Sales', 'Support', 'Delivery', 'Admin'];

export default function TeamView({
  user,
  workspace,
  setWorkspace,
  activeApiKey,
  showToast
}) {
  const userId = user?.id || user?.email;
  const team = workspace?.team || [];

  const [form, setForm] = useState({
    id: '',
    name: '',
    phone: '',
    role: 'Support',
    assignedWork: ''
  });
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [pingingId, setPingingId] = useState(null);

  const handleSave = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!form.name.trim() || !form.phone.trim()) {
      setErrorMsg('Enter both name and a valid WhatsApp phone number.');
      return;
    }
    if (form.phone.replace(/\D/g, '').length < 7) {
      setErrorMsg('Enter a valid phone number with country code (e.g. +91 98765 43210).');
      return;
    }
    setSaving(true);
    const res = await saveWorkspaceTeamMember(userId, workspace, {
      ...(form.id ? { id: form.id } : {}),
      name: form.name.trim(),
      phone: form.phone.trim(),
      role: form.role,
      assignedWork: form.assignedWork.trim() || 'Handle incoming customer chats',
      active: true
    });
    setSaving(false);
    if (res?.ok === false) {
      setErrorMsg(res.error || 'Could not save team member.');
      if (showToast) showToast(res.error || 'Could not save team member');
      return;
    }
    setWorkspace(res.workspace || res);
    setForm({ id: '', name: '', phone: '', role: 'Support', assignedWork: '' });
    if (showToast) showToast(form.id ? 'Team member updated' : 'Team member added');
  };

  const handleEdit = (member) => {
    setErrorMsg('');
    setForm({
      id: member.id,
      name: member.name || '',
      phone: member.phone || '',
      role: member.role || 'Support',
      assignedWork: member.assignedWork || ''
    });
  };

  const handleToggle = async (member) => {
    const res = await saveWorkspaceTeamMember(userId, workspace, {
      ...member,
      active: !member.active
    });
    if (res?.ok === false) {
      if (showToast) showToast(res.error || 'Could not update status');
      return;
    }
    setWorkspace(res.workspace || res);
  };

  const handleDelete = async (id) => {
    if (!confirm('Remove this team member?')) return;
    const nextWs = await deleteWorkspaceTeamMember(userId, workspace, id);
    setWorkspace(nextWs);
    if (form.id === id) setForm({ id: '', name: '', phone: '', role: 'Support', assignedWork: '' });
    if (showToast) showToast('Team member removed');
  };

  const handleNotifyTask = async (member) => {
    setPingingId(member.id);
    const res = await sendWorkspaceMessage({
      userId,
      phone: member.phone,
      name: member.name,
      message: `Hi ${member.name}, your assigned work on ${workspace?.profile?.businessName || 'Whape'}: ${member.assignedWork}`,
      fallbackApiKey: activeApiKey
    });
    setPingingId(null);
    if (showToast) {
      showToast(res.success ? `Task sent to ${member.name} on WhatsApp` : (res.error || 'Could not send notification'));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold tracking-tight text-[#171614]">Team</h3>
        <p className="text-[13px] text-[#7D7A72]">
          Add staff by phone number, assign their daily work, and notify them directly on WhatsApp.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Add / Edit Member Card */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-5 rounded-2xl bg-white border border-[#EAE8E1] p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-[15px] font-semibold text-[#171614]">
              {form.id ? 'Edit team member' : 'Add team member'}
            </h4>
            {form.id && (
              <button
                type="button"
                onClick={() => setForm({ id: '', name: '', phone: '', role: 'Support', assignedWork: '' })}
                className="text-xs text-[#66635B] hover:text-[#171614] inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Cancel</span>
              </button>
            )}
          </div>

          <div>
            <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">Name</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Arjun Nair"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-[13.5px] outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">WhatsApp phone</label>
              <input
                type="text"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91 98765 43210"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-[13px] font-mono outline-none"
              />
            </div>

            <div>
              <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">Role</label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-[13.5px] outline-none"
              >
                {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">Assigned work</label>
            <input
              type="text"
              value={form.assignedWork}
              onChange={(e) => setForm({ ...form, assignedWork: e.target.value })}
              placeholder="e.g. Reply to order inquiries & pack evening dispatches"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-[13px] outline-none"
            />
          </div>

          {errorMsg && (
            <div className="px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-xl bg-[#171614] hover:bg-[#2B2A27] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : form.id ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{saving ? 'Saving...' : form.id ? 'Save changes' : 'Add to team'}</span>
          </button>
        </form>

        {/* Team Roster */}
        <div className="lg:col-span-7 rounded-2xl bg-white border border-[#EAE8E1] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#F0EFEA] flex items-center justify-between">
            <h4 className="text-sm font-semibold text-[#171614]">Team members</h4>
            <span className="text-xs font-mono text-[#7D7A72]">{team.length} member{team.length === 1 ? '' : 's'}</span>
          </div>

          <div className="divide-y divide-[#F3F2EE]">
            {team.map((m) => (
              <div key={m.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[14.5px] font-semibold text-[#171614]">{m.name}</span>
                    <span className="text-[10.5px] font-medium px-2 py-0.5 rounded-full bg-[#FAF9F6] border border-[#EAE8E1] text-[#66635B]">
                      {m.role}
                    </span>
                    <span className={`text-[10.5px] px-2 py-0.5 rounded-full ${
                      m.active ? 'bg-[#EDF9F2] text-[#128C4A]' : 'bg-[#F3F2EE] text-[#9A968C]'
                    }`}>
                      {m.active ? 'Active' : 'Off duty'}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-[#7D7A72] flex-wrap">
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Phone className="w-3 h-3" />
                      {m.phone}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Briefcase className="w-3 h-3" />
                      {m.assignedWork}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={pingingId === m.id}
                    onClick={() => handleNotifyTask(m)}
                    className="px-3 py-1.5 rounded-lg bg-[#FAF9F6] hover:bg-[#EDF9F2] border border-[#EAE8E1] hover:border-[#CBEFD9] text-xs font-medium text-[#171614] hover:text-[#128C4A] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {pingingId === m.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    <span>Send task</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleEdit(m)}
                    className="p-1.5 text-[#7D7A72] hover:text-[#171614] rounded-lg hover:bg-[#FAF9F6] cursor-pointer"
                    title="Edit member"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleToggle(m)}
                    className={`w-9 h-5 rounded-full p-0.5 transition-colors cursor-pointer ${
                      m.active ? 'bg-[#128C4A]' : 'bg-[#DDDAD2]'
                    }`}
                    title="Toggle on/off duty"
                  >
                    <span className={`block w-4 h-4 rounded-full bg-white transition-transform ${m.active ? 'translate-x-4' : 'translate-x-0'}`} />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(m.id)}
                    className="p-1.5 text-[#9A968C] hover:text-[#B42318] rounded-lg hover:bg-[#FEF3F2] cursor-pointer"
                    title="Remove member"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}

            {team.length === 0 && (
              <div className="p-10 text-center space-y-1.5">
                <Users className="w-6 h-6 text-[#C4C1B8] mx-auto" />
                <p className="text-sm font-medium text-[#171614]">No team members yet</p>
                <p className="text-xs text-[#7D7A72]">Add staff by phone number to assign CRM chats and send work updates.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
