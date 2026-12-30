import React, { useState, useRef, useEffect } from 'react';
import {
  MessageSquare,
  Send,
  Trash2,
  Search,
  UserPlus,
  Loader2,
  X,
  Bot,
  Sparkles,
  PauseCircle,
  PlayCircle,
  Zap,
  Ghost,
  Bookmark,
  Undo2
} from 'lucide-react';
import {
  upsertWorkspaceContact,
  deleteWorkspaceContact,
  sendCrmReply,
  requestCrmAiReply,
  saveCrmItem
} from '../../lib/workspaceApi';

const CONTACT_TAGS = ['Lead', 'VIP', 'Order', 'Support'];

function safeContactDisplayName(c) {
  const raw = String(c?.name || '').trim();
  const stripped = raw.replace(/[.\-_~•·\s]/g, '');
  if (stripped.length > 0 && !raw.endsWith('@lid')) {
    return raw;
  }
  const phone = String(c?.phone || '').trim();
  if (phone && !phone.endsWith('@lid')) {
    return phone;
  }
  const cid = String(c?.id || c?.chatJid || '').replace(/[^a-zA-Z0-9]/g, '');
  return `Contact #${cid.slice(-4) || '0000'}`;
}

function shortUniqueId(c) {
  const raw = String(c?.id || c?.chatJid || c?.phone || '').replace(/[^a-zA-Z0-9]/g, '');
  return raw ? `ID-${raw.slice(-6).toUpperCase()}` : 'ID-NEW';
}

function cleanPhoneSubtitle(c) {
  if (String(c?.chatJid || '').startsWith('tg:')) {
    return `Telegram · ${c.phone || String(c.chatJid).replace('tg:', '')}`;
  }
  const p = String(c?.phone || '').trim();
  if (!p || p.endsWith('@lid')) return shortUniqueId(c);
  return p;
}

export default function CrmChatsView({
  user,
  workspace,
  setWorkspace,
  activeApiKey,
  showToast
}) {
  const userId = user?.id || user?.email;
  const contacts = workspace?.crm?.contacts || [];
  const products = workspace?.crm?.products || [];

  const [selectedContactId, setSelectedContactId] = useState(contacts[0]?.id || null);
  const [search, setSearch] = useState('');
  const [tagFilter, setTagFilter] = useState('All');

  // Add contact inline
  const [showAddContact, setShowAddContact] = useState(false);
  const [newContact, setNewContact] = useState({ name: '', phone: '', tag: 'Lead', notes: '', optedIn: true });

  // Composer + Wapp AI Reply
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiSending, setAiSending] = useState(false);

  // Right-click Context Menu (Ghost Mode, Delete, Undo, Save)
  const [ctxMenu, setCtxMenu] = useState(null); // { x, y, kind: 'contact' | 'message', contact, message? }
  const [undoStack, setUndoStack] = useState([]); // [{ kind: 'contact' | 'message', contact, prevMessages? }]

  const msgEndRef = useRef(null);

  const filteredContacts = contacts.filter((c) => {
    if (tagFilter !== 'All' && c.tag !== tagFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      safeContactDisplayName(c).toLowerCase().includes(q) ||
      String(c.phone || '').toLowerCase().includes(q) ||
      shortUniqueId(c).toLowerCase().includes(q)
    );
  });

  const activeContact = contacts.find((c) => c.id === selectedContactId) || filteredContacts[0] || null;
  const activeMessages = activeContact?.messages || [];
  const hasPendingCustomerMsg =
    activeMessages.length > 0 && activeMessages[activeMessages.length - 1]?.direction === 'in';

  useEffect(() => {
    msgEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeContact?.id, activeMessages.length]);

  useEffect(() => {
    if (!ctxMenu) return;
    const close = () => setCtxMenu(null);
    window.addEventListener('click', close);
    window.addEventListener('scroll', close, true);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [ctxMenu]);

  const openContextMenu = (e, payload) => {
    e.preventDefault();
    e.stopPropagation();
    const menuW = 200;
    const menuH = 190;
    const x = Math.min(e.clientX, window.innerWidth - menuW - 12);
    const y = Math.min(e.clientY, window.innerHeight - menuH - 12);
    setCtxMenu({ x: Math.max(8, x), y: Math.max(8, y), ...payload });
  };

  const handleAddContact = async (e) => {
    e.preventDefault();
    if (!newContact.phone.trim()) return;
    const { workspace: nextWs, contact } = await upsertWorkspaceContact(userId, workspace, {
      ...newContact,
      name: newContact.name.trim() || newContact.phone.trim()
    });
    setWorkspace(nextWs);
    setSelectedContactId(contact.id);
    setShowAddContact(false);
    setNewContact({ name: '', phone: '', tag: 'Lead', notes: '', optedIn: true });
    if (showToast) showToast('Contact added');
  };

  const handleUpdateContact = async (targetContact, patch, toastMsg) => {
    if (!targetContact) return;
    const { workspace: nextWs } = await upsertWorkspaceContact(userId, workspace, {
      ...targetContact,
      ...patch
    });
    setWorkspace(nextWs);
    if (toastMsg && showToast) showToast(toastMsg);
  };

  const handleToggleGhostMode = async (targetContact) => {
    if (!targetContact) return;
    const nextVal = !targetContact.ghostMode;
    await handleUpdateContact(
      targetContact,
      { ghostMode: nextVal },
      nextVal
        ? `Ghost Mode ON for ${safeContactDisplayName(targetContact)} — read & reply silently`
        : `Ghost Mode OFF for ${safeContactDisplayName(targetContact)}`
    );
  };

  const handleDeleteContact = async (targetContact) => {
    if (!targetContact) return;
    setUndoStack((prev) => [{ kind: 'contact', contact: targetContact }, ...prev.slice(0, 9)]);
    const nextWs = await deleteWorkspaceContact(userId, workspace, targetContact.id);
    setWorkspace(nextWs);
    if (selectedContactId === targetContact.id) setSelectedContactId(null);
    if (showToast) showToast('Chat deleted — right-click → Undo to restore');
  };

  const handleDeleteMessage = async (targetContact, msg) => {
    if (!targetContact || !msg) return;
    const prevMsgs = targetContact.messages || [];
    setUndoStack((prev) => [
      { kind: 'message', contact: targetContact, prevMessages: prevMsgs },
      ...prev.slice(0, 9)
    ]);
    const nextMsgs = prevMsgs.filter((m) => m.id !== msg.id);
    await handleUpdateContact(
      targetContact,
      {
        messages: nextMsgs,
        lastMessage: nextMsgs.length > 0 ? nextMsgs[nextMsgs.length - 1].text : ''
      },
      'Message deleted — right-click → Undo to restore'
    );
  };

  const handleUndo = async () => {
    if (undoStack.length === 0) {
      if (showToast) showToast('Nothing to undo');
      return;
    }
    const [last, ...rest] = undoStack;
    setUndoStack(rest);
    if (last.kind === 'contact' && last.contact) {
      const { workspace: nextWs, contact } = await upsertWorkspaceContact(userId, workspace, last.contact);
      setWorkspace(nextWs);
      if (contact?.id) setSelectedContactId(contact.id);
      if (showToast) showToast(`Restored chat with ${safeContactDisplayName(last.contact)}`);
    } else if (last.kind === 'message' && last.contact && Array.isArray(last.prevMessages)) {
      await handleUpdateContact(
        last.contact,
        {
          messages: last.prevMessages,
          lastMessage: last.prevMessages.length > 0 ? last.prevMessages[last.prevMessages.length - 1].text : ''
        },
        'Message restored'
      );
    }
  };

  const handleSaveWork = async (targetContact, msg = null) => {
    if (!targetContact) return;
    const dName = safeContactDisplayName(targetContact);
    const savedText = msg ? msg.text : targetContact.lastMessage || `Saved chat with ${dName}`;
    const noteLine = `[Saved] ${savedText}`;
    const nextNotes = targetContact.notes ? `${targetContact.notes}\n${noteLine}` : noteLine;
    const nextMessages = msg
      ? (targetContact.messages || []).map((m) => (m.id === msg.id ? { ...m, saved: true } : m))
      : targetContact.messages;

    await handleUpdateContact(
      targetContact,
      { saved: true, notes: nextNotes.slice(-800), ...(msg ? { messages: nextMessages } : {}) },
      null
    );
    await saveCrmItem({ contactName: dName, phone: targetContact.phone || '', text: savedText });
    if (showToast) showToast('Saved to bookmarks & Google Sheet');
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!activeContact || !replyText.trim() || sendingReply) return;
    setSendingReply(true);
    const res = await sendCrmReply(userId, workspace, activeContact, replyText.trim(), activeApiKey);
    setSendingReply(false);
    if (res.success) {
      setWorkspace(res.workspace);
      setReplyText('');
    } else if (showToast) {
      showToast(res.error || 'Could not send message');
    }
  };

  const handleAiReply = async (autoSend = false) => {
    if (!activeContact || aiBusy || aiSending) return;
    if (autoSend) setAiSending(true);
    else setAiBusy(true);

    const res = await requestCrmAiReply(userId, workspace, activeContact, { autoSend });
    setAiBusy(false);
    setAiSending(false);

    if (res.success) {
      if (autoSend) {
        if (res.workspace) setWorkspace(res.workspace);
        if (showToast) showToast(`Wapp AI replied (${res.model || 'AI'})`);
      } else if (res.reply) {
        setReplyText(res.reply);
      }
    } else if (showToast) {
      showToast(res.error || 'Could not generate Wapp AI reply');
    }
  };

  const insertProductIntoReply = (p) => {
    const snippet = `*${p.name}* — ${p.price}${p.description ? `\n${p.description}` : ''}${p.imageUrl ? `\n${p.imageUrl}` : ''}`;
    setReplyText((prev) => (prev ? `${prev}\n\n${snippet}` : snippet));
  };

  return (
    <div className="relative rounded-2xl bg-white border border-[#EAE8E1] overflow-hidden grid grid-cols-1 lg:grid-cols-12 h-[calc(100vh-2rem)] min-h-[580px]">
      {/* LEFT SIDEBAR: CONTACTS & CONVERSATIONS */}
      <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[#EAE8E1] flex flex-col min-h-0">
        <div className="p-3 border-b border-[#F0EFEA] space-y-2.5 shrink-0">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-[#9A968C] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, phone, or ID..."
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none focus:border-[#171614] focus:bg-white"
              />
            </div>
            {undoStack.length > 0 && (
              <button
                type="button"
                onClick={handleUndo}
                className="p-2 rounded-xl bg-[#FAF9F6] hover:bg-[#EDF9F2] border border-[#EAE8E1] text-[#171614] cursor-pointer shrink-0"
                title="Undo last delete"
              >
                <Undo2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowAddContact((v) => !v)}
              className="p-2 rounded-xl bg-[#171614] hover:bg-[#2B2A27] text-white cursor-pointer shrink-0"
              title="New chat contact"
            >
              <UserPlus className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            {['All', ...CONTACT_TAGS].map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setTagFilter(tag)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium shrink-0 cursor-pointer transition-colors ${
                  tagFilter === tag
                    ? 'bg-[#171614] text-white'
                    : 'bg-[#FAF9F6] text-[#66635B] hover:text-[#171614]'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>

        {/* Inline Add Contact */}
        {showAddContact && (
          <form onSubmit={handleAddContact} className="p-3 bg-[#FAF9F6] border-b border-[#EAE8E1] space-y-2 shrink-0">
            <div className="flex items-center justify-between text-xs font-semibold text-[#171614]">
              <span>New contact</span>
              <button type="button" onClick={() => setShowAddContact(false)} className="text-[#8E8B82] cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <input
              type="text"
              value={newContact.name}
              onChange={(e) => setNewContact({ ...newContact, name: e.target.value })}
              placeholder="Name"
              className="w-full px-3 py-1.5 rounded-lg bg-white border border-[#EAE8E1] text-xs outline-none"
            />
            <div className="flex gap-1.5">
              <input
                type="text"
                required
                value={newContact.phone}
                onChange={(e) => setNewContact({ ...newContact, phone: e.target.value })}
                placeholder="+91 98765 43210"
                className="flex-1 px-3 py-1.5 rounded-lg bg-white border border-[#EAE8E1] text-xs font-mono outline-none"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-[#128C4A] text-white text-xs font-semibold cursor-pointer"
              >
                Add
              </button>
            </div>
          </form>
        )}

        {/* Contacts List (Right-click any chat for Ghost Mode / Save / Delete / Undo) */}
        <div className="flex-1 overflow-y-auto divide-y divide-[#F3F2EE]">
          {filteredContacts.map((c) => {
            const isSel = activeContact?.id === c.id;
            const dName = safeContactDisplayName(c);
            const uidBadge = shortUniqueId(c);
            const isTg = String(c.chatJid || '').startsWith('tg:');
            const pendingReply =
              Array.isArray(c.messages) &&
              c.messages.length > 0 &&
              c.messages[c.messages.length - 1]?.direction === 'in';

            return (
              <div
                key={c.id}
                onClick={() => setSelectedContactId(c.id)}
                onContextMenu={(e) => openContextMenu(e, { kind: 'contact', contact: c })}
                className={`px-3.5 py-3 cursor-pointer transition-colors ${
                  isSel ? 'bg-[#EDF9F2]/70' : 'hover:bg-[#FAF9F6]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-[#171614] text-white text-xs font-bold flex items-center justify-center shrink-0 uppercase relative">
                      {dName[0] || 'C'}
                      {c.ghostMode && (
                        <span
                          className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#171614] border border-white flex items-center justify-center"
                          title="Ghost Mode active"
                        >
                          <Ghost className="w-2.5 h-2.5 text-[#25D366]" />
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[13px] font-semibold text-[#171614] truncate">{dName}</span>
                        <span
                          className={`text-[9px] font-mono px-1.5 py-0.2 rounded font-bold shrink-0 ${
                            isTg
                              ? 'bg-sky-50 text-sky-700 border border-sky-200'
                              : 'bg-[#EDF9F2] text-[#128C4A] border border-[#CBEFD9]'
                          }`}
                        >
                          {isTg ? 'TG' : 'WA'}
                        </span>
                        {c.saved && <Bookmark className="w-3 h-3 text-amber-500 fill-amber-400 shrink-0" />}
                      </div>
                      <div className="flex items-center gap-1.5 text-[10.5px] font-mono text-[#8E8B82] truncate">
                        <span>{uidBadge}</span>
                        <span>·</span>
                        <span className="truncate">{cleanPhoneSubtitle(c)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#FAF9F6] border border-[#EAE8E1] text-[#66635B]">
                      {c.tag || 'Lead'}
                    </span>
                    {pendingReply && (
                      <span className="text-[9.5px] font-mono font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.2 rounded">
                        Pending
                      </span>
                    )}
                  </div>
                </div>
                {c.lastMessage && (
                  <p className="text-[11.5px] text-[#7D7A72] truncate mt-1.5 pl-11">{c.lastMessage}</p>
                )}
              </div>
            );
          })}

          {filteredContacts.length === 0 && (
            <div className="p-8 text-center text-xs text-[#8E8B82]">
              No chats yet. Right-click any chat or message for Ghost Mode, Save, Delete &amp; Undo.
            </div>
          )}
        </div>
      </div>

      {/* RIGHT: ACTIVE CONVERSATION STREAM + WAPP AI REPLY */}
      <div className="lg:col-span-8 flex flex-col min-h-0 bg-[#F6F5F1]">
        {activeContact ? (
          <>
            {/* Compact Chat Top Bar */}
            <div className="px-4 py-2.5 bg-white border-b border-[#EAE8E1] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-[#171614] text-white text-xs font-bold flex items-center justify-center shrink-0 uppercase">
                  {safeContactDisplayName(activeContact)[0] || 'C'}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[13.5px] font-semibold text-[#171614] truncate">
                      {safeContactDisplayName(activeContact)}
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#FAF9F6] border border-[#EAE8E1] text-[#66635B]">
                      {shortUniqueId(activeContact)}
                    </span>
                    {activeContact.ghostMode && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-[#171614] text-[#25D366]">
                        <Ghost className="w-3 h-3" /> Ghost
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-mono text-[#7D7A72] truncate">
                    {cleanPhoneSubtitle(activeContact)}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {/* Ghost Mode Quick Toggle */}
                <button
                  type="button"
                  onClick={() => handleToggleGhostMode(activeContact)}
                  className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    activeContact.ghostMode
                      ? 'bg-[#171614] border-[#171614] text-[#25D366]'
                      : 'bg-[#FAF9F6] border-[#EAE8E1] text-[#66635B] hover:text-[#171614]'
                  }`}
                  title="Ghost Mode: read & send silently without seen ticks or typing indicator"
                >
                  <Ghost className="w-3.5 h-3.5" />
                  <span>{activeContact.ghostMode ? 'Ghost On' : 'Ghost'}</span>
                </button>

                {/* Human Takeover / Bot Auto-Reply Toggle */}
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateContact(
                      activeContact,
                      { handoverActive: !activeContact.handoverActive },
                      activeContact.handoverActive ? 'Auto-reply resumed' : 'Human control enabled'
                    )
                  }
                  className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    activeContact.handoverActive
                      ? 'bg-amber-50 border-amber-200 text-amber-800'
                      : 'bg-[#EDF9F2] border-[#CBEFD9] text-[#128C4A]'
                  }`}
                >
                  {activeContact.handoverActive ? (
                    <>
                      <PauseCircle className="w-3.5 h-3.5" />
                      <span>Human Control</span>
                    </>
                  ) : (
                    <>
                      <PlayCircle className="w-3.5 h-3.5" />
                      <span>Auto-AI On</span>
                    </>
                  )}
                </button>

                <select
                  value={activeContact.tag || 'Lead'}
                  onChange={(e) => handleUpdateContact(activeContact, { tag: e.target.value }, 'Tag updated')}
                  className="px-2.5 py-1.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-[11px] font-medium text-[#171614] outline-none cursor-pointer"
                >
                  {CONTACT_TAGS.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => handleDeleteContact(activeContact)}
                  className="p-1.5 rounded-lg text-[#9A968C] hover:text-red-600 hover:bg-red-50 cursor-pointer"
                  title="Delete chat"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Messages Thread (Shows Customer, Manual, Visual Automation & Wapp AI messages!) */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {activeMessages.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-[#8E8B82]">
                  No messages yet. Right-click any message for Ghost Mode, Save, Delete &amp; Undo.
                </div>
              ) : (
                activeMessages.map((m) => {
                  const isOut =
                    m.direction === 'out' ||
                    m.direction === 'auto' ||
                    m.direction === 'ai' ||
                    m.direction === 'automation';
                  const isAutomation = m.direction === 'automation';
                  const isAi = m.direction === 'ai' || m.direction === 'auto';

                  return (
                    <div
                      key={m.id}
                      onContextMenu={(e) =>
                        openContextMenu(e, { kind: 'message', contact: activeContact, message: m })
                      }
                      className={`flex ${isOut ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-[13px] leading-relaxed whitespace-pre-wrap shadow-2xs cursor-context-menu ${
                          isOut
                            ? isAutomation
                              ? 'bg-[#0F5132] text-white rounded-br-sm'
                              : 'bg-[#171614] text-white rounded-br-sm'
                            : 'bg-white border border-[#EAE8E1] text-[#171614] rounded-bl-sm'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          {isAutomation && (
                            <div className="text-[9.5px] font-mono uppercase text-[#86EFAC] mb-1 inline-flex items-center gap-1">
                              <Zap className="w-3 h-3" />
                              <span>Automation{m.source ? ` · ${m.source}` : ''}</span>
                            </div>
                          )}
                          {isAi && (
                            <div className="text-[9.5px] font-mono uppercase text-[#25D366] mb-1 inline-flex items-center gap-1">
                              <Bot className="w-3 h-3" />
                              <span>Wapp AI</span>
                            </div>
                          )}
                          {m.saved && (
                            <span className="inline-flex items-center gap-0.5 text-[9px] font-mono text-amber-400 mb-1">
                              <Bookmark className="w-2.5 h-2.5 fill-amber-400" /> Saved
                            </span>
                          )}
                        </div>
                        <div>{m.text}</div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={msgEndRef} />
            </div>

            {/* Wapp AI Smart Contextual Reply Strip */}
            <div className="px-3.5 py-2 bg-[#FCFBF9] border-t border-[#EAE8E1] flex items-center justify-between gap-2 flex-wrap shrink-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  disabled={aiBusy || aiSending}
                  onClick={() => handleAiReply(true)}
                  className="px-3 py-1.5 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] disabled:opacity-50 text-white text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {aiSending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>{aiSending ? 'Wapp AI Replying...' : hasPendingCustomerMsg ? 'AI Auto-Reply Pending' : 'Wapp AI Reply'}</span>
                </button>

                <button
                  type="button"
                  disabled={aiBusy || aiSending}
                  onClick={() => handleAiReply(false)}
                  className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-[#EDF9F2] border border-[#DEDCD4] hover:border-[#CBEFD9] text-[11.5px] font-medium text-[#171614] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {aiBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin text-[#128C4A]" /> : <Bot className="w-3.5 h-3.5 text-[#128C4A]" />}
                  <span>{aiBusy ? 'Reading chat...' : 'Draft with AI'}</span>
                </button>
              </div>

              {products.length > 0 && (
                <div className="flex items-center gap-1 overflow-x-auto max-w-full">
                  {products.slice(0, 3).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => insertProductIntoReply(p)}
                      className="text-[10.5px] px-2 py-1 rounded-lg bg-white hover:bg-[#EDF9F2] border border-[#EAE8E1] text-[#55524B] shrink-0 cursor-pointer"
                    >
                      + {p.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Reply Composer (100% unobstructed Send button) */}
            <form onSubmit={handleSendReply} className="p-3 bg-white border-t border-[#EAE8E1] flex items-center gap-2 shrink-0">
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={
                  activeContact.ghostMode
                    ? `Silent Ghost reply to ${safeContactDisplayName(activeContact)}...`
                    : `Reply to ${safeContactDisplayName(activeContact)}...`
                }
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-[13px] outline-none"
              />
              <button
                type="submit"
                disabled={sendingReply || !replyText.trim()}
                className="px-4 py-2.5 rounded-xl bg-[#171614] hover:bg-[#2B2A27] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {sendingReply ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                <span>Send</span>
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-[#7D7A72] gap-2">
            <MessageSquare className="w-8 h-8 text-[#CFCBC0]" />
            <p className="text-xs font-medium text-[#171614]">Select a conversation</p>
            <p className="text-[11.5px]">Right-click any chat or message for Ghost Mode, Save, Delete &amp; Undo.</p>
          </div>
        )}
      </div>

      {/* CUSTOM RIGHT-CLICK CONTEXT MENU: GHOST MODE · SAVE · DELETE · UNDO */}
      {ctxMenu && (
        <div
          style={{ left: ctxMenu.x, top: ctxMenu.y }}
          onClick={(e) => e.stopPropagation()}
          className="fixed z-50 w-48 rounded-xl bg-white border border-[#DEDCD4] shadow-xl py-1.5 text-xs text-[#171614]"
        >
          <button
            type="button"
            onClick={() => {
              handleToggleGhostMode(ctxMenu.contact);
              setCtxMenu(null);
            }}
            className="w-full px-3.5 py-2 hover:bg-[#FAF9F6] flex items-center justify-between gap-2 cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 font-medium">
              <Ghost className="w-3.5 h-3.5 text-[#128C4A]" />
              <span>Ghost Mode</span>
            </span>
            <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${ctxMenu.contact?.ghostMode ? 'bg-[#171614] text-[#25D366]' : 'bg-[#F3F2EE] text-[#7D7A72]'}`}>
              {ctxMenu.contact?.ghostMode ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              handleSaveWork(ctxMenu.contact, ctxMenu.message || null);
              setCtxMenu(null);
            }}
            className="w-full px-3.5 py-2 hover:bg-[#FAF9F6] flex items-center gap-2 font-medium cursor-pointer"
          >
            <Bookmark className="w-3.5 h-3.5 text-amber-600" />
            <span>Save {ctxMenu.kind === 'message' ? 'Message' : 'Chat'}</span>
          </button>

          <button
            type="button"
            disabled={undoStack.length === 0}
            onClick={() => {
              handleUndo();
              setCtxMenu(null);
            }}
            className="w-full px-3.5 py-2 hover:bg-[#FAF9F6] disabled:opacity-40 flex items-center justify-between gap-2 font-medium cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Undo2 className="w-3.5 h-3.5 text-[#55524B]" />
              <span>Undo</span>
            </span>
            {undoStack.length > 0 && (
              <span className="text-[10px] font-mono text-[#7D7A72]">{undoStack.length}</span>
            )}
          </button>

          <div className="my-1 border-t border-[#F0EFEA]" />

          <button
            type="button"
            onClick={() => {
              if (ctxMenu.kind === 'message' && ctxMenu.message) {
                handleDeleteMessage(ctxMenu.contact, ctxMenu.message);
              } else {
                handleDeleteContact(ctxMenu.contact);
              }
              setCtxMenu(null);
            }}
            className="w-full px-3.5 py-2 hover:bg-red-50 text-red-600 flex items-center gap-2 font-medium cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete {ctxMenu.kind === 'message' ? 'Message' : 'Chat'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
