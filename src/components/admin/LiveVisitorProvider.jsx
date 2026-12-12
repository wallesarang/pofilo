'use client';
import { useEffect, useRef, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { FiX, FiWifi, FiWifiOff, FiGlobe, FiSmartphone, FiMapPin, FiLink } from 'react-icons/fi';

const SITE_STYLES = {
  portfolio: { label: '5ARAANG', badge: 'bg-[#ff6b1a]/15 text-[#ff6b1a] border-[#ff6b1a]/30', dot: 'bg-[#ff6b1a]' },
  qrwalla: { label: 'QRWALLA', badge: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30', dot: 'bg-emerald-400' },
  whape: { label: 'WHAPE', badge: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30', dot: 'bg-cyan-400' },
  tharoo: { label: 'THAROO', badge: 'bg-violet-500/15 text-violet-400 border-violet-500/30', dot: 'bg-violet-400' },
};

function countryCodeToFlag(code) {
  if (!code || typeof code !== 'string') return '🌐';
  const clean = code.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(clean)) return '🌐';
  return String.fromCodePoint(...[...clean].map((c) => 0x1f1e6 - 65 + c.charCodeAt(0)));
}

export default function LiveVisitorProvider() {
  const [status, setStatus] = useState('connecting'); // connecting | live | offline
  const [toasts, setToasts] = useState([]);
  const [muted, setMuted] = useState(false);
  const timersRef = useRef(new Map());

  useEffect(() => {
    try {
      setMuted(localStorage.getItem('admin_live_toast_muted') === '1');
    } catch {}
  }, []);

  useEffect(() => {
    let active = true;
    let client = null;
    let channel = null;

    const emitStatus = (next) => {
      if (!active) return;
      setStatus(next);
      if (typeof window !== 'undefined') {
        window.__adminWssStatus = next;
        window.dispatchEvent(new CustomEvent('admin:wss-status', { detail: next }));
      }
    };

    const scheduleDismiss = (id) => {
      const existing = timersRef.current.get(id);
      if (existing) clearTimeout(existing);
      const t = setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
        timersRef.current.delete(id);
      }, 9500);
      timersRef.current.set(id, t);
    };

    async function connectWss() {
      try {
        const res = await fetch('/api/admin/realtime-config', { cache: 'no-store' });
        if (!res.ok) {
          emitStatus('offline');
          return;
        }
        const cfg = await res.json();
        if (!active || !cfg?.ready || !cfg.supabaseUrl || !cfg.supabaseAnonKey || !cfg.channel) {
          emitStatus('offline');
          return;
        }

        client = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
          auth: { persistSession: false, autoRefreshToken: false },
          realtime: { params: { eventsPerSecond: 10 } },
        });

        channel = client
          .channel(cfg.channel, { config: { broadcast: { self: true } } })
          .on('broadcast', { event: 'visitor' }, ({ payload }) => {
            if (!active || !payload) return;

            // Broadcast to all admin pages so tables/charts update instantly with 0 Vercel CPU
            window.dispatchEvent(new CustomEvent('admin:live-visitor', { detail: payload }));

            const isMuted = (() => {
              try {
                return localStorage.getItem('admin_live_toast_muted') === '1';
              } catch {
                return false;
              }
            })();

            if (!isMuted) {
              const toastId = payload.id || `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
              setToasts((prev) => [{ ...payload, id: toastId }, ...prev].slice(0, 3));
              scheduleDismiss(toastId);
            }
          })
          .subscribe((subStatus) => {
            if (subStatus === 'SUBSCRIBED') emitStatus('live');
            else if (subStatus === 'CHANNEL_ERROR' || subStatus === 'TIMED_OUT' || subStatus === 'CLOSED') {
              emitStatus('offline');
            }
          });
      } catch {
        emitStatus('offline');
      }
    }

    connectWss();

    return () => {
      active = false;
      timersRef.current.forEach((t) => clearTimeout(t));
      timersRef.current.clear();
      if (client && channel) {
        try {
          client.removeChannel(channel);
        } catch {}
      }
    };
  }, []);

  const dismissToast = (id) => {
    const t = timersRef.current.get(id);
    if (t) {
      clearTimeout(t);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    try {
      localStorage.setItem('admin_live_toast_muted', next ? '1' : '0');
    } catch {}
    if (next) setToasts([]);
  };

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2.5 pointer-events-none max-w-[92vw] sm:max-w-sm">
      {/* Live Visitor Arrival Cards */}
      {toasts.map((v) => {
        const style = SITE_STYLES[v.site] || SITE_STYLES.portfolio;
        const location = [v.city, v.country].filter(Boolean).join(', ') || 'Unknown location';
        const flag = countryCodeToFlag(v.country);

        return (
          <div
            key={v.id}
            className="pointer-events-auto w-full sm:w-[340px] rounded-2xl bg-[#111114]/95 backdrop-blur-xl border border-white/10 shadow-[0_18px_45px_rgba(0,0,0,0.75)] p-3.5 text-xs transition-all"
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${style.dot}`} />
                  <span className={`relative inline-flex rounded-full h-2 w-2 ${style.dot}`} />
                </span>
                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider border ${style.badge}`}>
                  {style.label}
                </span>
                <span className="text-[10px] text-white/40 truncate">
                  {v.isTest ? 'Test Event' : 'Just arrived'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(v.id)}
                className="p-1 rounded-lg text-white/30 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Dismiss visitor toast"
              >
                <FiX size={12} />
              </button>
            </div>

            <div className="space-y-1.5 text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-white font-semibold truncate">
                  <FiMapPin size={11} className="text-[#ff6b1a] shrink-0" />
                  <span>{flag}</span>
                  <span className="truncate">{location}</span>
                </span>
                <span className="px-1.5 py-0.5 rounded bg-white/5 text-white/70 text-[10px] shrink-0">
                  {v.source || 'Direct'}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 text-white/60">
                <span className="flex items-center gap-1.5 truncate">
                  <FiGlobe size={11} className="text-white/35 shrink-0" />
                  <span className="font-mono text-[10px] text-white/80">{v.ip || 'IP hidden'}</span>
                </span>
                <span className="flex items-center gap-1 truncate max-w-[165px]">
                  <FiSmartphone size={11} className="text-white/35 shrink-0" />
                  <span className="truncate">{v.device || 'Device'}{v.browser ? ` · ${v.browser}` : ''}</span>
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-white/45 pt-1 border-t border-white/5 truncate">
                <FiLink size={10} className="shrink-0 text-white/30" />
                <span className="font-mono text-[10px] text-white/70 truncate">{v.page || '/'}</span>
              </div>
            </div>
          </div>
        );
      })}

      {/* Compact WSS Status & Toast Toggle Pill */}
      <button
        type="button"
        onClick={toggleMute}
        title={muted ? 'Live popups muted — click to unmute' : 'WSS Live Feed active — click to mute popups'}
        className="pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#111]/90 border border-white/10 hover:border-white/20 text-[10px] font-medium text-white/60 hover:text-white transition-all shadow-lg cursor-pointer"
      >
        {status === 'live' ? (
          <>
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <FiWifi size={11} className="text-emerald-400" />
            <span className="text-emerald-400 font-semibold">WSS Live</span>
          </>
        ) : status === 'connecting' ? (
          <>
            <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
            <span>WSS Connecting…</span>
          </>
        ) : (
          <>
            <FiWifiOff size={11} className="text-white/30" />
            <span className="text-white/40">WSS Offline</span>
          </>
        )}
        <span className="text-white/20">·</span>
        <span className="text-white/40">{muted ? 'Muted' : 'Popups On'}</span>
      </button>
    </div>
  );
}
