'use client';
import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { 
  FiMail, 
  FiPhone, 
  FiSearch, 
  FiTrash2, 
  FiCheckCircle, 
  FiEye, 
  FiSend, 
  FiX, 
  FiRefreshCw, 
  FiExternalLink, 
  FiCopy, 
  FiCheck 
} from "react-icons/fi";
import { IoLogoWhatsapp } from "react-icons/io";

export default function InquiriesAdmin() {
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all'); // 'all' | 'unread' | 'whatsapp' | 'email' | 'sent'
  const [copiedId, setCopiedId] = useState(null);
  const router = useRouter();

  // Email Composer State
  const [composeTo, setComposeTo] = useState(null); // null means closed, string means opened with initial 'to'
  const [emailForm, setEmailForm] = useState({ to: '', subject: '', message: '' });
  const [emailFile, setEmailFile] = useState(null);
  const [sending, setSending] = useState(false);
  const [sendResult, setSendResult] = useState('');

  const load = () => {
    setLoading(true);
    fetch('/api/inquiries')
      .then(async (r) => {
        if (r.status === 401) { router.push('/admin/login'); return null; }
        if (!r.ok) return null;
        try { return await r.json(); } catch { return null; }
      })
      .then((data) => { 
        setInquiries(data || []); 
        setLoading(false); 
      })
      .catch(() => setLoading(false));
  };

  useEffect(load, [router]);

  const toggleRead = async (id, currentReadStatus) => {
    // Optimistic update
    setInquiries(prev => prev.map(inq => inq.id === id ? { ...inq, read: !currentReadStatus } : inq));
    await fetch(`/api/inquiries/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ read: !currentReadStatus }),
    });
  };

  const remove = async (id) => {
    if (!confirm('Delete this inquiry?')) return;
    setInquiries(prev => prev.filter(inq => inq.id !== id));
    await fetch(`/api/inquiries/${id}`, { method: 'DELETE' });
  };

  const openCompose = (to = '', subject = '') => {
    setEmailForm({ to, subject, message: '' });
    setEmailFile(null);
    setSendResult('');
    setComposeTo(to || '');
  };

  const handleCopy = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSendEmail = async (e) => {
    e.preventDefault();
    setSending(true);
    setSendResult('');

    const formData = new FormData();
    formData.append('to', emailForm.to);
    formData.append('subject', emailForm.subject);
    formData.append('message', emailForm.message);
    if (emailFile) {
      formData.append('file', emailFile);
    }

    try {
      const res = await fetch('/api/admin/send-email', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (res.ok) {
        setSendResult('Email sent successfully!');
        setTimeout(() => {
          setComposeTo(null);
          load();
        }, 1500);
      } else {
        setSendResult(`Error: ${data.error}`);
      }
    } catch {
      setSendResult('Network error.');
    }
    setSending(false);
  };

  // Helper to detect inquiry type
  const getContactInfo = (inq) => {
    const raw = (inq.email || '').trim();
    const isSent = inq.name === 'Sent by Sarang' || (inq.message || '').startsWith('SUBJECT:');
    const isEmail = raw.includes('@');
    const digitsOnly = raw.replace(/\D/g, '');
    const isPhone = !isEmail && (digitsOnly.length >= 7 || raw.startsWith('+') || raw.toLowerCase().includes('whatsapp'));

    return {
      raw,
      isSent,
      isEmail,
      isPhone,
      phoneDigits: digitsOnly,
      whatsappUrl: digitsOnly ? `https://wa.me/${digitsOnly}` : null,
    };
  };

  const unreadCount = useMemo(() => inquiries.filter(i => !i.read).length, [inquiries]);

  const filteredInquiries = useMemo(() => {
    return inquiries.filter((inq) => {
      const { raw, isSent, isEmail, isPhone } = getContactInfo(inq);
      const query = search.toLowerCase();
      const matchSearch = 
        !search ||
        (inq.name || '').toLowerCase().includes(query) ||
        raw.toLowerCase().includes(query) ||
        (inq.message || '').toLowerCase().includes(query);

      if (!matchSearch) return false;

      if (filter === 'unread') return !inq.read;
      if (filter === 'whatsapp') return isPhone;
      if (filter === 'email') return isEmail && !isSent;
      if (filter === 'sent') return isSent;

      return true;
    });
  }, [inquiries, search, filter]);

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-white text-2xl font-bold">Inquiries & Leads</h1>
            {unreadCount > 0 && (
              <span className="bg-[#ff6b1a] text-black font-extrabold text-[10px] uppercase tracking-widest px-2.5 py-0.5 rounded-full">
                {unreadCount} unread
              </span>
            )}
          </div>
          <p className="text-white/30 text-sm mt-1">
            {inquiries.length} total message{inquiries.length !== 1 ? 's' : ''} recorded from contact forms & WhatsApp
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            onClick={load}
            disabled={loading}
            className="bg-white/5 border border-white/10 text-white/70 hover:text-white p-2.5 rounded-xl transition-colors disabled:opacity-50"
            title="Refresh Inquiries"
          >
            <FiRefreshCw size={16} className={loading ? "animate-spin" : ""} />
          </button>
          <button
            onClick={() => openCompose('')}
            className="flex-1 sm:flex-initial bg-[#ff6b1a] text-black font-bold px-5 py-2.5 rounded-xl text-sm uppercase tracking-widest hover:bg-[#ff8c42] transition-colors flex items-center justify-center gap-2"
          >
            <FiSend size={15} />
            Compose Email
          </button>
        </div>
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="flex flex-col md:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30" />
          <input
            type="text"
            placeholder="Search by name, email, phone, or message..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-white/5 border border-white/10 rounded-2xl pl-11 pr-4 py-3 text-white text-sm placeholder-white/25 focus:outline-none focus:border-[#ff6b1a]/40 transition-colors"
          />
        </div>

        <div className="flex flex-wrap gap-1.5 p-1 bg-white/[0.02] border border-white/5 rounded-2xl">
          {[
            { key: 'all', label: `All (${inquiries.length})` },
            { key: 'unread', label: `Unread (${unreadCount})` },
            { key: 'whatsapp', label: 'WhatsApp / Phone' },
            { key: 'email', label: 'Email' },
            { key: 'sent', label: 'Sent History' },
          ].map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                filter === key
                  ? 'bg-white/10 text-white shadow'
                  : 'text-white/40 hover:text-white/70 hover:bg-white/5'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Compose Modal */}
      {composeTo !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="bg-[#111] border border-white/10 rounded-2xl p-6 w-full max-w-lg shadow-2xl relative">
            <button 
              onClick={() => setComposeTo(null)}
              className="absolute top-4 right-4 text-white/40 hover:text-white transition-colors"
            >
              <FiX size={20} />
            </button>
            <h2 className="text-white font-bold text-lg mb-5 flex items-center gap-2">
              <FiMail className="text-[#ff6b1a]" /> Send Email
            </h2>
            
            <form onSubmit={handleSendEmail} className="flex flex-col gap-4">
              <div>
                <label className="block text-white/40 text-[10px] uppercase tracking-widest font-semibold mb-1">To</label>
                <input 
                  required
                  type="email" 
                  placeholder="recipient@example.com" 
                  value={emailForm.to}
                  onChange={(e) => setEmailForm({ ...emailForm, to: e.target.value })}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-[#ff6b1a]/50"
                />
              </div>

              <div>
                <label className="block text-white/40 text-[10px] uppercase tracking-widest font-semibold mb-1">Subject</label>
                <input 
                  required
                  type="text" 
                  placeholder="Subject line" 
                  value={emailForm.subject}
                  onChange={(e) => setEmailForm({ ...emailForm, subject: e.target.value })}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-[#ff6b1a]/50"
                />
              </div>

              <div>
                <label className="block text-white/40 text-[10px] uppercase tracking-widest font-semibold mb-1">Message</label>
                <textarea 
                  required
                  rows={5}
                  placeholder="Write your reply or message here..." 
                  value={emailForm.message}
                  onChange={(e) => setEmailForm({ ...emailForm, message: e.target.value })}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-[#ff6b1a]/50 resize-none"
                />
              </div>

              <div>
                <label className="text-xs text-white/40 block mb-1">Attachment (Optional)</label>
                <input 
                  type="file" 
                  onChange={(e) => setEmailFile(e.target.files[0] || null)}
                  className="w-full text-white/50 text-sm file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-[#ff6b1a]/10 file:text-[#ff6b1a] hover:file:bg-[#ff6b1a]/20 cursor-pointer"
                />
              </div>

              {sendResult && (
                <p className={`text-sm ${sendResult.includes('Error') ? 'text-red-400' : 'text-green-400'}`}>
                  {sendResult}
                </p>
              )}

              <button
                type="submit"
                disabled={sending}
                className="w-full bg-[#ff6b1a] text-black font-bold py-3 rounded-xl text-sm uppercase tracking-widest hover:bg-[#ff8c42] transition-colors disabled:opacity-50 mt-2 flex items-center justify-center gap-2"
              >
                <FiSend size={15} />
                {sending ? 'Sending...' : 'Send Email'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Inquiries List */}
      {loading ? (
        <div className="text-white/20 text-sm py-12 text-center">Loading inquiries…</div>
      ) : filteredInquiries.length === 0 ? (
        <div className="text-center py-20 text-white/20 bg-white/[0.01] border border-white/5 rounded-2xl">
          No inquiries found matching your filters.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredInquiries.map((inq) => {
            const { raw, isSent, isEmail, isPhone, phoneDigits, whatsappUrl } = getContactInfo(inq);
            const formattedDate = new Date(inq.created_at).toLocaleString('en-US', { 
              year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' 
            });

            return (
              <div 
                key={inq.id} 
                className={`bg-[#0d0d0d] border ${
                  inq.read ? 'border-white/5 opacity-75 hover:opacity-100' : 'border-[#ff6b1a]/40 shadow-lg shadow-[#ff6b1a]/5'
                } rounded-2xl p-6 transition-all duration-200`}
              >
                <div className="flex flex-col sm:flex-row items-start justify-between gap-4 mb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <span className="text-white font-bold text-base">{inq.name}</span>

                      {/* Type Badge */}
                      {isSent ? (
                        <span className="text-[10px] uppercase tracking-wider bg-purple-500/10 border border-purple-500/20 text-purple-400 px-2 py-0.5 rounded font-semibold">
                          Sent History
                        </span>
                      ) : isPhone ? (
                        <span className="text-[10px] uppercase tracking-wider bg-[#25D366]/10 border border-[#25D366]/20 text-[#25D366] px-2 py-0.5 rounded font-semibold flex items-center gap-1">
                          <IoLogoWhatsapp size={11} /> WhatsApp / Phone Lead
                        </span>
                      ) : (
                        <span className="text-[10px] uppercase tracking-wider bg-[#ff6b1a]/10 border border-[#ff6b1a]/20 text-[#ff6b1a] px-2 py-0.5 rounded font-semibold flex items-center gap-1">
                          <FiMail size={11} /> Email Inquiry
                        </span>
                      )}

                      {!inq.read && (
                        <span className="w-2 h-2 rounded-full bg-[#ff6b1a] inline-block" title="Unread" />
                      )}
                    </div>

                    {/* Contact details & Action links */}
                    <div className="flex flex-wrap items-center gap-3 text-xs text-white/50">
                      <span className="text-white/80 font-medium">{raw}</span>
                      
                      <button
                        onClick={() => handleCopy(raw, inq.id)}
                        className="text-white/30 hover:text-white transition-colors flex items-center gap-1"
                        title="Copy contact"
                      >
                        {copiedId === inq.id ? <FiCheck size={12} className="text-green-400" /> : <FiCopy size={12} />}
                        <span>{copiedId === inq.id ? 'Copied' : 'Copy'}</span>
                      </button>

                      {/* Quick Contact Buttons */}
                      {isPhone && whatsappUrl && (
                        <a
                          href={whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#25D366] hover:underline font-semibold flex items-center gap-1"
                        >
                          <IoLogoWhatsapp size={13} /> Chat on WhatsApp
                        </a>
                      )}

                      {isPhone && phoneDigits && (
                        <a
                          href={`tel:+${phoneDigits}`}
                          className="text-white/60 hover:text-white font-semibold flex items-center gap-1"
                        >
                          <FiPhone size={12} /> Call
                        </a>
                      )}

                      {isEmail && !isSent && (
                        <button 
                          onClick={() => openCompose(raw, `Re: Inquiry from ${inq.name}`)} 
                          className="text-[#ff6b1a] hover:underline font-semibold flex items-center gap-1"
                        >
                          <FiSend size={12} /> Reply Email
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Actions (Mark Read / Delete) */}
                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                    <button
                      onClick={() => toggleRead(inq.id, inq.read)}
                      className={`text-xs px-3 py-1.5 rounded-full border transition-colors flex items-center gap-1.5 ${
                        inq.read
                          ? 'border-white/10 text-white/30 hover:border-white/30 hover:text-white'
                          : 'border-[#ff6b1a]/40 text-[#ff6b1a] bg-[#ff6b1a]/5 hover:bg-[#ff6b1a]/10 font-semibold'
                      }`}
                    >
                      {inq.read ? <FiEye size={12} /> : <FiCheckCircle size={12} />}
                      {inq.read ? 'Mark Unread' : 'Mark Read'}
                    </button>
                    <button
                      onClick={() => remove(inq.id)}
                      className="p-1.5 rounded-lg border border-red-500/10 text-red-400/60 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                      title="Delete inquiry"
                    >
                      <FiTrash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Message Body */}
                <div className="bg-white/[0.02] border border-white/5 rounded-xl p-4 text-white/80 text-sm leading-relaxed whitespace-pre-wrap">
                  {inq.message || <span className="text-white/20 italic">No message body</span>}
                </div>

                <div className="flex items-center justify-between mt-3 text-[11px] text-white/25">
                  <span suppressHydrationWarning>{formattedDate}</span>
                  {inq.ip && <span>IP: {inq.ip}</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
