import React from 'react';
import { SkeletonCard } from './SkeletonLoader';
import { CheckCircle2 } from 'lucide-react';

export default function StatsAndQuota({ stats, loading, onUpgradeClick }) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  const { limit = 300, usedToday = 0, remainingToday = 300, totalSent = 0, isUnlimited = false, profile = {} } = stats || {};
  const plan = (profile.plan || 'free').toLowerCase();
  const isPro = plan === 'pro';
  const isBasic = plan === 'basic' || plan === 'starter_pro';
  const unlimited = Boolean(isUnlimited || profile.is_unlimited || limit >= 999999999);
  const percentage = unlimited ? 10 : (limit > 0 ? Math.min(100, Math.round((usedToday / limit) * 100)) : 0);

  const planBadge = isPro ? 'Pro' : (isBasic ? 'Basic' : 'Free');

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {/* Daily usage */}
      <div className="border border-[#E5E5E5] rounded-xl p-6 bg-white flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-4">
            <span className="font-mono text-[11px] text-[#B0AEA8] tracking-wider">TODAY'S USAGE</span>
            <span className={`font-mono text-[11px] px-2 py-0.5 rounded border ${
              isPro || isBasic
                ? 'bg-[#ECFBF3] text-[#0F9B4B] border-[rgba(37,211,102,0.25)]'
                : 'bg-[#F5F5F5] text-[#6B6860] border-[#E5E5E5]'
            }`}>
              {planBadge}
            </span>
          </div>

          <div className="flex items-baseline space-x-2">
            <span className="text-5xl font-bold text-[#1A1916] tracking-tight">{usedToday}</span>
            <span className="font-mono text-sm text-[#B0AEA8]">/ {unlimited ? '∞' : limit.toLocaleString()}</span>
          </div>

          <div className="mt-4 space-y-1.5">
            <div className="w-full bg-[#F5F5F5] rounded-full h-1.5 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  unlimited ? 'bg-[#25D366]' : percentage >= 90 ? 'bg-red-500' : percentage >= 70 ? 'bg-amber-500' : 'bg-[#1A1916]'
                }`}
                style={{ width: `${percentage}%` }}
              />
            </div>
            <div className="flex justify-between text-[12px] font-mono text-[#B0AEA8]">
              <span>{unlimited ? 'Unlimited remaining' : `${remainingToday.toLocaleString()} remaining`}</span>
              <span>Resets midnight UTC</span>
            </div>
          </div>
        </div>

        {isPro ? (
          <button
            onClick={onUpgradeClick}
            className="mt-5 w-full py-2 rounded-md bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[12px] font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Active Plan: Pro ({unlimited ? 'Unlimited · Own WA' : '5,000/day · Shared'})</span>
          </button>
        ) : isBasic ? (
          <button
            onClick={onUpgradeClick}
            className="mt-5 w-full py-2 rounded-md bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[12px] font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Active Plan: Basic ({limit.toLocaleString()}/day) · Upgrade to Pro</span>
          </button>
        ) : (
          <button
            onClick={onUpgradeClick}
            className="mt-5 w-full py-2 rounded-md bg-[#F5F5F5] hover:bg-[#EBEBEB] border border-[#E5E5E5] text-[#1A1916] text-[12px] font-medium transition-colors cursor-pointer"
          >
            Upgrade: Basic ₹100 or Pro ₹299/mo
          </button>
        )}
      </div>

      {/* Total sent */}
      <div className="border border-[#E5E5E5] rounded-xl p-6 bg-white flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-4">
            <span className="font-mono text-[11px] text-[#B0AEA8] tracking-wider">TOTAL SENT</span>
            <span className="w-2 h-2 rounded-full bg-[#25D366]" />
          </div>
          <div className="text-5xl font-bold text-[#1A1916] tracking-tight">{totalSent.toLocaleString()}</div>
          <p className="text-[13px] text-[#6B6860] font-normal mt-2 leading-relaxed">
            Messages delivered across all your API keys.
          </p>
        </div>
        <div className="pt-4 border-t border-[#E5E5E5] font-mono text-[11px] text-[#B0AEA8]">
          All time
        </div>
      </div>

      {/* Connection status */}
      <div className="border border-[#E5E5E5] rounded-xl p-6 bg-white flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-4">
            <span className="font-mono text-[11px] text-[#B0AEA8] tracking-wider">ROUTING MODE</span>
            <span className="font-mono text-[11px] text-[#0F9B4B] bg-[#ECFBF3] px-2 py-0.5 rounded border border-[rgba(37,211,102,0.25)]">
              {profile.has_own_device ? 'Own WhatsApp' : 'Admin Pool'}
            </span>
          </div>
          <div className="text-4xl font-bold text-[#1A1916] tracking-tight">
            {profile.has_own_device ? 'Isolated' : 'Shared'}
          </div>
          <p className="text-[13px] text-[#6B6860] font-normal mt-2 leading-relaxed">
            {profile.has_own_device
              ? 'Your API keys strictly send via your own isolated WhatsApp session.'
              : 'Sending via Admin pool. Connect your own WhatsApp to increase limits.'}
          </p>
        </div>
        <div className="pt-4 border-t border-[#E5E5E5] font-mono text-[11px] text-[#B0AEA8]">
          Auto-reconnect active
        </div>
      </div>
    </div>
  );
}
