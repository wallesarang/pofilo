import React, { useState } from 'react';
import { Send, CheckCheck, Sparkles } from 'lucide-react';

const TEMPLATES = [
  {
    id: 'otp',
    label: 'OTP Verification',
    phone: '+91 98765 43210',
    message: 'Your login OTP is 482910. Valid for 5 minutes. Do not share this code with anyone.'
  },
  {
    id: 'order',
    label: 'Order Shipped',
    phone: '+91 98765 43210',
    message: 'Hi Aarav, your order #WH-2041 has been shipped! Expected delivery: Tomorrow by 6 PM.'
  },
  {
    id: 'payment',
    label: 'Payment Receipt',
    phone: '+91 98765 43210',
    message: 'Payment of ₹299 received via UPI (Ref: 4129883102). Your Whape Pro plan is now active!'
  },
  {
    id: 'reminder',
    label: 'Reminder Alert',
    phone: '+91 98765 43210',
    message: 'Reminder: Your demo call is scheduled for today at 4:00 PM IST. Reply YES to confirm.'
  }
];

export default function MessageTemplatesDemo({ onGetStarted, onBrowseTemplates }) {
  const [activeId, setActiveId] = useState('otp');
  const [message, setMessage] = useState(TEMPLATES[0].message);
  const [isTyping, setIsTyping] = useState(false);
  const [deliveredMsg, setDeliveredMsg] = useState(TEMPLATES[0].message);
  const [deliveredTime, setDeliveredTime] = useState('Just now');

  const selectTemplate = (tpl) => {
    setActiveId(tpl.id);
    setMessage(tpl.message);
    triggerPreview(tpl.message);
  };

  const triggerPreview = (textToSend) => {
    const clean = (textToSend ?? message).trim();
    if (!clean) return;
    setIsTyping(true);
    setTimeout(() => {
      setIsTyping(false);
      setDeliveredMsg(clean);
      setDeliveredTime(
        new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      );
    }, 550);
  };

  return (
    <section className="py-20 px-4 sm:px-6 bg-white border-b border-[#E5E5E5]">
      <div className="max-w-[1400px] mx-auto space-y-10">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#8E8B82] mb-2">
              Instant Demo
            </p>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#1A1916]">
              Pick a template or type your own.
            </h2>
          </div>
          <div className="max-w-sm space-y-2">
            <p className="text-sm text-[#6B6860]">
              We include <strong className="text-[#1A1916]">104+ anti-ban safe templates</strong> for login codes, orders, receipts, and reminders — ready to copy with 1 click.
            </p>
            {onBrowseTemplates && (
              <button
                type="button"
                onClick={onBrowseTemplates}
                className="text-xs font-semibold text-[#1A1916] underline underline-offset-4 hover:opacity-75 cursor-pointer"
              >
                Browse all 104+ anti-ban templates →
              </button>
            )}
          </div>
        </div>

        {/* Template Pills */}
        <div className="flex flex-wrap gap-2">
          {TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => selectTemplate(tpl)}
              className={`px-4 py-2 rounded-full text-xs font-medium transition-all cursor-pointer ${
                activeId === tpl.id
                  ? 'bg-[#1A1916] text-white shadow-xs'
                  : 'bg-[#F5F5F5] text-[#6B6860] hover:text-[#1A1916] border border-[#E5E5E5]'
              }`}
            >
              {tpl.label}
            </button>
          ))}
        </div>

        {/* Interactive Split: Left Editor + JSON / Right Live WhatsApp Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left: Type Message + Send Demo */}
          <div className="lg:col-span-7 border border-[#E5E5E5] rounded-2xl p-6 bg-[#FAFAFA] flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <label className="text-xs font-semibold text-[#1A1916] block">
                Message text (editable)
              </label>
              <textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Type any WhatsApp message..."
                className="w-full p-3.5 rounded-xl bg-white border border-[#E5E5E5] focus:border-[#1A1916] text-sm text-[#1A1916] outline-none resize-none transition-colors"
              />
            </div>

            {/* Live JSON Payload */}
            <div className="rounded-xl bg-[#1A1916] text-white/85 p-4 font-mono text-[11.5px] overflow-x-auto leading-relaxed">
              <div className="text-white/40 text-[10px] mb-1.5">POST https://wapi.5araang.in/api/v1/send</div>
              <pre>{JSON.stringify({ phone: '+919876543210', message: message.trim() || '...' }, null, 2)}</pre>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => triggerPreview(message)}
                className="px-5 py-2.5 rounded-xl bg-[#1A1916] hover:bg-[#2C2B27] text-white text-xs font-semibold inline-flex items-center gap-2 transition-all cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Test Preview</span>
              </button>
              <button
                type="button"
                onClick={onGetStarted}
                className="text-xs font-medium text-[#6B6860] hover:text-[#1A1916] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#0F9B4B]" />
                <span>Send real messages free →</span>
              </button>
            </div>
          </div>

          {/* Right: Live WhatsApp Handset Preview */}
          <div className="lg:col-span-5 rounded-2xl border border-[#E5E5E5] overflow-hidden bg-[#EFEAE2] flex flex-col justify-between min-h-[300px]">
            <div className="bg-white border-b border-[#E5E5E5] px-4 py-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#1A1916] text-white font-bold flex items-center justify-center text-xs">
                W
              </div>
              <div>
                <div className="text-sm font-semibold text-[#1A1916] leading-none">Your App</div>
                <div className="text-[11px] text-[#0F9B4B] mt-1">
                  {isTyping ? 'typing...' : 'online'}
                </div>
              </div>
            </div>

            <div className="p-5 flex-1 flex flex-col justify-end space-y-3">
              {isTyping ? (
                <div className="bg-white rounded-2xl rounded-tl-sm px-4 py-3 border border-[#E5E5E5] w-fit shadow-xs">
                  <span className="text-xs text-[#8E8B82] font-mono">typing...</span>
                </div>
              ) : (
                <div className="bg-white rounded-2xl rounded-tl-sm p-4 border border-[#E5E5E5] shadow-xs max-w-[92%] space-y-1.5">
                  <p className="text-[13.5px] text-[#1A1916] leading-relaxed whitespace-pre-wrap break-words">
                    {deliveredMsg}
                  </p>
                  <div className="flex items-center justify-end gap-1 text-[#8E8B82]">
                    <span className="text-[10px] font-mono">{deliveredTime}</span>
                    <CheckCheck className="w-3.5 h-3.5 text-[#53BDEB]" />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
