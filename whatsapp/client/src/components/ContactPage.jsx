import React, { useState } from 'react';
import { MessageCircle, Mail, Globe, ArrowUpRight, Send, Clock } from 'lucide-react';

export default function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('WhatsApp Disconnected (Error 231)');
  const [message, setMessage] = useState('');

  const handleWhatsAppSubmit = (e) => {
    e.preventDefault();
    const text = `Hi Whape Support,%0AName: ${encodeURIComponent(name || 'Developer')}%0AEmail: ${encodeURIComponent(email || 'N/A')}%0ATopic: ${encodeURIComponent(topic)}%0AMessage: ${encodeURIComponent(message || 'Need help with Whape API')}`;
    window.open(`https://wa.me/917034624263?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-14 space-y-12 font-sans">
      {/* Header */}
      <div className="border-b border-[#E5E5E5] pb-8 space-y-2 max-w-2xl">
        <span className="text-xs font-semibold uppercase tracking-widest text-[#8E8B82]">
          Support &amp; Contact
        </span>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#1A1916]">
          Need help? Reach us directly.
        </h1>
        <p className="text-sm text-[#6B6860] leading-relaxed">
          Fast developer support for API integration, WhatsApp reconnection, custom quotas, or billing questions.
        </p>
      </div>

      {/* Contact Channels Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <a
          href="https://wa.me/917034624263"
          target="_blank"
          rel="noopener noreferrer"
          className="p-6 rounded-2xl border border-[#E5E5E5] hover:border-[#25D366] bg-white transition-all space-y-3 group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-[#ECFBF3] text-[#0F9B4B] flex items-center justify-center">
              <MessageCircle className="w-5 h-5" />
            </div>
            <ArrowUpRight className="w-4 h-4 text-[#8E8B82] group-hover:text-[#0F9B4B] transition-colors" />
          </div>
          <div>
            <div className="text-xs font-mono text-[#8E8B82] uppercase">WhatsApp Support</div>
            <div className="text-base font-semibold text-[#1A1916] mt-0.5">+91 70346 24263</div>
            <p className="text-xs text-[#6B6860] mt-1">Fastest response for urgent API or session help.</p>
          </div>
        </a>

        <a
          href="mailto:support@5araang.in"
          className="p-6 rounded-2xl border border-[#E5E5E5] hover:border-[#1A1916] bg-white transition-all space-y-3 group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-[#F5F5F5] text-[#1A1916] flex items-center justify-center">
              <Mail className="w-5 h-5" />
            </div>
            <ArrowUpRight className="w-4 h-4 text-[#8E8B82] group-hover:text-[#1A1916] transition-colors" />
          </div>
          <div>
            <div className="text-xs font-mono text-[#8E8B82] uppercase">Email Support</div>
            <div className="text-base font-semibold text-[#1A1916] mt-0.5">support@5araang.in</div>
            <p className="text-xs text-[#6B6860] mt-1">Billing, custom limits, or enterprise plans.</p>
          </div>
        </a>

        <a
          href="https://5araang.in"
          target="_blank"
          rel="noopener noreferrer"
          className="p-6 rounded-2xl border border-[#E5E5E5] hover:border-[#1A1916] bg-white transition-all space-y-3 group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-[#F5F5F5] text-[#1A1916] flex items-center justify-center">
              <Globe className="w-5 h-5" />
            </div>
            <ArrowUpRight className="w-4 h-4 text-[#8E8B82] group-hover:text-[#1A1916] transition-colors" />
          </div>
          <div>
            <div className="text-xs font-mono text-[#8E8B82] uppercase">Developer</div>
            <div className="text-base font-semibold text-[#1A1916] mt-0.5">5araang.in</div>
            <p className="text-xs text-[#6B6860] mt-1">Built &amp; maintained in India · Response under 2h.</p>
          </div>
        </a>
      </div>

      {/* Quick Support Message Form */}
      <div className="p-6 sm:p-8 rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-[#1A1916]">Send a direct support message</h2>
            <p className="text-xs text-[#6B6860]">Opens WhatsApp pre-filled with your details for instant support.</p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-[#6B6860]">
            <Clock className="w-3.5 h-3.5 text-[#0F9B4B]" />
            Usually replies within 15–30 mins
          </span>
        </div>

        <form onSubmit={handleWhatsAppSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input
            type="text"
            placeholder="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="px-4 py-2.5 rounded-xl bg-white border border-[#E5E5E5] focus:border-[#1A1916] text-sm text-[#1A1916] outline-none"
          />
          <input
            type="email"
            placeholder="Your account email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="px-4 py-2.5 rounded-xl bg-white border border-[#E5E5E5] focus:border-[#1A1916] text-sm text-[#1A1916] outline-none"
          />
          <select
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="sm:col-span-2 px-4 py-2.5 rounded-xl bg-white border border-[#E5E5E5] focus:border-[#1A1916] text-sm text-[#1A1916] outline-none"
          >
            <option>WhatsApp Disconnected (Error 231)</option>
            <option>API Key / Integration Help</option>
            <option>Billing / Plan Upgrade</option>
            <option>Custom Quota / Dedicated Setup</option>
          </select>
          <textarea
            rows={4}
            placeholder="Describe your question or paste the error response..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            required
            className="sm:col-span-2 px-4 py-3 rounded-xl bg-white border border-[#E5E5E5] focus:border-[#1A1916] text-sm text-[#1A1916] outline-none resize-none"
          />
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="px-6 py-3 rounded-xl bg-[#1A1916] hover:bg-[#2C2B27] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4 text-[#25D366]" />
              <span>Chat on WhatsApp Support</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
