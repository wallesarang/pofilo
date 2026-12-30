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
  PlayCircle
} from 'lucide-react';
import {
  upsertWorkspaceContact,
  deleteWorkspaceContact,
  sendCrmReply,
  requestCrmAiReply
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

  const handleUpdateContactField = async (patch) => {
    if (!activeContact) return;
    const { workspace: nextWs } = await upsertWorkspaceContact(userId, workspace, {
      ...activeContact,
      ...patch
    });
    setWorkspace(nextWs);
    if (showToast) showToast('Contact updated');
  };

  const handleDeleteContact = async (id) => {
    if (!confirm('Remove this chat from CRM?')) return;
    const nextWs = await deleteWorkspaceContact(userId, workspace, id);
    setWorkspace(nextWs);
    if (selectedContactId === id) setSelectedContactId(null);
    if (showToast) showToast('Chat deleted');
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

  // Wapp AI reads full chat context and either drafts or auto-sends reply directly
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
    <div className="rounded-2xl bg-white border border-[#EAE8E1] overflow-hidden grid grid-cols-1 lg:grid-cols-12 h-[calc(100vh-2rem)] min-h-[580px]">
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

        {/* Contacts List */}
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
                className={`px-3.5 py-3 cursor-pointer transition-colors ${
                  isSel ? 'bg-[#EDF9F2]/70' : 'hover:bg-[#FAF9F6]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-[#171614] text-white text-xs font-bold flex items-center justify-center shrink-0 uppercase">
                      {dName[0] || 'C'}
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
              No chats yet. Incoming WhatsApp &amp; Telegram conversations appear here live.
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
                  </div>
                  <div className="text-[11px] font-mono text-[#7D7A72] truncate">
                    {cleanPhoneSubtitle(activeContact)}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {/* Human Takeover / Bot Auto-Reply Toggle */}
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateContactField({ handoverActive: !activeContact.handoverActive })
                  }
                  className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    activeContact.handoverActive
                      ? 'bg-amber-50 border-amber-200 text-amber-800'
                      : 'bg-[#EDF9F2] border-[#CBEFD9] text-[#128C4A]'
                  }`}
                  title={
                    activeContact.handoverActive
                      ? 'Human Takeover active — click to resume Bot & Wapp AI'
                      : 'Bot & Wapp AI Auto-Reply ON — click to pause for human takeover'
                  }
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
                  onChange={(e) => handleUpdateContactField({ tag: e.target.value })}
                  className="px-2.5 py-1.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-[11px] font-medium text-[#171614] outline-none cursor-pointer"
                >
                  {CONTACT_TAGS.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => handleDeleteContact(activeContact.id)}
                  className="p-1.5 rounded-lg text-[#9A968C] hover:text-red-600 hover:bg-red-50 cursor-pointer"
                  title="Delete chat"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Messages Thread */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {activeMessages.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-[#8E8B82]">
                  No messages yet. Start the conversation below.
                </div>
              ) : (
                activeMessages.map((m) => {
                  const isOut = m.direction === 'out' || m.direction === 'auto';
                  return (
                    <div key={m.id} className={`flex ${isOut ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-[13px] leading-relaxed whitespace-pre-wrap shadow-2xs ${
                          isOut
                            ? 'bg-[#171614] text-white rounded-br-sm'
                            : 'bg-white border border-[#EAE8E1] text-[#171614] rounded-bl-sm'
                        }`}
                      >
                        {m.direction === 'auto' && (
                          <div className="text-[9.5px] font-mono uppercase text-[#25D366] mb-1 inline-flex items-center gap-1">
                            <Bot className="w-3 h-3" /> Wapp AI
                          </div>
                        )}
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
                  title="Wapp AI reads chat context & immediately replies to pending message (or sends polite closing)"
                >
                  {aiSending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>{aiSending ? 'Wapp AI Replying...' : hasPendingCustomerMsg ? 'AI Auto-Reply Pending' : 'Wapp AI Reply'}</span>
                </button>

                <button
                  type="button"
                  disabled={aiBusy || aiSending}
                  onClick={() => handleAiReply(false)}
                  className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-[#EDF9F2] border border-[#DEDCD4] hover:border-[#CBEFD9] text-[11.5px] font-medium text-[#171614] inline-flex items-center gap-1.5 cursor-pointer"
                  title="Generate draft reply in composer to edit before sending"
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

            {/* Reply Composer */}
            <form onSubmit={handleSendReply} className="p-3 bg-white border-t border-[#EAE8E1] flex items-center gap-2 shrink-0">
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={`Reply to ${safeContactDisplayName(activeContact)}...`}
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-[13px] outline-none"
              />
              <button
                type="submit"
                disabled={sendingReply || !replyText.trim()}
                className="px-4 py-2.5 rounded-xl bg-[#171614] hover:bg-[#2B2A27] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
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
            <p className="text-[11.5px]">All WhatsApp &amp; Telegram chats appear here in real time.</p>
          </div>
        )}
      </div>
    </div>
  );
}
