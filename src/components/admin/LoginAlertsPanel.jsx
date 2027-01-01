'use client';

import { useState, useEffect, useCallback } from 'react';

const STATUS_META = {
  success: { label: 'Login OK', classes: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  failed: { label: 'Failed', classes: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  locked: { label: 'Locked Out', classes: 'bg-red-500/15 text-red-300 border-red-500/30' },
  password_check_failed: { label: 'Bad Current PW', classes: 'bg-orange-500/15 text-orange-300 border-orange-500/30' },
};

export default function LoginAlertsPanel() {
  const [alerts, setAlerts] = useState([]);
  const [summary, setSummary] = useState({ total: 0, success: 0, failed: 0, locked: 0 });
  const [emailConfigured, setEmailConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/login-alerts', { cache: 'no-store' });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        throw new Error(data?.error || 'Could not load login alerts.');
      }
      setAlerts(Array.isArray(data.alerts) ? data.alerts : []);
      setSummary(data.summary || { total: 0, success: 0, failed: 0, locked: 0 });
      setEmailConfigured(Boolean(data.emailAlertsConfigured));
    } catch (err) {
      setError(err.message || 'Could not load login alerts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  return (
    <section className="mt-8 rounded-2xl border border-white/10 bg-[#111] p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
        <div>
          <h2 className="text-white text-lg font-bold tracking-tight">Security &amp; Login Alerts</h2>
          <p className="text-white/40 text-xs mt-1">
            Read-only audit log of admin sign-ins, failed attempts, and IP lockouts.
            {' '}
            <span className={emailConfigured ? 'text-emerald-400' : 'text-amber-400'}>
              {emailConfigured ? 'Email alerts active (Resend).' : 'Set RESEND_API_KEY in Vercel to enable email alerts.'}
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={loadAlerts}
          className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-white/70 hover:text-white hover:bg-white/10 transition-colors"
        >
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        <StatBox label="Total Events" value={summary.total} tone="text-white" />
        <StatBox label="Successful" value={summary.success} tone="text-emerald-400" />
        <StatBox label="Failed" value={summary.failed} tone="text-amber-400" />
        <StatBox label="Lockouts" value={summary.locked} tone="text-red-400" />
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-200">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-white/40 text-sm py-6 text-center">Loading login alerts…</p>
      ) : alerts.length === 0 ? (
        <p className="text-white/40 text-sm py-6 text-center">No admin login events recorded yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/10 text-white/40 uppercase tracking-wider">
                <th className="py-2.5 pr-3 font-medium">Status</th>
                <th className="py-2.5 pr-3 font-medium">Time (IST)</th>
                <th className="py-2.5 pr-3 font-medium">IP Address</th>
                <th className="py-2.5 pr-3 font-medium">Location</th>
                <th className="py-2.5 pr-3 font-medium">Attempts</th>
                <th className="py-2.5 font-medium">Device / Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {alerts.slice(0, 30).map((alert) => {
                const meta = STATUS_META[alert.status] || {
                  label: alert.status || 'Event',
                  classes: 'bg-white/10 text-white/70 border-white/20',
                };
                return (
                  <tr key={alert.id || `${alert.timestamp}-${alert.ip}`} className="text-white/75">
                    <td className="py-3 pr-3 whitespace-nowrap">
                      <span className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${meta.classes}`}>
                        {meta.label}
                      </span>
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap text-white/60">{alert.istTime || alert.timestamp}</td>
                    <td className="py-3 pr-3 whitespace-nowrap font-mono text-white/80">{alert.ip || 'unknown'}</td>
                    <td className="py-3 pr-3 whitespace-nowrap text-white/60">{alert.location || 'Unknown'}</td>
                    <td className="py-3 pr-3 whitespace-nowrap text-white/60">{alert.attempts ?? 1}</td>
                    <td className="py-3 text-white/50 max-w-xs truncate" title={`${alert.reason || ''} ${alert.userAgent || ''}`.trim()}>
                      {alert.reason ? `${alert.reason} · ` : ''}{alert.userAgent || 'Unknown'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function StatBox({ label, value, tone }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
      <div className="text-[11px] uppercase tracking-wider text-white/40">{label}</div>
      <div className={`text-xl font-bold mt-1 ${tone}`}>{value}</div>
    </div>
  );
}
