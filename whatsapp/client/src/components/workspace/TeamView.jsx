import React, { useState } from 'react';
import {
  Users,
  Plus,
  Trash2,
  Send,
  Phone,
  Loader2,
  AlertCircle,
  Pencil,
  Check,
  X,
  ClipboardList,
  CheckCircle2,
  Clock,
  Flame
} from 'lucide-react';
import {
  saveWorkspaceTeamMember,
  deleteWorkspaceTeamMember,
  sendWorkspaceMessage
} from '../../lib/workspaceApi';

const ROLES = ['All', 'Sales', 'Support', 'Delivery', 'Admin'];
const PRIORITIES = ['Normal', 'High', 'Urgent'];
const STATUS_CYCLE = { Pending: 'In Progress', 'In Progress': 'Done', Done: 'Pending' };

export default function TeamView({
  user,
  workspace,
  setWorkspace,
  activeApiKey,
  showToast
}) {
  const userId = user?.id || user?.email;
  const team = workspace?.team || [];

  const [roleFilter, setRoleFilter] = useState('All');
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [memberForm, setMemberForm] = useState({
    id: '',
    name: '',
    phone: '',
    role: 'Support',
    assignedWork: ''
  });
  const [savingMember, setSavingMember] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Quick job assignment per member
  const [jobDrafts, setJobDrafts] = useState({});
  const [jobPriorities, setJobPriorities] = useState({});
  const [pingingId, setPingingId] = useState(null);

  const filteredTeam = team.filter(
    (m) => roleFilter === 'All' || (m.role || '').toLowerCase() === roleFilter.toLowerCase()
  );

  const totalJobs = team.reduce((sum, m) => sum + (m.jobs?.length || 0), 0);
  const doneJobs = team.reduce(
    (sum, m) => sum + (m.jobs || []).filter((j) => j.status === 'Done').length,
    0
  );
  const activeMembers = team.filter((m) => m.active !== false).length;

  const openAddMember = () => {
    setErrorMsg('');
    setMemberForm({ id: '', name: '', phone: '', role: 'Support', assignedWork: '' });
    setShowMemberModal(true);
  };

  const openEditMember = (m) => {
    setErrorMsg('');
    setMemberForm({
      id: m.id,
      name: m.name || '',
      phone: m.phone || '',
      role: m.role || 'Support',
      assignedWork: m.assignedWork || ''
    });
    setShowMemberModal(true);
  };

  const handleSaveMember = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!memberForm.name.trim() || memberForm.phone.replace(/\D/g, '').length < 7) {
      setErrorMsg('Enter a valid name and WhatsApp phone number with country code.');
      return;
    }
    const existing = team.find((m) => m.id === memberForm.id);
    setSavingMember(true);
    const res = await saveWorkspaceTeamMember(userId, workspace, {
      ...(existing || {}),
      ...(memberForm.id ? { id: memberForm.id } : {}),
      name: memberForm.name.trim(),
      phone: memberForm.phone.trim(),
      role: memberForm.role,
      assignedWork: memberForm.assignedWork.trim() || 'Handle customer operations',
      active: existing ? existing.active : true,
      jobs: existing?.jobs || []
    });
    setSavingMember(false);
    if (res?.ok === false) {
      setErrorMsg(res.error || 'Could not save member.');
      return;
    }
    setWorkspace(res.workspace || res);
    setShowMemberModal(false);
    if (showToast) showToast(memberForm.id ? 'Member updated' : 'Team member added');
  };

  const handleAddJob = async (e, member) => {
    e.preventDefault();
    const title = (jobDrafts[member.id] || '').trim();
    if (!title) return;
    const priority = jobPriorities[member.id] || 'Normal';
    const nextJob = {
      id: `job_${Date.now().toString(36)}`,
      title,
      priority,
      status: 'Pending',
      createdAt: new Date().toISOString()
    };
    const nextJobs = [nextJob, ...(member.jobs || [])];
    const res = await saveWorkspaceTeamMember(userId, workspace, {
      ...member,
      jobs: nextJobs
    });
    if (res?.ok !== false) {
      setWorkspace(res.workspace || res);
      setJobDrafts((prev) => ({ ...prev, [member.id]: '' }));
      if (showToast) showToast(`Job assigned to ${member.name}`);
    }
  };

  const handleCycleJobStatus = async (member, jobId) => {
    const nextJobs = (member.jobs || []).map((j) =>
      j.id === jobId ? { ...j, status: STATUS_CYCLE[j.status] || 'Pending' } : j
    );
    const res = await saveWorkspaceTeamMember(userId, workspace, { ...member, jobs: nextJobs });
    if (res?.ok !== false) setWorkspace(res.workspace || res);
  };

  const handleDeleteJob = async (member, jobId) => {
    const nextJobs = (member.jobs || []).filter((j) => j.id !== jobId);
    const res = await saveWorkspaceTeamMember(userId, workspace, { ...member, jobs: nextJobs });
    if (res?.ok !== false) setWorkspace(res.workspace || res);
  };

  const handleToggleActive = async (member) => {
    const res = await saveWorkspaceTeamMember(userId, workspace, { ...member, active: !member.active });
    if (res?.ok !== false) setWorkspace(res.workspace || res);
  };

  const handleDeleteMember = async (id) => {
    if (!confirm('Remove this team member and their jobs?')) return;
    const nextWs = await deleteWorkspaceTeamMember(userId, workspace, id);
    setWorkspace(nextWs);
    if (showToast) showToast('Team member removed');
  };

  const handleSendJobsToWhatsApp = async (member) => {
    setPingingId(member.id);
    const openJobs = (member.jobs || []).filter((j) => j.status !== 'Done');
    const biz = workspace?.profile?.businessName || 'Whape';
    const body =
      openJobs.length > 0
        ? `Hi ${member.name}, your assigned jobs on *${biz}*:\n\n${openJobs
            .map((j, idx) => `${idx + 1}. [${j.priority}] ${j.title} (${j.status})`)
            .join('\n')}`
        : `Hi ${member.name}, your role on *${biz}*: ${member.assignedWork || 'Active duty'}`;

    const res = await sendWorkspaceMessage({
      userId,
      phone: member.phone,
      name: member.name,
      message: body,
      fallbackApiKey: activeApiKey
    });
    setPingingId(null);
    if (showToast) {
      showToast(res.success ? `Jobs sent to ${member.name} on WhatsApp` : (res.error || 'Could not send alert'));
    }
  };

  return (
    <div className="space-y-5 pb-8">
      {/* Redesigned Operations Header */}
      <div className="bg-white border border-[#EAE8E1] rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#171614] text-[#25D366] flex items-center justify-center shrink-0">
            <ClipboardList className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-[16px] font-semibold tracking-tight text-[#171614]">
              Team &amp; Job Desk
            </h2>
            <p className="text-xs text-[#7D7A72]">
              Organize staff by department, assign trackable jobs, and dispatch live WhatsApp work alerts.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2 text-xs font-mono">
            <span className="px-2.5 py-1 rounded-lg bg-[#FAF9F6] border border-[#EAE8E1] text-[#171614]">
              {activeMembers}/{team.length} active
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-[#EDF9F2] border border-[#CBEFD9] text-[#128C4A]">
              {doneJobs}/{totalJobs} jobs done
            </span>
          </div>
          <button
            type="button"
            onClick={openAddMember}
            className="px-4 py-2 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Member</span>
          </button>
        </div>
      </div>

      {/* Role Filter Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {ROLES.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRoleFilter(r)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer shrink-0 ${
              roleFilter === r
                ? 'bg-[#171614] text-white border-[#171614]'
                : 'bg-white text-[#66635B] border-[#EAE8E1] hover:text-[#171614]'
            }`}
          >
            {r}
          </button>
        ))}
      </div>

      {/* Organizable Staff & Job Board Grid */}
      {filteredTeam.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredTeam.map((m) => {
            const jobs = m.jobs || [];
            const pendingCount = jobs.filter((j) => j.status !== 'Done').length;
            return (
              <div
                key={m.id}
                className="bg-white border border-[#EAE8E1] rounded-2xl overflow-hidden flex flex-col justify-between"
              >
                {/* Member Header */}
                <div className="px-4 py-3.5 bg-[#FCFBF9] border-b border-[#F0EFEA] flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#171614] text-white text-xs font-bold flex items-center justify-center shrink-0 uppercase">
                      {(m.name || 'T')[0]}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[13.5px] font-semibold text-[#171614] truncate">{m.name}</span>
                        <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-[#EDF9F2] text-[#128C4A] border border-[#CBEFD9]">
                          {m.role || 'Staff'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] font-mono text-[#7D7A72] mt-0.5">
                        <Phone className="w-3 h-3" />
                        <span>{m.phone}</span>
                        <span>·</span>
                        <span>{pendingCount} open</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(m)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-mono font-semibold cursor-pointer border ${
                        m.active
                          ? 'bg-[#EDF9F2] border-[#CBEFD9] text-[#128C4A]'
                          : 'bg-[#FAF9F6] border-[#EAE8E1] text-[#8E8B82]'
                      }`}
                    >
                      {m.active ? 'ON DUTY' : 'OFF'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditMember(m)}
                      className="p-1.5 rounded-lg text-[#7D7A72] hover:text-[#171614] hover:bg-white cursor-pointer"
                      title="Edit member"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteMember(m.id)}
                      className="p-1.5 rounded-lg text-[#7D7A72] hover:text-red-600 hover:bg-red-50 cursor-pointer"
                      title="Remove member"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Jobs List */}
                <div className="p-4 space-y-2.5 flex-1">
                  {m.assignedWork && (
                    <div className="text-[11.5px] text-[#66635B] bg-[#FAF9F6] border border-[#F0EFEA] rounded-xl px-3 py-2">
                      <span className="font-semibold text-[#171614]">Focus:</span> {m.assignedWork}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    {jobs.map((job) => {
                      const isDone = job.status === 'Done';
                      return (
                        <div
                          key={job.id}
                          className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 transition-colors ${
                            isDone
                              ? 'bg-[#FAF9F6] border-[#F0EFEA] opacity-70'
                              : 'bg-white border-[#EAE8E1]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleCycleJobStatus(m, job.id)}
                            className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                            title="Click to cycle Pending → In Progress → Done"
                          >
                            {isDone ? (
                              <CheckCircle2 className="w-4 h-4 text-[#128C4A] shrink-0" />
                            ) : job.status === 'In Progress' ? (
                              <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                            ) : (
                              <span className="w-4 h-4 rounded-full border-2 border-[#CFCBC0] shrink-0" />
                            )}
                            <span className={`text-xs truncate ${isDone ? 'line-through text-[#8E8B82]' : 'text-[#171614] font-medium'}`}>
                              {job.title}
                            </span>
                          </button>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className={`text-[9.5px] font-mono px-1.5 py-0.5 rounded font-semibold ${
                                job.priority === 'Urgent'
                                  ? 'bg-red-50 text-red-600'
                                  : job.priority === 'High'
                                    ? 'bg-amber-50 text-amber-700'
                                    : 'bg-[#F3F2EE] text-[#66635B]'
                              }`}
                            >
                              {job.priority}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteJob(m, job.id)}
                              className="p-0.5 text-[#A8A59C] hover:text-red-600 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                    {jobs.length === 0 && (
                      <p className="text-[11px] text-[#9A968C] px-1">No jobs assigned yet — assign one below.</p>
                    )}
                  </div>
                </div>

                {/* Assign New Job + WhatsApp Dispatch Footer */}
                <div className="p-3 bg-[#FCFBF9] border-t border-[#F0EFEA] space-y-2">
                  <form onSubmit={(e) => handleAddJob(e, m)} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={jobDrafts[m.id] || ''}
                      onChange={(e) => setJobDrafts((prev) => ({ ...prev, [m.id]: e.target.value }))}
                      placeholder="Assign a new job or task..."
                      className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-[#DEDCD4] focus:border-[#171614] text-xs outline-none"
                    />
                    <select
                      value={jobPriorities[m.id] || 'Normal'}
                      onChange={(e) => setJobPriorities((prev) => ({ ...prev, [m.id]: e.target.value }))}
                      className="px-2 py-1.5 rounded-xl bg-white border border-[#DEDCD4] text-[11px] outline-none"
                    >
                      {PRIORITIES.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-xl bg-[#171614] hover:bg-[#2B2A27] text-white text-xs font-semibold cursor-pointer"
                    >
                      Add
                    </button>
                  </form>

                  <button
                    type="button"
                    disabled={pingingId === m.id}
                    onClick={() => handleSendJobsToWhatsApp(m)}
                    className="w-full py-1.5 rounded-xl bg-[#EDF9F2] hover:bg-[#DCF4E6] border border-[#CBEFD9] text-[#128C4A] text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {pingingId === m.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    <span>Send {pendingCount > 0 ? `${pendingCount} Open Job(s)` : 'Work Alert'} on WhatsApp</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-dashed border-[#DEDCD4] rounded-2xl p-12 text-center space-y-3">
          <Users className="w-8 h-8 mx-auto text-[#CFCBC0]" />
          <div className="text-sm font-semibold text-[#171614]">No team members yet</div>
          <p className="text-xs text-[#7D7A72] max-w-md mx-auto">
            Add your Sales, Support, or Delivery staff to organize jobs and dispatch instant WhatsApp assignments.
          </p>
          <button
            type="button"
            onClick={openAddMember}
            className="px-4 py-2 rounded-xl bg-[#171614] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add First Member
          </button>
        </div>
      )}

      {/* Add / Edit Member Modal */}
      {showMemberModal && (
        <div
          onClick={() => setShowMemberModal(false)}
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveMember}
            className="w-full max-w-md bg-white border border-[#DEDCD4] rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-[#171614]">
                {memberForm.id ? 'Edit Team Member' : 'Add Team Member'}
              </h4>
              <button type="button" onClick={() => setShowMemberModal(false)} className="text-[#8E8B82] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11.5px] font-medium text-[#66635B] mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={memberForm.name}
                  onChange={(e) => setMemberForm({ ...memberForm, name: e.target.value })}
                  placeholder="Arjun Nair"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#FAF9F6] border border-[#DEDCD4] text-xs outline-none focus:border-[#171614] focus:bg-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11.5px] font-medium text-[#66635B] mb-1">WhatsApp Phone *</label>
                  <input
                    type="text"
                    required
                    value={memberForm.phone}
                    onChange={(e) => setMemberForm({ ...memberForm, phone: e.target.value })}
                    placeholder="+91 98765 43210"
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#DEDCD4] text-xs font-mono outline-none focus:border-[#171614] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11.5px] font-medium text-[#66635B] mb-1">Department</label>
                  <select
                    value={memberForm.role}
                    onChange={(e) => setMemberForm({ ...memberForm, role: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#DEDCD4] text-xs outline-none"
                  >
                    {ROLES.filter((r) => r !== 'All').map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[11.5px] font-medium text-[#66635B] mb-1">Primary Responsibility</label>
                <input
                  type="text"
                  value={memberForm.assignedWork}
                  onChange={(e) => setMemberForm({ ...memberForm, assignedWork: e.target.value })}
                  placeholder="e.g. Handle VIP leads & order dispatch"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#FAF9F6] border border-[#DEDCD4] text-xs outline-none focus:border-[#171614] focus:bg-white"
                />
              </div>
            </div>

            {errorMsg && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={savingMember}
              className="w-full py-2.5 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {savingMember ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              <span>{savingMember ? 'Saving...' : memberForm.id ? 'Update Member' : 'Add Member'}</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
