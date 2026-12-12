import React, { useState, useEffect } from 'react';
import { Copy, Check, ArrowRight, CheckCheck, Phone, Video, MoreVertical, ArrowLeft, Smile, Paperclip, Camera, Mic } from 'lucide-react';
import HeroDoodles from './HeroDoodles';

const HERO_TEMPLATES = [
  {
    file: 'send-code.js',
    to: '+91 98765 43210',
    text: 'Your access code is -847291-. Valid for 10 mins.'
  },
  {
    file: 'order-alert.js',
    to: '+91 98765 43210',
    text: 'Hi Aarav, order #WH-2041 has shipped! Arriving tomorrow.'
  },
  {
    file: 'upi-receipt.js',
    to: '+91 98765 43210',
    text: 'Payment of ₹299 received via UPI. Your Pro plan is active!'
  },
  {
    file: 'reminder.js',
    to: '+91 98765 43210',
    text: 'Quick reminder: Your demo call starts in 15 minutes.'
  }
];

function highlightCode(str) {
  const tokenRegex = /(\/\/[^\n]*|'[^']*'|\b(?:import|from|const|new|await)\b|\b(?:to|text)(?=\s*:))/g;
  const parts = [];
  let lastIndex = 0;
  let match;
  let k = 0;
  while ((match = tokenRegex.exec(str)) !== null) {
    if (match.index > lastIndex) {
      parts.push(<span key={k++}>{str.slice(lastIndex, match.index)}</span>);
    }
    const tok = match[0];
    let cls = 'text-white/90';
    if (tok.startsWith('//')) cls = 'text-white/35 italic';
    else if (tok.startsWith("'")) cls = 'text-[#FCA5A5]';
    else if (tok === 'to' || tok === 'text') cls = 'text-[#BAE6FD]';
    else cls = 'text-[#86EFAC]';
    parts.push(<span key={k++} className={cls}>{tok}</span>);
    lastIndex = tokenRegex.lastIndex;
  }
  if (lastIndex < str.length) {
    parts.push(<span key={k++}>{str.slice(lastIndex)}</span>);
  }
  return parts;
}

export default function HeroSection({ onGetStarted, onOpenDocs }) {
  const [copied, setCopied] = useState(false);
  const [tplIndex, setTplIndex] = useState(0);
  const currentTpl = HERO_TEMPLATES[tplIndex];

  const codeSnippet = `// npm install whape
import Whape from 'whape'

const whape = new Whape('whape_live_981a2f4c')

await whape.send({
  to: '${currentTpl.to}',
  text: '${currentTpl.text}'
})`;

  const [typedLength, setTypedLength] = useState(0);
  const [waStage, setWaStage] = useState('idle'); // 'idle' | 'typing' | 'received'

  useEffect(() => {
    let timer;
    if (typedLength < codeSnippet.length) {
      timer = setTimeout(() => setTypedLength((n) => n + 2), 26);
    } else if (waStage === 'idle') {
      timer = setTimeout(() => setWaStage('typing'), 250);
    } else if (waStage === 'typing') {
      timer = setTimeout(() => setWaStage('received'), 750);
    } else if (waStage === 'received') {
      timer = setTimeout(() => {
        setTplIndex((i) => (i + 1) % HERO_TEMPLATES.length);
        setTypedLength(0);
        setWaStage('idle');
      }, 3600);
    }
    return () => clearTimeout(timer);
  }, [typedLength, waStage, codeSnippet.length]);

  const handleCopy = () => {
    navigator.clipboard.writeText(codeSnippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-white">
      {/* HERO SECTION */}
      <section className="relative overflow-hidden pt-28 pb-16 px-4 sm:px-6 border-b border-[#E5E5E5]">
        {/* Hand-Drawn Separated Doodles with Bottom Fade Gradient */}
        <HeroDoodles />
        <div className="relative z-10 max-w-[1400px] mx-auto">
          {/* Eyebrow - Clean Monochrome Inter */}
          <div className="flex items-center gap-2 mb-6">
            <span className="font-mono text-[11px] text-[#8E8B82] uppercase tracking-[1.5px] font-normal">
              Built for Indian startups & developers
            </span>
          </div>

          {/* Main Hero Header */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-end mb-12">
            <div className="lg:col-span-8">
              <h1 className="text-[clamp(44px,7vw,92px)] font-bold leading-[1.0] tracking-[-2.5px] text-[#1A1916]">
                Send WhatsApp messages.{' '}
                <span className="text-[#8E8B82] font-light italic">Without the red tape.</span>
              </h1>
            </div>
            <div className="lg:col-span-4 flex flex-col justify-end">
              <p className="text-[15px] sm:text-[16px] text-[#6B6860] leading-relaxed mb-6 font-normal">
                Deliver OTPs, transaction alerts, and order confirmations straight through a clean REST endpoint. No complex enterprise setup required.
              </p>
              <div className="flex items-center gap-3 flex-wrap">
                <button
                  onClick={onGetStarted}
                  className="btn-liquid bg-[#1A1916] text-white text-[13.5px] font-medium px-6 py-2.5 rounded-lg transition-colors shadow-sm flex items-center gap-2 cursor-pointer"
                >
                  <span>Start Free</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#pricing"
                  className="btn-liquid btn-liquid-dark border border-[#E5E5E5] hover:border-[#1A1916] text-[#1A1916] text-[13.5px] font-medium px-5 py-2.5 rounded-lg transition-colors bg-white"
                >
                  View Plans
                </a>
              </div>
            </div>
          </div>

          {/* Interactive Code & Authentic WhatsApp UI Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-4">
            {/* Left: Code Snippet Card (fixed height so typing never jumps) */}
            <div className="lg:col-span-7 bg-[#111110] rounded-2xl border border-[#2A2A28] overflow-hidden shadow-sm flex flex-col justify-between h-[460px]">
              <div>
                <div className="flex items-center justify-between px-4 py-3 border-b border-[#2A2A28]">
                  <div className="flex items-center space-x-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F57]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FEBC2E]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#28C840]" />
                    <span className="text-white/40 font-mono text-[11px] ml-2">{currentTpl.file}</span>
                  </div>
                  <button
                    onClick={handleCopy}
                    className="font-mono text-[11px] text-white/60 hover:text-white flex items-center space-x-1.5 transition-colors"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <pre className="p-5 font-mono text-[12.5px] font-light leading-[1.8] text-white/85 overflow-hidden flex-1">
                  <code>
                    {highlightCode(codeSnippet.slice(0, typedLength))}
                    <span className="inline-block w-2 h-4 bg-[#25D366] align-middle ml-0.5 animate-pulse" />
                  </code>
                </pre>
              </div>

              <div className="px-5 py-3 border-t border-[#2A2A28] bg-[#161615] flex items-center justify-between font-mono text-[11px] text-white/50">
                <span>POST /api/v1/send</span>
                <span className="text-emerald-400">HTTP 200 OK</span>
              </div>
            </div>

            {/* Right: Authentic WhatsApp UI Handset View (fixed height matching terminal) */}
            <div className="lg:col-span-5 rounded-2xl border border-[#E5E5E5] overflow-hidden shadow-sm flex flex-col justify-between bg-[#EFEAE2] h-[460px]">
              {/* WhatsApp App Header Bar */}
              <div className="bg-[#FFFFFF] border-b border-[#E5E5E5] px-4 py-3 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <ArrowLeft className="w-4 h-4 text-[#6B6860]" />
                  {/* WhatsApp Profile Avatar */}
                  <div className="w-9 h-9 rounded-full bg-[#1A1916] text-white font-bold flex items-center justify-center text-xs tracking-wider">
                    W
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5 leading-none">
                      <p className="text-[13.5px] font-semibold text-[#1A1916]">Whape</p>
                      {/* WhatsApp Green Verified Shield */}
                      <span className="w-3.5 h-3.5 rounded-full bg-[#25D366] flex items-center justify-center text-white text-[9px] font-bold">
                        ✓
                      </span>
                    </div>
                    <p className="text-[10.5px] text-[#6B6860] mt-0.5">official business account</p>
                  </div>
                </div>

                {/* WhatsApp Call / Options Icons */}
                <div className="flex items-center gap-3 text-[#6B6860]">
                  <Video className="w-4 h-4" />
                  <Phone className="w-4 h-4" />
                  <MoreVertical className="w-4 h-4" />
                </div>
              </div>

              {/* Chat Canvas (Classic WhatsApp styling) */}
              <div
                className="p-4 sm:p-5 flex-1 flex flex-col justify-between"
                style={{
                  backgroundImage:
                    'radial-gradient(rgba(17,27,33,0.06) 1px, transparent 1px)',
                  backgroundSize: '18px 18px'
                }}
              >
                {/* Date Pill pinned at top */}
                <div className="text-center">
                  <span className="inline-block bg-[#FFFFFF]/95 border border-[#E5E5E5] text-[#667781] font-sans text-[11px] font-medium px-3 py-1 rounded-lg shadow-2xs">
                    TODAY
                  </span>
                </div>

                {/* Received Message Bubble with Typing -> Receive Animation */}
                <div className="space-y-3 mt-auto">
                  {waStage === 'typing' && (
                    <div className="bg-[#FFFFFF] rounded-2xl rounded-tl-sm px-4 py-3 shadow-xs border border-[#E5E5E5] w-fit animate-otp-receive">
                      <span className="text-xs font-mono text-[#00A884]">typing...</span>
                    </div>
                  )}

                  {waStage === 'received' && (
                    <div className="bg-[#FFFFFF] rounded-2xl rounded-tl-sm p-4 shadow-xs border border-[#E5E5E5] max-w-[92%] space-y-1.5 self-start animate-otp-receive">
                      <p className="text-[14px] text-[#111B21] leading-relaxed">
                        {currentTpl.text}
                      </p>
                      <div className="flex items-center justify-end gap-1 pt-0.5 text-[#667781]">
                        <span className="text-[10.5px]">10:42 AM</span>
                        <CheckCheck className="w-4 h-4 text-[#53BDEB]" />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Authentic WhatsApp Bottom Input Bar */}
              <div className="bg-[#F0F2F5] border-t border-[#E5E5E5] px-3 py-2.5 flex items-center gap-2">
                <div className="flex-1 bg-white rounded-full px-3.5 py-2 flex items-center justify-between border border-[#E5E5E5]/80">
                  <div className="flex items-center gap-2.5 text-[#54656F]">
                    <Smile className="w-5 h-5" />
                    <span className="text-[13px] text-[#8696A0]">Message</span>
                  </div>
                  <div className="flex items-center gap-3 text-[#54656F]">
                    <Paperclip className="w-4 h-4" />
                    <Camera className="w-4 h-4" />
                  </div>
                </div>
                <div className="w-9 h-9 rounded-full bg-[#00A884] text-white flex items-center justify-center shrink-0 shadow-xs">
                  <Mic className="w-4 h-4" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
