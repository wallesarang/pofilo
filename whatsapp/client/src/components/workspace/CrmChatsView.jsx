import React, { useState } from 'react';
import {
  MessageSquare,
  Package,
  Store,
  Plus,
  Send,
  Trash2,
  Search,
  UserPlus,
  Check,
  Loader2,
  Image as ImageIcon,
  X,
  UserCheck,
  Bot,
  PauseCircle,
  PlayCircle
} from 'lucide-react';
import {
  saveWorkspaceProduct,
  deleteWorkspaceProduct,
  upsertWorkspaceContact,
  deleteWorkspaceContact,
  sendCrmReply,
  saveWorkspaceProfile,
  safeHttpUrl
} from '../../lib/workspaceApi';
import ImageUploaderField from './ImageUploaderField';

const BUSINESS_TYPES = [
  'Retail & D2C',
  'Clothing & Boutique',
  'Restaurant & Cafe',
  'Salon & Clinic',
  'Electronics & Repair',
  'Services & Agency',
  'Education & Coaching'
];

const CONTACT_TAGS = ['Lead', 'VIP', 'Order', 'Support'];

export default function CrmChatsView({
  user,
  workspace,
  setWorkspace,
  activeApiKey,
  isPro = false,
  onOpenUpgrade,
  showToast
}) {
  const userId = user?.id || user?.email;
  const contacts = workspace?.crm?.contacts || [];
  const products = workspace?.crm?.products || [];
  const team = workspace?.team || [];

  const [section, setSection] = useState('chats'); // 'chats' | 'catalog' | 'business'
  const [selectedContactId, setSelectedContactId] = useState(contacts[0]?.id || null);
  const [search, setSearch] = useState('');
  const [tagFilter, setTagFilter] = useState('All');

  // Add contact modal/inline
  const [showAddContact, setShowAddContact] = useState(false);
  const [newContact, setNewContact] = useState({ name: '', phone: '', tag: 'Lead', notes: '', optedIn: true });

  // Reply box
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  // Add product form
  const [prodForm, setProdForm] = useState({
    name: '',
    price: '',
    category: '',
    keyword: '',
    description: '',
    imageUrl: '',
    stockQty: '',
    inStock: true
  });

  // Business profile form
  const [bizForm, setBizForm] = useState(() => ({
    businessName: workspace?.profile?.businessName || 'My Business',
    businessType: workspace?.profile?.businessType || 'Retail & D2C',
    welcomeEnabled: Boolean(workspace?.profile?.welcomeEnabled),
    welcomeMessage: workspace?.profile?.welcomeMessage || '',
    dailySafeCap: workspace?.profile?.dailySafeCap || 200
  }));
  const [savingBiz, setSavingBiz] = useState(false);

  const filteredContacts = contacts.filter((c) => {
    if (tagFilter !== 'All' && c.tag !== tagFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (c.name || '').toLowerCase().includes(q) || (c.phone || '').toLowerCase().includes(q);
  });

  const activeContact = contacts.find((c) => c.id === selectedContactId) || filteredContacts[0] || null;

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
    if (showToast) showToast('Customer saved to CRM');
  };

  const handleUpdateContactField = async (patch) => {
    if (!activeContact) return;
    const { workspace: nextWs } = await upsertWorkspaceContact(userId, workspace, {
      ...activeContact,
      ...patch
    });
    setWorkspace(nextWs);
    if (showToast) showToast('Customer updated');
  };

  const handleDeleteContact = async (id) => {
    if (!confirm('Remove this customer from CRM?')) return;
    const nextWs = await deleteWorkspaceContact(userId, workspace, id);
    setWorkspace(nextWs);
    if (selectedContactId === id) setSelectedContactId(null);
    if (showToast) showToast('Contact deleted');
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!activeContact || !replyText.trim()) return;
    setSendingReply(true);
    const res = await sendCrmReply(userId, workspace, activeContact, replyText.trim(), activeApiKey);
    setSendingReply(false);
    if (res.success) {
      setWorkspace(res.workspace);
      setReplyText('');
      if (showToast) showToast(`Sent to ${activeContact.name}`);
    } else if (showToast) {
      showToast(res.error || 'Could not send reply');
    }
  };

  const insertProductIntoReply = (p) => {
    const snippet = `*${p.name}* — ${p.price}${p.description ? `\n${p.description}` : ''}${p.imageUrl ? `\n${p.imageUrl}` : ''}`;
    setReplyText((prev) => (prev ? `${prev}\n\n${snippet}` : snippet));
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    if (!prodForm.name.trim() || !prodForm.price.trim()) return;
    const hasQty = prodForm.stockQty !== '' && prodForm.stockQty !== null && prodForm.stockQty !== undefined;
    const parsedQty = hasQty ? Math.max(0, parseInt(prodForm.stockQty, 10) || 0) : undefined;
    const nextWs = await saveWorkspaceProduct(userId, workspace, {
      ...prodForm,
      name: prodForm.name.trim(),
      price: prodForm.price.trim(),
      imageUrl: safeHttpUrl(prodForm.imageUrl),
      keyword: prodForm.keyword.trim() || prodForm.name.trim().toLowerCase().split(' ')[0],
      ...(parsedQty !== undefined ? { stockQty: parsedQty, inStock: parsedQty > 0 } : { inStock: true })
    });
    setWorkspace(nextWs);
    setProdForm({ name: '', price: '', category: '', keyword: '', description: '', imageUrl: '', stockQty: '', inStock: true });
    if (showToast) showToast('Product added to catalog');
  };

  const handleDeleteProduct = async (id) => {
    const nextWs = await deleteWorkspaceProduct(userId, workspace, id);
    setWorkspace(nextWs);
    if (showToast) showToast('Product removed');
  };

  const handleSaveBusiness = async (e) => {
    e.preventDefault();
    setSavingBiz(true);
    const nextWs = await saveWorkspaceProfile(userId, workspace, bizForm);
    setWorkspace(nextWs);
    setSavingBiz(false);
    if (showToast) showToast('Business profile saved');
  };

  return (
    <div className="space-y-5">
      {/* Header & Clean Sub-Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold tracking-tight text-[#171614]">
            CRM Chats &amp; Catalog
          </h3>
          <p className="text-[13px] text-[#7D7A72]">
            Manage customer chats, product photos &amp; prices, and business auto-replies in one place.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-[#F3F2EE] border border-[#EAE8E1] self-start">
          {[
            { id: 'chats', label: `Chats (${contacts.length})`, icon: MessageSquare },
            { id: 'catalog', label: `Products (${products.length})`, icon: Package },
            { id: 'business', label: 'Business Setup', icon: Store }
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setSection(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  section === tab.id
                    ? 'bg-white text-[#171614] shadow-2xs'
                    : 'text-[#66635B] hover:text-[#171614]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* SECTION 1: CUSTOMER CHATS */}
      {section === 'chats' && (
        <div className="rounded-2xl bg-white border border-[#EAE8E1] overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[540px]">
          {/* Left Contact List */}
          <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[#EAE8E1] flex flex-col">
            <div className="p-3.5 border-b border-[#F0EFEA] space-y-2.5">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-[#9A968C] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search customer..."
                    className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none focus:border-[#171614] focus:bg-white"
                  />
                </div>
                <button
                  onClick={() => setShowAddContact((v) => !v)}
                  className="p-2 rounded-xl bg-[#171614] hover:bg-[#2B2A27] text-white cursor-pointer shrink-0"
                  title="Add customer"
                >
                  <UserPlus className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                {['All', ...CONTACT_TAGS].map((tag) => (
                  <button
                    key={tag}
                    onClick={() => setTagFilter(tag)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer shrink-0 ${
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

            {showAddContact && (
              <form onSubmit={handleAddContact} className="p-3.5 bg-[#FAF9F6] border-b border-[#EAE8E1] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#171614]">New customer</span>
                  <button type="button" onClick={() => setShowAddContact(false)} className="text-[#7D7A72] cursor-pointer">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="Customer name"
                  value={newContact.name}
                  onChange={(e) => setNewContact({ ...newContact, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-[#EAE8E1] text-xs outline-none"
                />
                <input
                  type="text"
                  required
                  placeholder="+91 98765 43210"
                  value={newContact.phone}
                  onChange={(e) => setNewContact({ ...newContact, phone: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-[#EAE8E1] text-xs font-mono outline-none"
                />
                <div className="flex items-center justify-between gap-2">
                  <select
                    value={newContact.tag}
                    onChange={(e) => setNewContact({ ...newContact, tag: e.target.value })}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-[#EAE8E1] text-xs outline-none"
                  >
                    {CONTACT_TAGS.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 rounded-lg bg-[#128C4A] text-white text-xs font-medium cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              </form>
            )}

            <div className="flex-1 overflow-y-auto divide-y divide-[#F3F2EE]">
              {filteredContacts.map((ct) => {
                const isSelected = activeContact?.id === ct.id;
                return (
                  <button
                    key={ct.id}
                    onClick={() => setSelectedContactId(ct.id)}
                    className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                      isSelected ? 'bg-[#FAF9F6]' : 'hover:bg-[#FCFBF9]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13.5px] font-semibold text-[#171614] truncate">
                        {ct.name}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {ct.handoverActive && (
                          <span className="text-[9.5px] font-semibold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                            Human
                          </span>
                        )}
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#F3F2EE] text-[#66635B]">
                          {ct.tag || 'Lead'}
                        </span>
                      </div>
                    </div>
                    <div className="text-[11.5px] font-mono text-[#9A968C] mt-0.5">
                      {ct.phone}
                    </div>
                    {ct.lastMessage && (
                      <p className="text-[12px] text-[#66635B] truncate mt-1">
                        {ct.lastMessage}
                      </p>
                    )}
                  </button>
                );
              })}

              {filteredContacts.length === 0 && (
                <div className="p-8 text-center space-y-2">
                  <p className="text-xs font-medium text-[#171614]">No customer chats yet</p>
                  <p className="text-[11.5px] text-[#7D7A72]">
                    Incoming WhatsApp messages appear here automatically, or click + to add a customer.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Right Active Chat & Customer Details */}
          <div className="lg:col-span-8 flex flex-col bg-[#FCFBF9]">
            {activeContact ? (
              <>
                {/* Chat Top Bar */}
                <div className="px-5 py-3.5 bg-white border-b border-[#EAE8E1] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[15px] font-semibold text-[#171614]">
                        {activeContact.name}
                      </span>
                      {activeContact.unsubscribed ? (
                        <span className="text-[10.5px] px-2 py-0.5 rounded-full bg-[#FEF3F2] text-[#B42318]">
                          Unsubscribed (STOP)
                        </span>
                      ) : activeContact.optedIn ? (
                        <span className="text-[10.5px] px-2 py-0.5 rounded-full bg-[#EDF9F2] text-[#128C4A]">
                          Opted-in
                        </span>
                      ) : null}
                    </div>
                    <div className="text-xs font-mono text-[#7D7A72]">{activeContact.phone}</div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Human Takeover / Pause Auto-Reply Toggle */}
                    <button
                      type="button"
                      onClick={() => handleUpdateContactField({ handoverActive: !activeContact.handoverActive })}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                        activeContact.handoverActive
                          ? 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900'
                          : 'bg-[#FAF9F6] hover:bg-[#171614] border-[#DEDCD4] text-[#171614] hover:text-white'
                      }`}
                      title={
                        activeContact.handoverActive
                          ? 'Auto-replies are paused. Click to resume bot & AI replies.'
                          : 'Pause all automated & AI replies for this chat and take over manually.'
                      }
                    >
                      {activeContact.handoverActive ? (
                        <>
                          <PlayCircle className="w-3.5 h-3.5 text-amber-700" />
                          <span>Resume Auto-Reply</span>
                        </>
                      ) : (
                        <>
                          <PauseCircle className="w-3.5 h-3.5" />
                          <span>Take Over (Pause Bot)</span>
                        </>
                      )}
                    </button>

                    <select
                      value={activeContact.tag || 'Lead'}
                      onChange={(e) => handleUpdateContactField({ tag: e.target.value })}
                      className="px-2.5 py-1.5 rounded-lg bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none"
                    >
                      {CONTACT_TAGS.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>

                    {team.length > 0 && (
                      <select
                        value={activeContact.assignedTo || ''}
                        onChange={(e) => handleUpdateContactField({ assignedTo: e.target.value })}
                        className="px-2.5 py-1.5 rounded-lg bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none"
                      >
                        <option value="">Unassigned</option>
                        {team.map((m) => <option key={m.id} value={m.name}>{m.name} ({m.role})</option>)}
                      </select>
                    )}

                    <button
                      onClick={() => handleDeleteContact(activeContact.id)}
                      className="p-1.5 rounded-lg text-[#9A968C] hover:text-[#B42318] hover:bg-[#FEF3F2] cursor-pointer"
                      title="Delete customer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Human Takeover Active Banner */}
                {activeContact.handoverActive && (
                  <div className="px-5 py-2.5 bg-amber-50 border-b border-amber-200 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs text-amber-900">
                      <UserCheck className="w-4 h-4 text-amber-700 shrink-0" />
                      <span>
                        <strong>Human control active</strong> — all bot &amp; AI auto-replies are paused for this customer.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleUpdateContactField({ handoverActive: false })}
                      className="px-2.5 py-1 rounded-lg bg-white hover:bg-amber-100 border border-amber-300 text-[11px] font-semibold text-amber-900 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <Bot className="w-3 h-3" />
                      <span>Resume Bot</span>
                    </button>
                  </div>
                )}

                {/* Saved Automation Answers / Booking Notes Banner */}
                {activeContact.notes && (
                  <div className="px-5 py-2.5 bg-[#EDF9F2]/60 border-b border-[#CBEFD9] flex items-start justify-between gap-3">
                    <div className="text-xs text-[#171614] whitespace-pre-wrap leading-relaxed">
                      <span className="font-semibold text-[#128C4A] block text-[10.5px] font-mono uppercase mb-0.5">
                        Recorded Details &amp; Bookings
                      </span>
                      {activeContact.notes}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleUpdateContactField({ notes: '' })}
                      className="text-[11px] text-[#7D7A72] hover:text-[#171614] shrink-0 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                )}

                {/* Messages Thread */}
                <div className="flex-1 p-5 space-y-3 overflow-y-auto max-h-[340px]">
                  {(activeContact.messages || []).length === 0 ? (
                    <div className="h-full flex items-center justify-center text-center py-12">
                      <p className="text-xs text-[#7D7A72]">
                        No messages in this thread yet. Send a WhatsApp reply below.
                      </p>
                    </div>
                  ) : (
                    (activeContact.messages || []).map((m) => {
                      const isIn = m.direction === 'in';
                      return (
                        <div key={m.id} className={`flex ${isIn ? 'justify-start' : 'justify-end'}`}>
                          <div className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-[13px] whitespace-pre-wrap border ${
                            isIn
                              ? 'bg-white border-[#EAE8E1] text-[#171614] rounded-tl-sm'
                              : 'bg-[#EDF9F2] border-[#CBEFD9] text-[#171614] rounded-tr-sm'
                          }`}>
                            {m.direction === 'auto' && (
                              <div className="text-[10px] font-mono uppercase text-[#128C4A] mb-1">
                                Auto-reply
                              </div>
                            )}
                            <div>{m.text}</div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Quick Product Insert Bar */}
                {products.length > 0 && (
                  <div className="px-4 py-2 bg-white border-t border-[#F0EFEA] flex items-center gap-1.5 overflow-x-auto">
                    <span className="text-[11px] text-[#9A968C] shrink-0">Insert product:</span>
                    {products.slice(0, 6).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => insertProductIntoReply(p)}
                        className="text-[11px] px-2.5 py-1 rounded-lg bg-[#FAF9F6] hover:bg-[#EDF9F2] border border-[#EAE8E1] text-[#171614] shrink-0 cursor-pointer"
                      >
                        {p.name} · {p.price}
                      </button>
                    ))}
                  </div>
                )}

                {/* Reply Composer */}
                <form onSubmit={handleSendReply} className="p-3.5 bg-white border-t border-[#EAE8E1] flex items-center gap-2.5">
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={`Reply to ${activeContact.name} on WhatsApp...`}
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-[13px] outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sendingReply || !replyText.trim()}
                    className="px-4 py-2.5 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {sendingReply ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    <span>Send</span>
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-10 text-center space-y-2">
                <MessageSquare className="w-7 h-7 text-[#C4C1B8]" />
                <p className="text-sm font-medium text-[#171614]">Select or add a customer chat</p>
                <p className="text-xs text-[#7D7A72] max-w-xs">
                  Reply directly on WhatsApp, insert product prices with 1 click, and assign chats to your team.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 2: PRODUCT CATALOG */}
      {section === 'catalog' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveProduct}
            className="lg:col-span-5 rounded-2xl bg-white border border-[#EAE8E1] p-5 space-y-3.5"
          >
            <div>
              <h4 className="text-[15px] font-semibold text-[#171614]">Add a product</h4>
              <p className="text-xs text-[#7D7A72] mt-0.5">
                When a customer types the keyword, Whape auto-replies with the price &amp; photo link.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11.5px] font-medium text-[#66635B] mb-1">Product name</label>
                <input
                  type="text"
                  required
                  value={prodForm.name}
                  onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                  placeholder="Olive Linen Shirt"
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none focus:border-[#171614] focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-[11.5px] font-medium text-[#66635B] mb-1">Price</label>
                <input
                  type="text"
                  required
                  value={prodForm.price}
                  onChange={(e) => setProdForm({ ...prodForm, price: e.target.value })}
                  placeholder="₹1,499"
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none focus:border-[#171614] focus:bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11.5px] font-medium text-[#66635B] mb-1">Auto-reply keyword</label>
                <input
                  type="text"
                  value={prodForm.keyword}
                  onChange={(e) => setProdForm({ ...prodForm, keyword: e.target.value })}
                  placeholder="shirt"
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs font-mono outline-none focus:border-[#171614] focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-[11.5px] font-medium text-[#66635B] mb-1">Category</label>
                <input
                  type="text"
                  value={prodForm.category}
                  onChange={(e) => setProdForm({ ...prodForm, category: e.target.value })}
                  placeholder="Shirts"
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none focus:border-[#171614] focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-[11.5px] font-medium text-[#66635B] mb-1">Stock qty</label>
                <input
                  type="number"
                  min={0}
                  value={prodForm.stockQty}
                  onChange={(e) => setProdForm({ ...prodForm, stockQty: e.target.value })}
                  placeholder="e.g. 5"
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs font-mono outline-none focus:border-[#171614] focus:bg-white"
                />
              </div>
            </div>

            <ImageUploaderField
              label="Product Photo (URL or Upload)"
              value={prodForm.imageUrl}
              onChange={(val) => setProdForm({ ...prodForm, imageUrl: val })}
              isPro={isPro}
              onOpenUpgrade={onOpenUpgrade}
              placeholder="https://example.com/product.jpg"
              syncToSheet={true}
              sheetContext={prodForm.name || 'Catalog Product'}
              showToast={showToast}
            />

            <div>
              <label className="block text-[11.5px] font-medium text-[#66635B] mb-1">Short description</label>
              <textarea
                rows={2}
                value={prodForm.description}
                onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
                placeholder="Available in S, M, L, XL. Same-day dispatch."
                className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none resize-none focus:border-[#171614] focus:bg-white"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#171614] hover:bg-[#2B2A27] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Save to catalog</span>
            </button>
          </form>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {products.map((p) => (
              <div key={p.id} className="rounded-2xl bg-white border border-[#EAE8E1] p-4 flex flex-col justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-14 h-14 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] overflow-hidden flex items-center justify-center shrink-0">
                    {safeHttpUrl(p.imageUrl) ? (
                      <img src={safeHttpUrl(p.imageUrl)} alt={p.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <ImageIcon className="w-5 h-5 text-[#B0AEA8]" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="text-[14px] font-semibold text-[#171614] truncate">{p.name}</div>
                      {typeof p.stockQty === 'number' && p.stockQty > 0 && p.stockQty < 10 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-50 border border-orange-200 text-orange-700 text-[10.5px] font-semibold">
                          <svg
                            viewBox="0 0 24 24"
                            className="w-3.5 h-3.5 animate-flame shrink-0"
                            fill="none"
                            aria-hidden="true"
                          >
                            <path
                              d="M12.5 2.5C12.5 2.5 17 6.2 17 11.2C17 14.4 14.9 16.9 12 17.5C12.9 16.3 13.2 14.8 12.6 13.4C12 12 10.6 11.2 10.6 11.2C10.6 11.2 10.7 13.1 9.5 14.4C8.8 15.2 8.4 16.2 8.6 17.2C6.8 16 5.8 13.9 5.8 11.6C5.8 8.3 8.1 5.9 9.7 4.4C9.5 6.1 10.3 7.5 11.3 8.1C11.1 5.8 11.7 3.9 12.5 2.5Z"
                              fill="#F97316"
                            />
                            <path
                              d="M12 10.2C12 10.2 14.5 12.3 14.5 15.1C14.5 17.2 13.1 19 11.2 19.6C10.1 19.9 8.9 19.6 8.1 18.8C7.4 18 7.2 16.8 7.6 15.7C8 14.6 9.1 13.7 9.6 12.6C9.9 13.6 10.6 14.3 11.3 14.5C11.1 12.9 11.4 11.3 12 10.2Z"
                              fill="#FACC15"
                            />
                          </svg>
                          <span>Limited Stock · {p.stockQty} left</span>
                        </span>
                      )}
                      {typeof p.stockQty === 'number' && p.stockQty === 0 && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-red-50 border border-red-200 text-red-700 text-[10.5px] font-semibold">
                          Out of Stock
                        </span>
                      )}
                      {typeof p.stockQty === 'number' && p.stockQty >= 10 && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#EDF9F2] border border-[#CBEFD9] text-[#128C4A] text-[10.5px] font-medium">
                          In Stock ({p.stockQty})
                        </span>
                      )}
                    </div>
                    <div className="text-[13px] font-semibold text-[#128C4A] mt-0.5">{p.price}</div>
                    {p.description && <p className="text-[11.5px] text-[#7D7A72] line-clamp-2 mt-1">{p.description}</p>}
                  </div>
                </div>
                <div className="pt-2.5 border-t border-[#F3F2EE] flex items-center justify-between">
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#FAF9F6] border border-[#EAE8E1] text-[#66635B]">
                    keyword: {p.keyword || '—'}
                  </span>
                  <button
                    onClick={() => handleDeleteProduct(p.id)}
                    className="p-1.5 text-[#9A968C] hover:text-[#B42318] rounded-lg hover:bg-[#FEF3F2] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}

            {products.length === 0 && (
              <div className="sm:col-span-2 rounded-2xl bg-white border border-dashed border-[#DDDAD2] p-10 text-center space-y-1.5">
                <Package className="w-6 h-6 text-[#C4C1B8] mx-auto" />
                <p className="text-sm font-medium text-[#171614]">No products added yet</p>
                <p className="text-xs text-[#7D7A72]">Add items on the left so Whape can auto-reply with prices &amp; photos.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 3: BUSINESS SETUP */}
      {section === 'business' && (
        <form onSubmit={handleSaveBusiness} className="max-w-2xl rounded-2xl bg-white border border-[#EAE8E1] p-6 space-y-5">
          <div>
            <h4 className="text-[15px] font-semibold text-[#171614]">Business profile</h4>
            <p className="text-xs text-[#7D7A72] mt-0.5">
              Used for welcome greetings, catalog replies, and safe daily messaging limits.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">Business name</label>
              <input
                type="text"
                value={bizForm.businessName}
                onChange={(e) => setBizForm({ ...bizForm, businessName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-[13.5px] outline-none focus:border-[#171614] focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">Business type</label>
              <select
                value={bizForm.businessType}
                onChange={(e) => setBizForm({ ...bizForm, businessType: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-[13.5px] outline-none focus:border-[#171614] focus:bg-white"
              >
                {BUSINESS_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="flex items-center gap-2 text-xs font-medium text-[#171614] mb-2 cursor-pointer">
              <input
                type="checkbox"
                checked={bizForm.welcomeEnabled}
                onChange={(e) => setBizForm({ ...bizForm, welcomeEnabled: e.target.checked })}
                className="accent-[#128C4A] w-4 h-4"
              />
              <span>Auto-send welcome message to new customers</span>
            </label>
            <textarea
              rows={3}
              value={bizForm.welcomeMessage}
              onChange={(e) => setBizForm({ ...bizForm, welcomeMessage: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-[13px] outline-none resize-none focus:border-[#171614] focus:bg-white"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#66635B]">Daily broadcast cap:</span>
              <input
                type="number"
                min={10}
                max={5000}
                value={bizForm.dailySafeCap}
                onChange={(e) => setBizForm({ ...bizForm, dailySafeCap: Number(e.target.value) || 200 })}
                className="w-24 px-2.5 py-1.5 rounded-lg bg-[#FAF9F6] border border-[#EAE8E1] text-xs font-mono outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={savingBiz}
              className="px-4 py-2.5 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{savingBiz ? 'Saving...' : 'Save profile'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
