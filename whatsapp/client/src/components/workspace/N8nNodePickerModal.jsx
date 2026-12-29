import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Search, X, Lock, Plus, Crown, ArrowRight, ShieldCheck } from 'lucide-react';
import { BLOCK_LIBRARY, NODE_CATEGORIES } from './n8nNodes';

export default function N8nNodePickerModal({
  isOpen,
  connectLabel = '',
  isPro = false,
  onSelectType,
  onClose
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [planFilter, setPlanFilter] = useState('all'); // 'all' | 'free' | 'pro' | 'meta'
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setCategory('all');
      setPlanFilter('all');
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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return BLOCK_LIBRARY.filter((b) => {
      if (category !== 'all' && b.group !== category) return false;
      if (planFilter === 'free' && b.plan !== 'free') return false;
      if (planFilter === 'pro' && b.plan !== 'pro') return false;
      if (planFilter === 'meta' && b.channel !== 'meta') return false;
      if (!q) return true;
      return (
        b.label.toLowerCase().includes(q) ||
        b.shortDesc.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q) ||
        b.group.toLowerCase().includes(q) ||
        b.type.toLowerCase().includes(q)
      );
    });
  }, [query, category, planFilter]);

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[85vh] bg-white border border-[#DEDCD4] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#EFECE4] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-[15px] font-semibold text-[#171614]">
                Choose Next Action ({BLOCK_LIBRARY.length} Options)
              </h3>
              {connectLabel && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EDF9F2] border border-[#CBEFD9] text-[11px] font-medium text-[#128C4A] truncate max-w-[260px]">
                  <ArrowRight className="w-3 h-3 shrink-0" />
                  <span className="truncate">{connectLabel}</span>
                </span>
              )}
            </div>
            <p className="text-[11.5px] text-[#7D7A72] mt-0.5">
              CRM, Meta Interactive Buttons, Store, Support Tickets, Bookings, Payments, Webhooks, Google Sheets &amp; AI.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-[#FAF9F6] text-[#7D7A72] hover:text-[#171614] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search + Plan Filter + Category Pills */}
        <div className="px-5 py-3 bg-[#FAF9F6] border-b border-[#EFECE4] space-y-2.5">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#9A968C] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search ${BLOCK_LIBRARY.length} actions... (buttons, catalog, ticket, UPI, Razorpay, booking, Wapp AI)`}
                className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-[#DEDCD4] focus:border-[#171614] text-xs outline-none"
              />
            </div>

            <div className="flex items-center p-1 rounded-xl bg-white border border-[#DEDCD4] text-[11px] shrink-0">
              {[
                { id: 'all', label: 'All' },
                { id: 'free', label: 'Free' },
                { id: 'pro', label: 'Pro' },
                { id: 'meta', label: 'Meta API' }
              ].map((pf) => (
                <button
                  key={pf.id}
                  type="button"
                  onClick={() => setPlanFilter(pf.id)}
                  className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                    planFilter === pf.id ? 'bg-[#171614] text-white' : 'text-[#66635B] hover:text-[#171614]'
                  }`}
                >
                  {pf.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {NODE_CATEGORIES.map((cat) => (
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

        {/* Action Grid */}
        <div className="flex-1 overflow-y-auto p-4">
          <div className="text-[10.5px] font-mono text-[#9A968C] mb-2.5">
            Showing {filtered.length} of {BLOCK_LIBRARY.length} actions
          </div>
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#7D7A72]">
              No matching actions for "{query}". Try "buttons", "catalog", "ticket", "Razorpay", "Google Sheet", or "AI".
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {filtered.map((block) => {
                const Icon = block.icon;
                const locked = block.plan === 'pro' && !isPro;
                return (
                  <button
                    key={block.type}
                    type="button"
                    onClick={() => onSelectType(block.type)}
                    className={`group text-left p-3 rounded-xl border transition-all flex items-start justify-between gap-2.5 cursor-pointer ${
                      locked
                        ? 'bg-[#FAF9F6] hover:bg-amber-50/70 border-dashed border-[#D8D5CC] hover:border-amber-300'
                        : 'bg-white hover:bg-[#EDF9F2]/60 border-[#E6E3DB] hover:border-[#128C4A]'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${block.accent}`}>
                        <Icon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[12.5px] font-semibold text-[#171614] group-hover:text-[#128C4A] transition-colors">
                            {block.label}
                          </span>
                          {block.channel === 'meta' && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 text-[9px] font-mono font-bold">
                              <ShieldCheck className="w-2.5 h-2.5" />
                              META
                            </span>
                          )}
                          {block.plan === 'pro' ? (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-[#171614] text-white text-[9px] font-mono font-bold">
                              {locked ? <Lock className="w-2.5 h-2.5" /> : <Crown className="w-2.5 h-2.5 text-[#25D366]" />}
                              PRO
                            </span>
                          ) : (
                            <span className="text-[9.5px] font-mono text-[#9A968C] uppercase">
                              FREE
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#66635B] mt-0.5 leading-snug">
                          {block.shortDesc}
                        </p>
                      </div>
                    </div>
                    <Plus className="w-4 h-4 text-[#9A968C] group-hover:text-[#128C4A] shrink-0 mt-1" />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
