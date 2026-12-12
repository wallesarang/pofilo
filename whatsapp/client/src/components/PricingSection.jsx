import React, { useState, useEffect } from 'react';
import { api } from '../api';

export default function PricingSection({ currentPlan = 'free', onUpgrade, onSelectFree }) {
  const [basicPrice, setBasicPrice] = useState(100);
  const [proPrice, setProPrice] = useState(299);

  useEffect(() => {
    api('/api/payments/config')
      .then(r => r.json())
      .then(d => {
        if (d.success) {
          if (d.basicPrice) setBasicPrice(d.basicPrice);
          if (d.proPrice) setProPrice(d.proPrice);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <section className="py-20 px-4 sm:px-6 border-b border-[#E5E5E5] bg-white" id="pricing">
      <div className="max-w-[1400px] mx-auto">
        {/* Pricing Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-baseline justify-between mb-12 gap-4">
          <div>
            <span className="font-mono text-[11px] font-light text-[#B0AEA8] block mb-3">03</span>
            <h2 className="font-sans text-[clamp(32px,3.5vw,48px)] font-normal text-[#1A1916]">Pricing</h2>
          </div>
          <p className="font-mono text-[12px] font-light text-[#B0AEA8] max-w-[300px] leading-relaxed sm:text-right">
            Credits reset daily. Connect your own WhatsApp to unlock higher or unlimited limits.
          </p>
        </div>

        {/* 3-Column Connected Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 border border-[#E5E5E5] rounded-xl overflow-hidden bg-white shadow-sm">
          {/* Column 1: FREE */}
          <div className="p-8 sm:p-9 border-b md:border-b-0 md:border-r border-[#E5E5E5] flex flex-col justify-between hover:bg-[#FAFAFA] transition-colors">
            <div>
              <div className="font-mono text-[11px] font-light text-[#B0AEA8] tracking-wider mb-5 flex items-center justify-between">
                <span>FREE</span>
                {currentPlan === 'free' && (
                  <span className="bg-[#F5F5F5] text-[#6B6860] border border-[#E5E5E5] text-[10px] font-mono font-bold px-2 py-0.5 rounded">
                    CURRENT
                  </span>
                )}
              </div>
              <div className="font-sans text-5xl font-normal text-[#1A1916] mb-1 tracking-tight">
                <span className="font-sans text-2xl align-top inline-block mt-2">₹</span>0
              </div>
              <div className="font-mono text-[11px] font-light text-[#B0AEA8] mb-5">300/day (Shared) · 1,000/day (Own WhatsApp)</div>
              <div className="text-[13px] text-[#6B6860] leading-relaxed font-light mb-6 border-t border-[#E5E5E5] pt-5">
                Start building and testing immediately. Connect your own WhatsApp anytime to unlock 1,000 messages/day for free.
              </div>

              <ul className="space-y-2.5 mb-7">
                <li className="text-[13px] text-[#6B6860] font-light flex items-start gap-2">
                  <span className="text-[#B0AEA8] font-mono">—</span>
                  <span><strong className="text-[#1A1916]">300 messages/day</strong> via Shared Admin Pool</span>
                </li>
                <li className="text-[13px] text-[#0F9B4B] font-medium flex items-start gap-2">
                  <span className="text-[#0F9B4B] font-mono">+</span>
                  <span><strong>1,000 messages/day</strong> with your own WhatsApp</span>
                </li>
                <li className="text-[13px] text-[#6B6860] font-light flex items-start gap-2">
                  <span className="text-[#B0AEA8] font-mono">—</span>
                  <span>Isolated session &amp; dedicated API keys</span>
                </li>
                <li className="text-[13px] text-[#6B6860] font-light flex items-start gap-2">
                  <span className="text-[#B0AEA8] font-mono">—</span>
                  <span>Full REST API, Channels &amp; Broadcasts</span>
                </li>
              </ul>
            </div>

            <button
              onClick={onSelectFree}
              disabled={currentPlan === 'free'}
              className="w-full py-2.5 rounded-md font-sans text-[13px] font-medium bg-none border border-[#E5E5E5] hover:border-[#B0AEA8] hover:bg-white text-[#1A1916] transition-all disabled:opacity-50 cursor-pointer"
            >
              {currentPlan === 'free' ? 'Current Plan' : 'Select Free'}
            </button>
          </div>

          {/* Column 2: BASIC (₹100/mo) */}
          <div className="p-8 sm:p-9 border-b md:border-b-0 md:border-r border-[#E5E5E5] flex flex-col justify-between hover:bg-[#FAFAFA] transition-colors">
            <div>
              <div className="font-mono text-[11px] font-light text-[#B0AEA8] tracking-wider mb-5 flex items-center justify-between">
                <span>BASIC</span>
                <span className="bg-[#ECFBF3] text-[#0F9B4B] border border-[#25D366]/30 text-[10px] font-mono font-bold px-2 py-0.5 rounded">
                  {currentPlan === 'basic' ? 'ACTIVE' : 'POPULAR'}
                </span>
              </div>
              <div className="font-sans text-5xl font-normal text-[#1A1916] mb-1 tracking-tight">
                <span className="font-sans text-2xl align-top inline-block mt-2 text-[#8E8B82]">₹</span>{basicPrice}
              </div>
              <div className="font-mono text-[11px] font-light text-[#B0AEA8] mb-5">/month · 1,000/day (Shared) · 5,000/day (Own)</div>
              <div className="text-[13px] text-[#6B6860] leading-relaxed font-light mb-6 border-t border-[#E5E5E5] pt-5">
                Ideal for indie developers, SaaS apps, and ecommerce stores sending daily OTPs and order alerts.
              </div>

              <ul className="space-y-2.5 mb-7">
                <li className="text-[13px] text-[#6B6860] font-light flex items-start gap-2">
                  <span className="text-[#B0AEA8] font-mono">—</span>
                  <span><strong className="text-[#1A1916]">1,000 messages/day</strong> via Shared Admin Pool</span>
                </li>
                <li className="text-[13px] text-[#0F9B4B] font-medium flex items-start gap-2">
                  <span className="text-[#0F9B4B] font-mono">⚡</span>
                  <span><strong>5,000 messages/day</strong> with your own WhatsApp</span>
                </li>
                <li className="text-[13px] text-[#6B6860] font-light flex items-start gap-2">
                  <span className="text-[#B0AEA8] font-mono">—</span>
                  <span>Direct own-number dispatch with zero shared delay</span>
                </li>
                <li className="text-[13px] text-[#6B6860] font-light flex items-start gap-2">
                  <span className="text-[#B0AEA8] font-mono">—</span>
                  <span>Unlimited API keys &amp; domain restrictions</span>
                </li>
              </ul>
            </div>

            <button
              onClick={() => onUpgrade && onUpgrade('basic')}
              className="w-full py-2.5 rounded-md font-sans text-[13px] font-medium bg-[#1A1916] hover:bg-[#2C2B27] text-white transition-all shadow-xs cursor-pointer"
            >
              {currentPlan === 'basic' ? 'Active Plan — Basic' : `Get Basic — ₹${basicPrice}/mo`}
            </button>
          </div>

          {/* Column 3: PRO (₹299/mo, Highlighted in #1A1916) */}
          <div className="p-8 sm:p-9 bg-[#1A1916] text-white flex flex-col justify-between shadow-xl">
            <div>
              <div className="font-mono text-[11px] font-light text-white/40 tracking-wider mb-5 flex items-center justify-between">
                <span>PRO</span>
                <span className="bg-[#25D366] text-[#0A3416] text-[10px] font-mono font-bold px-2 py-0.5 rounded">
                  {currentPlan === 'pro' ? 'ACTIVE' : 'UNLIMITED OWN WA'}
                </span>
              </div>
              <div className="font-sans text-5xl font-normal text-white mb-1 tracking-tight">
                <span className="font-sans text-2xl align-top inline-block mt-2 text-white/50">₹</span>{proPrice}
              </div>
              <div className="font-mono text-[11px] font-light text-white/40 mb-5">/month · 5,000/day (Shared) · Unlimited (Own)</div>
              <div className="text-[13px] text-white/60 leading-relaxed font-light mb-6 border-t border-white/10 pt-5">
                For high-volume businesses, agencies, and production workloads needing unlimited own-device messaging.
              </div>

              <ul className="space-y-2.5 mb-7">
                <li className="text-[13px] text-white/70 font-light flex items-start gap-2">
                  <span className="text-white/30 font-mono">—</span>
                  <span><strong className="text-white">5,000 messages/day</strong> via Shared Admin Pool</span>
                </li>
                <li className="text-[13px] text-[#25D366] font-medium flex items-start gap-2">
                  <span className="text-[#25D366] font-mono">∞</span>
                  <span><strong className="text-white">Unlimited messages/day</strong> with your own WhatsApp</span>
                </li>
                <li className="text-[13px] text-white/70 font-light flex items-start gap-2">
                  <span className="text-white/30 font-mono">—</span>
                  <span>Anti-ban pacing &amp; typing indicator protection</span>
                </li>
                <li className="text-[13px] text-white/70 font-light flex items-start gap-2">
                  <span className="text-white/30 font-mono">—</span>
                  <span>Priority delivery, unlimited API keys &amp; support</span>
                </li>
              </ul>
            </div>

            <button
              onClick={() => onUpgrade && onUpgrade('pro')}
              className="w-full py-3 rounded-md font-sans text-[13px] font-medium bg-white hover:bg-[#F5F5F5] text-[#1A1916] transition-all transform hover:-translate-y-0.5 shadow cursor-pointer"
            >
              {currentPlan === 'pro' ? 'Active Plan — Pro' : `Upgrade to Pro — ₹${proPrice}/mo`}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
