import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Search,
  X,
  Crown,
  Lock,
  Sparkles,
  ArrowRight,
  Layers,
  ShieldCheck
} from 'lucide-react';
import { ALL_TEMPLATES, TEMPLATE_CATEGORIES } from './n8nTemplates';

const PATTERN_PREVIEW = {
  order_flow: 'Trigger → 1-2-3-4 Menu → Item → Address → UPI → #ORD',
  menu_branch: 'Trigger → 1-2-3-4 Menu → 4 Branched Replies',
  ticket_flow: 'Trigger → Ask Issue → #TKT Ticket → Google Sheet',
  booking_flow: 'Trigger → Ask Service → Slot Picker → Tag + Team Alert',
  lead_flow: 'Trigger → Qualify Q1 → Q2 → CRM Tag + Sheet → Confirm',
  meta_buttons_flow: 'Trigger → Meta Buttons (1–3) → CTA + Input + Handover',
  hours_flow: 'Trigger → Open/Closed Check → Live / Offline Branch',
  crm_webhook_pro: 'Trigger → Capture → Pro CRM Webhook → Tag + Confirm',
  drip_pro_flow: 'Trigger → Greeting → Wait → Drip Step → CRM Tag',
  ai_pro_flow: 'Trigger → Pro AI Agent → CRM Tag + Google Sheet'
};

export default function TemplatesGalleryModal({
  isOpen,
  isPro = false,
  onUseTemplate,
  onClose
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [planFilter, setPlanFilter] = useState('all'); // 'all' | 'free' | 'pro'
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const counts = useMemo(() => {
    const free = ALL_TEMPLATES.filter((t) => t.plan === 'free').length;
    const pro = ALL_TEMPLATES.filter((t) => t.plan === 'pro').length;
    return { total: ALL_TEMPLATES.length, free, pro };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_TEMPLATES.filter((t) => {
      if (category !== 'all' && t.category !== category) return false;
      if (planFilter === 'free' && t.plan !== 'free') return false;
      if (planFilter === 'pro' && t.plan !== 'pro') return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.desc.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        (t.keywords || []).some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [query, category, planFilter]);

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl h-[88vh] bg-white border border-[#DEDCD4] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#EFECE4] flex items-center justify-between gap-3 shrink-0">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <Layers className="w-4 h-4 text-[#128C4A]" />
              <h3 className="text-[16px] font-semibold text-[#171614] tracking-tight">
                Bot Workflow Templates ({counts.total})
              </h3>
              <span className="text-[10.5px] font-mono px-2 py-0.5 rounded-full bg-[#EDF9F2] text-[#128C4A] font-semibold">
                {counts.free} Free
              </span>
              <span className="inline-flex items-center gap-1 text-[10.5px] font-mono px-2 py-0.5 rounded-full bg-[#171614] text-[#25D366] font-semibold">
                <Crown className="w-2.5 h-2.5" />
                {counts.pro} Pro
              </span>
            </div>
            <p className="text-xs text-[#7D7A72] mt-0.5">
              1-click complete Whape flows for ordering products, support tickets, bookings, restaurants, clinics, real estate, Meta buttons &amp; Wapp AI.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-[#FAF9F6] text-[#7D7A72] hover:text-[#171614] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search + Plan Tabs + Industry Category Pills */}
        <div className="px-5 py-3 bg-[#FAF9F6] border-b border-[#EFECE4] space-y-2.5 shrink-0">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#9A968C] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search ${ALL_TEMPLATES.length} templates... (e.g. order product, catalog, ticket, clinic, salon, Razorpay, AI)`}
                className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-[#DEDCD4] focus:border-[#171614] text-xs outline-none"
              />
            </div>

            <div className="flex items-center p-1 rounded-xl bg-white border border-[#DEDCD4] text-[11.5px] shrink-0">
              {[
                { id: 'all', label: `All (${counts.total})` },
                { id: 'free', label: `Free (${counts.free})` },
                { id: 'pro', label: `Pro (${counts.pro})` }
              ].map((pf) => (
                <button
                  key={pf.id}
                  type="button"
                  onClick={() => setPlanFilter(pf.id)}
                  className={`px-3 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                    planFilter === pf.id ? 'bg-[#171614] text-white' : 'text-[#66635B] hover:text-[#171614]'
                  }`}
                >
                  {pf.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {TEMPLATE_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  category === cat.id
                    ? 'bg-[#171614] text-white'
                    : 'bg-white border border-[#E3E0D7] text-[#66635B] hover:text-[#171614]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Templates Grid */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-[#FCFBF9]">
          <div className="text-[11px] font-mono text-[#9A968C] mb-3">
            Showing {filtered.length} of {counts.total} templates
          </div>

          {filtered.length === 0 ? (
            <div className="py-16 text-center text-xs text-[#7D7A72]">
              No templates found for "{query}". Try "order", "ticket", "restaurant", "booking", or "AI".
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filtered.map((t) => {
                const locked = t.plan === 'pro' && !isPro;
                return (
                  <div
                    key={t.id}
                    onClick={() => onUseTemplate(t)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onUseTemplate(t);
                      }
                    }}
                    className={`group rounded-2xl p-4 bg-white border transition-all flex flex-col justify-between gap-3 cursor-pointer ${
                      locked
                        ? 'border-[#E6E3DB] hover:border-amber-400 hover:bg-amber-50/30'
                        : 'border-[#E6E3DB] hover:border-[#128C4A] hover:shadow-sm'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-[13px] font-semibold text-[#171614] group-hover:text-[#128C4A] leading-snug">
                          {t.name}
                        </h4>
                        <div className="flex items-center gap-1 shrink-0">
                          {t.category === 'meta' && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9px] font-mono font-bold">
                              <ShieldCheck className="w-2.5 h-2.5" />
                              META
                            </span>
                          )}
                          {t.plan === 'pro' ? (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#171614] text-white text-[9.5px] font-mono font-bold">
                              {locked ? <Lock className="w-2.5 h-2.5" /> : <Crown className="w-2.5 h-2.5 text-[#25D366]" />}
                              PRO
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded bg-[#EDF9F2] text-[#128C4A] text-[9.5px] font-mono font-semibold">
                              FREE
                            </span>
                          )}
                        </div>
                      </div>

                      <p className="text-[11.5px] text-[#66635B] leading-relaxed line-clamp-2">
                        {t.desc}
                      </p>

                      {/* Mini flow blueprint strip */}
                      <div className="px-2.5 py-1.5 rounded-lg bg-[#FAF9F6] border border-[#F0EFEA] text-[10px] font-mono text-[#7D7A72] truncate">
                        {PATTERN_PREVIEW[t.pattern] || 'Trigger → Automated Flow'}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[#F4F2EC]">
                      <div className="flex items-center gap-1 overflow-hidden">
                        {(t.keywords || []).slice(0, 3).map((kw) => (
                          <span
                            key={kw}
                            className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#FAF9F6] border border-[#EAE8E1] text-[#66635B]"
                          >
                            {kw}
                          </span>
                        ))}
                      </div>
                      <span className={`text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 ${
                        locked ? 'text-amber-700' : 'text-[#128C4A]'
                      }`}>
                        {locked ? (
                          <>
                            <Sparkles className="w-3 h-3" />
                            <span>Pro</span>
                          </>
                        ) : (
                          <>
                            <span>Use</span>
                            <ArrowRight className="w-3 h-3" />
                          </>
                        )}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
