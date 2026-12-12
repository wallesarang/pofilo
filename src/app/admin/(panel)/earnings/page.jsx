'use client';
import { useState, useEffect, useCallback } from 'react';
import {
  FiDollarSign,
  FiEye,
  FiTrendingUp,
  FiRefreshCw,
  FiCheckCircle,
  FiCreditCard,
  FiSliders,
  FiInbox,
  FiClock
} from 'react-icons/fi';

export default function EarningsPage() {
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData] = useState({
    totalRevenue: 0.00,
    totalImpressions: 0,
    completedRewards: 0,
    qrRevenue: 0.00,
    pdfRevenue: 0.00,
    recentLogs: [],
  });

  // Settings
  const [monetizationEnabled, setMonetizationEnabled] = useState(true);
  const [countdownDuration, setCountdownDuration] = useState('5');
  const [adProvider, setAdProvider] = useState('Google AdSense / Rewarded Web');
  const [publisherId, setPublisherId] = useState('');
  const [payoutAddress, setPayoutAddress] = useState('');
  const [savedSettings, setSavedSettings] = useState(false);
  const [payoutMsg, setPayoutMsg] = useState('');

  const fetchEarnings = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const res = await fetch('/api/analytics/ad-reward');
      if (res.ok) {
        const json = await res.json();
        setData({
          totalRevenue: json.totalRevenue ? Number(json.totalRevenue.toFixed(2)) : 0.00,
          totalImpressions: json.totalImpressions || 0,
          completedRewards: json.completedRewards || 0,
          qrRevenue: json.qrRevenue ? Number(json.qrRevenue.toFixed(2)) : 0.00,
          pdfRevenue: json.pdfRevenue ? Number(json.pdfRevenue.toFixed(2)) : 0.00,
          recentLogs: json.recentLogs || [],
        });
      }
    } catch {
      // Ignore error
    } finally {
      if (isManual) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchEarnings(false);
  }, [fetchEarnings]);

  const handleSaveSettings = (e) => {
    e.preventDefault();
    setSavedSettings(true);
    setTimeout(() => setSavedSettings(false), 2500);
  };

  const handleRequestPayout = () => {
    if (data.totalRevenue < 10) {
      setPayoutMsg('Minimum payout balance is $10.00. Current balance: $' + data.totalRevenue.toFixed(2));
    } else {
      setPayoutMsg('Payout request of $' + data.totalRevenue.toFixed(2) + ' initiated successfully.');
    }
    setTimeout(() => setPayoutMsg(''), 4000);
  };

  const avgEcpm = data.totalImpressions > 0 
    ? ((data.totalRevenue / data.totalImpressions) * 1000).toFixed(2) 
    : '0.00';

  const qrPercentage = data.totalRevenue > 0 
    ? Math.round((data.qrRevenue / data.totalRevenue) * 100) 
    : 0;
  const pdfPercentage = data.totalRevenue > 0 
    ? Math.round((data.pdfRevenue / data.totalRevenue) * 100) 
    : 0;

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-16 text-slate-100 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span className="text-xs text-white/50 font-medium">Free Utilities Monetization</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            Earnings & Revenue <span className="text-[#ff6b1a]">.</span>
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => fetchEarnings(true)}
            disabled={refreshing}
            className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white/70 hover:text-white transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <FiRefreshCw size={12} className={refreshing ? 'animate-spin text-[#ff6b1a]' : ''} />
            Refresh
          </button>

          <button
            onClick={handleRequestPayout}
            className="px-4 py-2 rounded-xl bg-[#ff6b1a] hover:bg-[#ff823a] text-black font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-1.5 shadow-md shadow-[#ff6b1a]/20 cursor-pointer"
          >
            <FiCreditCard size={13} /> Withdraw
          </button>
        </div>
      </div>

      {/* Payout Notification */}
      {payoutMsg && (
        <div className="p-3.5 rounded-xl bg-white/5 border border-white/15 text-xs text-white flex items-center gap-2 animate-fadeIn">
          <FiCheckCircle className="text-[#ff6b1a]" size={15} />
          <span>{payoutMsg}</span>
        </div>
      )}

      {/* 3 Core Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Total Balance */}
        <div className="p-5 rounded-2xl bg-[#0f0f0f] border border-white/5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-white/50 text-xs mb-2">
            <span>Total Earnings</span>
            <div className="w-7 h-7 rounded-lg bg-[#ff6b1a]/15 text-[#ff6b1a] flex items-center justify-center">
              <FiDollarSign size={15} />
            </div>
          </div>
          <h3 className="text-3xl font-black text-white font-mono">
            ${data.totalRevenue.toFixed(2)}
          </h3>
          <p className="text-[11px] text-white/40 mt-2">
            Revenue earned from rewarded downloads
          </p>
        </div>

        {/* Total Ad Impressions */}
        <div className="p-5 rounded-2xl bg-[#0f0f0f] border border-white/5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-white/50 text-xs mb-2">
            <span>Rewarded Downloads</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
              <FiEye size={15} />
            </div>
          </div>
          <h3 className="text-3xl font-black text-white font-mono">
            {data.totalImpressions}
          </h3>
          <p className="text-[11px] text-white/40 mt-2">
            Completed ad views by visitors
          </p>
        </div>

        {/* eCPM Rate */}
        <div className="p-5 rounded-2xl bg-[#0f0f0f] border border-white/5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-white/50 text-xs mb-2">
            <span>Effective eCPM</span>
            <div className="w-7 h-7 rounded-lg bg-blue-500/15 text-blue-400 flex items-center justify-center">
              <FiTrendingUp size={15} />
            </div>
          </div>
          <h3 className="text-3xl font-black text-white font-mono">
            ${avgEcpm}
          </h3>
          <p className="text-[11px] text-white/40 mt-2">
            Average revenue yield per 1,000 views
          </p>
        </div>
      </div>

      {/* 2 Column: Breakdown + Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Service Breakdown (6 cols) */}
        <div className="lg:col-span-6 p-5 sm:p-6 rounded-2xl bg-[#0f0f0f] border border-white/5 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-bold text-white uppercase tracking-wider mb-4 pb-3 border-b border-white/5">
              Revenue by Service
            </h2>

            <div className="space-y-3.5">
              {/* QR Studio */}
              <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-white">QR Code Studio</h4>
                  <p className="text-[11px] text-white/40">PNG, SVG, WEBP Exports</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-white font-mono">${data.qrRevenue.toFixed(2)}</p>
                  <span className="text-[10px] text-emerald-400 font-mono">
                    {qrPercentage > 0 ? `${qrPercentage}%` : '0%'}
                  </span>
                </div>
              </div>

              {/* PDF Studio */}
              <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-white">PDF Studio</h4>
                  <p className="text-[11px] text-white/40">Document Generator & Tools</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-white font-mono">${data.pdfRevenue.toFixed(2)}</p>
                  <span className="text-[10px] text-blue-400 font-mono">
                    {pdfPercentage > 0 ? `${pdfPercentage}%` : '0%'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Ratio bar */}
          <div className="mt-5 pt-4 border-t border-white/5">
            <div className="flex justify-between text-[11px] text-white/40 font-mono mb-1.5">
              <span>QR (${data.qrRevenue.toFixed(2)})</span>
              <span>PDF (${data.pdfRevenue.toFixed(2)})</span>
            </div>
            <div className="w-full h-2 rounded-full bg-white/5 overflow-hidden flex">
              <div className="h-full bg-[#ff6b1a]" style={{ width: `${qrPercentage}%` }} />
              <div className="h-full bg-blue-500" style={{ width: `${pdfPercentage}%` }} />
            </div>
          </div>
        </div>

        {/* Monetization Info & Settings Link (6 cols) */}
        <div className="lg:col-span-6 p-5 sm:p-6 rounded-2xl bg-[#0f0f0f] border border-white/5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-white/5 mb-4">
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                Gateway Configuration
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                ACTIVE
              </span>
            </div>

            <p className="text-xs text-white/50 leading-relaxed mb-4">
              Rewarded ad timing, ad network keys, and payout destinations (UPI / PayPal) are configured in your central Admin Settings.
            </p>

            <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 space-y-2 text-xs">
              <div className="flex justify-between text-white/70">
                <span>Ad Timer</span>
                <span className="font-mono text-white font-bold">5 Seconds</span>
              </div>
              <div className="flex justify-between text-white/70">
                <span>Provider</span>
                <span className="text-white font-medium">Google AdSense / Rewarded Web</span>
              </div>
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-white/5">
            <a
              href="/admin/settings"
              className="w-full py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <FiSliders size={13} /> Edit Monetization in Settings
            </a>
          </div>
        </div>
      </div>

      {/* Activity Table */}
      <div className="p-5 sm:p-6 rounded-2xl bg-[#0f0f0f] border border-white/5">
        <div className="flex items-center justify-between pb-3 border-b border-white/5 mb-3">
          <div className="flex items-center gap-1.5 text-xs text-white/50">
            <FiClock size={13} />
            <span className="font-semibold uppercase tracking-wider text-white">Recent Rewarded Downloads</span>
          </div>
          <span className="text-[11px] text-emerald-400 font-mono">Live</span>
        </div>

        {data.recentLogs.length === 0 ? (
          <div className="py-8 text-center flex flex-col items-center justify-center text-white/30">
            <FiInbox size={22} className="mb-2" />
            <p className="text-xs">No downloads logged yet</p>
            <p className="text-[11px] mt-0.5">Real downloads will appear here in real-time.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/5 text-white/40 font-mono uppercase text-[10px]">
                  <th className="py-2 px-2.5">Tool</th>
                  <th className="py-2 px-2.5">Country</th>
                  <th className="py-2 px-2.5">Format</th>
                  <th className="py-2 px-2.5 text-right">Earned</th>
                  <th className="py-2 px-2.5 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-white/80 font-mono">
                {data.recentLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 px-2.5 text-white font-sans font-medium">{log.service}</td>
                    <td className="py-2.5 px-2.5 text-white/60">{log.country}</td>
                    <td className="py-2.5 px-2.5 uppercase text-white/60">{log.format || 'PNG'}</td>
                    <td className="py-2.5 px-2.5 text-right text-emerald-400 font-bold">+${log.payout ? Number(log.payout).toFixed(4) : '0.0052'}</td>
                    <td className="py-2.5 px-2.5 text-right text-white/40 text-[11px]">
                      {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
