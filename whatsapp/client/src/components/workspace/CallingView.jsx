import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneOff,
  Mic,
  MicOff,
  Sparkles,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  KeyRound,
  Cpu,
  Send,
  Volume2,
  Link2,
  QrCode,
  ShieldCheck
} from 'lucide-react';
import API_BASE from '../../api';

const DEFAULT_LOCAL_CALLING_URL = 'http://localhost:3200';

export default function CallingView({ user, stats, showToast }) {
  const [engineUrl, setEngineUrl] = useState(() => {
    try {
      return localStorage.getItem('wh_local_calling_url') || DEFAULT_LOCAL_CALLING_URL;
    } catch {
      return DEFAULT_LOCAL_CALLING_URL;
    }
  });
  const [engineOnline, setEngineOnline] = useState(false);
  const [checking, setChecking] = useState(true);
  const [waStatus, setWaStatus] = useState(null);
  const [vpsInfo, setVpsInfo] = useState(null);
  const [calls, setCalls] = useState({ ringing: [], active: [], history: [] });
  const [config, setConfig] = useState({
    mode: 'manual',
    autoReplyOnReject: true,
    autoSpeakOnAccept: true,
    businessName: 'Whape',
    systemPrompt: '',
    openrouterModel: 'openrouter/free',
    ttsVoice: 'Samantha',
    ttsRate: 135,
    aiConversationEnabled: true,
    hasOpenrouterKey: false,
    openrouterKeyMasks: []
  });

  // Two-Way Interactive Mic AI Voice Call ("I speak -> hear AI speak back slowly")
  const [micActive, setMicActive] = useState(false);
  const [micStatus, setMicStatus] = useState('Click "Start AI Voice Call" to speak and hear the AI reply.');
  const [aiTranscript, setAiTranscript] = useState([]);
  const [aiTalkInput, setAiTalkInput] = useState('');
  const [aiTalkBusy, setAiTalkBusy] = useState(false);
  const micActiveRef = useRef(false);
  const recognitionRef = useRef(null);
  const audioRef = useRef(null);

  const [orKeyInput, setOrKeyInput] = useState('');
  const [savingCfg, setSavingCfg] = useState(false);
  const [linking, setLinking] = useState(false);
  const [pairingInfo, setPairingInfo] = useState(null);
  const [notice, setNotice] = useState(null);

  // Voice Call OTP state
  const [otpPhone, setOtpPhone] = useState(stats?.profile?.connected_phone || '');
  const [otpCode, setOtpCode] = useState('');
  const [otpStatus, setOtpStatus] = useState(null);
  const [otpBusy, setOtpBusy] = useState(false);

  // Outbound Call-Back & Mid-Call Speak
  const [callTarget, setCallTarget] = useState('');
  const [speakInputs, setSpeakInputs] = useState({});
  const [aiTestResult, setAiTestResult] = useState('');

  const syncedRef = useRef(false);
  const base = engineUrl.replace(/\/+$/, '');

  const callApi = useCallback(
    async (path, opts = {}) => {
      const res = await fetch(`${base}${path}`, {
        headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
        ...opts
      });
      return res.json();
    },
    [base]
  );

  const loadAll = useCallback(async () => {
    try {
      const [hRes, callsRes, cfgRes] = await Promise.all([
        fetch(`${base}/health`, { signal: AbortSignal.timeout(3000) }).then((r) => r.json()),
        fetch(`${base}/api/calls`, { signal: AbortSignal.timeout(3000) }).then((r) => r.json()),
        fetch(`${base}/api/calls/config`, { signal: AbortSignal.timeout(3000) }).then((r) => r.json())
      ]);
      if (hRes?.success) {
        setEngineOnline(true);
        if (hRes.wa) {
          setWaStatus(hRes.wa);
          if (hRes.wa.vpsAccount) {
            setVpsInfo(hRes.wa.vpsAccount);
            if (!otpPhone && hRes.wa.vpsAccount.connectedPhone) {
              setOtpPhone(hRes.wa.vpsAccount.connectedPhone);
            }
          }
        }
      }
      if (callsRes?.success) {
        setCalls({
          ringing: callsRes.ringing || [],
          active: callsRes.active || [],
          history: callsRes.history || []
        });
      }
      if (cfgRes?.success && cfgRes.config) {
        setConfig(cfgRes.config);
      }

      // Auto-sync logged-in VPS user into the desktop calling engine once
      if (hRes?.success && !syncedRef.current && user?.email) {
        syncedRef.current = true;
        fetch(`${base}/api/vps/sync`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            baseUrl: API_BASE || 'https://wapi.5araang.in',
            email: user.email,
            userId: user.id || '',
            connectedPhone: stats?.profile?.connected_phone || ''
          })
        })
          .then((r) => r.json())
          .then((d) => {
            if (d?.success && d.vps) setVpsInfo(d.vps);
          })
          .catch(() => {});
      }
    } catch {
      setEngineOnline(false);
    } finally {
      setChecking(false);
    }
  }, [base, user?.email, user?.id, stats?.profile?.connected_phone, otpPhone]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Live SSE updates from Desktop Calling Engine
  useEffect(() => {
    if (!engineOnline) return;
    let es;
    try {
      es = new EventSource(`${base}/api/calls/events`);
      const refresh = () => loadAll();
      [
        'wa_qr',
        'wa_connected',
        'wa_disconnected',
        'call_incoming',
        'call_active',
        'call_rejected',
        'call_ended',
        'call_spoke',
        'otp_call_placed',
        'otp_call_spoken',
        'otp_verified',
        'vps_synced'
      ].forEach((ev) => es.addEventListener(ev, refresh));
    } catch {
      /* ignore */
    }
    return () => {
      if (es) es.close();
    };
  }, [engineOnline, base, loadAll]);

  const handleLinkVpsDevice = async (method = 'pairing') => {
    setLinking(true);
    setNotice(null);
    setPairingInfo(null);
    try {
      const targetPhone = stats?.profile?.connected_phone || vpsInfo?.connectedPhone || '+27631380530';
      const r = await callApi('/api/vps/link-device', {
        method: 'POST',
        body: JSON.stringify({ method, phone: targetPhone })
      });
      if (r.success) {
        if (method === 'pairing' && r.code) {
          setPairingInfo(r);
          setNotice({ type: 'ok', text: `Pairing code generated for ${r.phone}: ${r.code}` });
        } else {
          setNotice({ type: 'ok', text: 'QR code ready below — scan from WhatsApp Linked Devices.' });
        }
        loadAll();
      } else {
        setNotice({ type: 'err', text: r.error || 'Could not initiate VPS WhatsApp link.' });
      }
    } catch (e) {
      setNotice({ type: 'err', text: e.message || 'Desktop Calling Engine unreachable.' });
    } finally {
      setLinking(false);
    }
  };

  const playWavBase64 = useCallback((b64, onDone) => {
    if (!b64) {
      if (onDone) onDone();
      return;
    }
    try {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      const audio = new Audio(`data:audio/wav;base64,${b64}`);
      audioRef.current = audio;
      audio.onended = () => {
        audioRef.current = null;
        if (onDone) onDone();
      };
      audio.onerror = () => {
        audioRef.current = null;
        if (onDone) onDone();
      };
      audio.play().catch(() => {
        if (onDone) onDone();
      });
    } catch {
      if (onDone) onDone();
    }
  }, []);

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSavingCfg(true);
    setNotice(null);
    try {
      const body = {
        mode: config.mode,
        autoReplyOnReject: config.autoReplyOnReject,
        autoSpeakOnAccept: config.autoSpeakOnAccept,
        businessName: config.businessName,
        systemPrompt: config.systemPrompt,
        openrouterModel: config.openrouterModel,
        ttsRate: Number(config.ttsRate) || 135,
        ttsVoice: config.ttsVoice || 'Samantha',
        aiConversationEnabled: config.aiConversationEnabled !== false
      };
      if (orKeyInput.trim()) body.openrouterApiKey = orKeyInput.trim();
      const r = await callApi('/api/calls/config', { method: 'PUT', body: JSON.stringify(body) });
      if (r.success && r.config) {
        setConfig(r.config);
        setOrKeyInput('');
        setNotice({ type: 'ok', text: `Saved calling config (speech speed: ${r.config.ttsRate || 135} WPM).` });
        if (showToast) showToast('Calling settings saved');
      }
    } finally {
      setSavingCfg(false);
    }
  };

  const handleTestAi = async () => {
    setAiTestResult('Synthesizing slow AI voice preview...');
    try {
      const r = await callApi('/api/calls/test-ai', {
        method: 'POST',
        body: JSON.stringify({ callerName: user?.email?.split('@')[0] || 'Customer' })
      });
      if (r.success) {
        setAiTestResult(
          `[${r.ai.provider}${r.ai.model ? ` · ${r.ai.model}` : ''} · ${r.tts.rate || 135} WPM · ${r.tts.durationMs}ms] "${r.ai.text}"`
        );
        playWavBase64(r.audioWavBase64);
      } else {
        setAiTestResult(`Error: ${r.error}`);
      }
    } catch (e) {
      setAiTestResult(`Error: ${e.message}`);
    }
  };

  const startMicLoop = useCallback(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setMicStatus('Browser SpeechRecognition unsupported here — use Chrome or type below.');
      micActiveRef.current = false;
      setMicActive(false);
      return;
    }
    const rec = new SR();
    rec.lang = 'en-US';
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (ev) => {
      let interim = '';
      let finalStr = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const t = ev.results[i][0]?.transcript || '';
        if (ev.results[i].isFinal) finalStr += t;
        else interim += t;
      }
      const liveText = (finalStr || interim).trim();
      if (liveText) setAiTalkInput(liveText);
      if (interim && !finalStr) {
        setMicStatus(`Listening (live): "${interim.trim()}"`);
      }
      if (finalStr.trim()) {
        setAiTalkInput('');
        runAiTalkTurn(finalStr.trim());
      }
    };
    rec.onerror = (ev) => {
      if (ev.error !== 'no-speech' && ev.error !== 'aborted') {
        setMicStatus(`Mic error: ${ev.error}`);
      }
    };
    rec.onend = () => {
      if (micActiveRef.current && !audioRef.current) {
        setTimeout(() => {
          if (micActiveRef.current && !audioRef.current) startMicLoop();
        }, 200);
      }
    };
    recognitionRef.current = rec;
    try {
      rec.start();
    } catch { /* ignore */ }
  }, []);

  const runAiTalkTurn = async (spokenText) => {
    const clean = String(spokenText || '').trim();
    if (!clean) return;
    setAiTalkBusy(true);
    setMicStatus(`You said: "${clean}" — AI replying...`);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch { /* ignore */ }
    }
    try {
      const activeCallId = calls.active?.[0]?.id;
      const endpoint = activeCallId ? `/api/calls/${activeCallId}/turn` : '/api/calls/ai-talk';
      const r = await callApi(endpoint, {
        method: 'POST',
        body: JSON.stringify({
          text: clean,
          callerName: user?.email?.split('@')[0] || 'Caller'
        })
      });
      if (r.success) {
        setAiTranscript(r.transcript || []);
        setMicStatus(`AI speaking slowly (${r.tts?.rate || 135} WPM)...`);
        playWavBase64(r.audioWavBase64, () => {
          setAiTalkBusy(false);
          if (micActiveRef.current) {
            setMicStatus('Listening — speak now...');
            startMicLoop();
          } else {
            setMicStatus('Done — click "Start AI Voice Call" or type below.');
          }
        });
        loadAll();
        return;
      }
      setMicStatus(`Error: ${r.error || 'AI voice turn failed'}`);
    } catch (err) {
      setMicStatus(`Error: ${err.message}`);
    }
    setAiTalkBusy(false);
    if (micActiveRef.current) startMicLoop();
  };

  const toggleMicCall = () => {
    const next = !micActive;
    micActiveRef.current = next;
    setMicActive(next);
    if (next) {
      setMicStatus('Listening — speak into your mic now...');
      startMicLoop();
    } else {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch { /* ignore */ }
      }
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      setMicStatus('AI voice call stopped.');
    }
  };

  const handleResetAiTalk = async () => {
    await callApi('/api/calls/ai-talk/reset', { method: 'POST', body: JSON.stringify({}) });
    setAiTranscript([]);
    setMicStatus('Conversation cleared.');
  };

  const handleSimulateCall = async () => {
    const r = await callApi('/api/calls/simulate', {
      method: 'POST',
      body: JSON.stringify({ phone: '+919876543210', name: 'Local Test Caller' })
    });
    if (r.success && showToast) showToast(`Simulated incoming call (${r.call.id})`);
    loadAll();
  };

  const handleAccept = async (callId) => {
    const r = await callApi(`/api/calls/${callId}/accept`, {
      method: 'POST',
      body: JSON.stringify({ useAi: true })
    });
    if (r.success && showToast) showToast('Call accepted & AI greeting playing');
    else if (r.error) setNotice({ type: 'err', text: r.error });
    loadAll();
  };

  const handleReject = async (callId) => {
    const r = await callApi(`/api/calls/${callId}/reject`, {
      method: 'POST',
      body: JSON.stringify({ sendReply: true, useAi: true })
    });
    if (r.success && showToast) showToast('Call rejected + AI follow-up sent');
    else if (r.error) setNotice({ type: 'err', text: r.error });
    loadAll();
  };

  const handleSpeak = async (callId) => {
    const text = (speakInputs[callId] || '').trim();
    if (!text) return;
    const r = await callApi(`/api/calls/${callId}/speak`, {
      method: 'POST',
      body: JSON.stringify({ text })
    });
    if (r.success) {
      setSpeakInputs((p) => ({ ...p, [callId]: '' }));
      if (showToast) showToast('Spoke into call');
      loadAll();
    }
  };

  const handleMute = async (callId, muted) => {
    await callApi(`/api/calls/${callId}/mute`, { method: 'POST', body: JSON.stringify({ muted }) });
    loadAll();
  };

  const handleHangup = async (callId) => {
    await callApi(`/api/calls/${callId}/hangup`, { method: 'POST' });
    if (showToast) showToast('Call ended');
    loadAll();
  };

  const handlePlaceCall = async () => {
    if (!callTarget.trim()) return;
    const r = await callApi('/api/calls/place', {
      method: 'POST',
      body: JSON.stringify({ phone: callTarget.trim(), useAi: true })
    });
    if (r.success) {
      if (showToast) showToast(`Calling ${callTarget.trim()}...`);
      setCallTarget('');
      loadAll();
    } else {
      setNotice({ type: 'err', text: r.error || 'Could not place call.' });
    }
  };

  const handleCallOtp = async () => {
    setOtpBusy(true);
    setOtpStatus(null);
    try {
      const r = await callApi('/api/otp/call', {
        method: 'POST',
        body: JSON.stringify({ phone: otpPhone.trim(), email: user?.email || '' })
      });
      if (r.success) {
        setOtpStatus({ type: 'ok', data: r.otpCall });
        if (showToast) showToast('Voice Call OTP initiated!');
        loadAll();
      } else {
        setOtpStatus({ type: 'err', text: r.error || 'Could not place OTP call.' });
      }
    } finally {
      setOtpBusy(false);
    }
  };

  const handleVerifyOtp = async () => {
    setOtpBusy(true);
    try {
      const r = await callApi('/api/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ phone: otpPhone.trim(), code: otpCode.trim() })
      });
      if (r.verified) {
        setOtpStatus({ type: 'verified', text: `Voice OTP verified for ${r.phone}!` });
        setOtpCode('');
        if (showToast) showToast('Voice OTP verified!');
      } else {
        setOtpStatus({ type: 'err', text: r.error || 'Invalid OTP code.' });
      }
    } finally {
      setOtpBusy(false);
    }
  };

  return (
    <div className="w-full max-w-5xl space-y-5 pb-12">
      {/* Header */}
      <div className="rounded-2xl bg-white border border-[#E5E3DC] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-lg font-bold tracking-tight text-[#171614]">Baileys Calling</h1>
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                engineOnline
                  ? 'bg-[#EDF9F2] text-[#128C4A] border-[#CBEFD9]'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              <Cpu className="w-3 h-3" />
              {checking ? 'Checking Desktop Engine...' : engineOnline ? 'Desktop Engine Live (Local RAM)' : 'Desktop Engine Offline'}
            </span>
            {waStatus?.ready && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#EDF9F2] text-[#128C4A] border border-[#CBEFD9]">
                <Phone className="w-3 h-3" />
                Calling Active: {waStatus.phone}
              </span>
            )}
          </div>
          <p className="text-xs text-[#66635B]">
            VoIP call attending runs locally on your desktop so the VPS stays lightweight, while synced with your VPS account (<strong>{vpsInfo?.email || user?.email || 'sarangwalle@gmail.com'}</strong>).
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={loadAll}
            className="px-3 py-2 rounded-xl bg-[#FAF9F6] hover:bg-[#F0EFEA] border border-[#E5E3DC] text-xs font-semibold text-[#171614] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#128C4A]" />
            <span>Refresh</span>
          </button>
          {engineOnline && (
            <button
              type="button"
              onClick={handleSimulateCall}
              className="px-3.5 py-2 rounded-xl bg-[#171614] hover:bg-[#2B2A27] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <PhoneIncoming className="w-3.5 h-3.5 text-[#25D366]" />
              <span>Simulate Call</span>
            </button>
          )}
        </div>
      </div>

      {/* Offline Helper */}
      {!checking && !engineOnline && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-amber-900">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>Local Desktop Calling Engine is not reachable at {base}</span>
          </div>
          <p className="text-xs text-amber-800 leading-relaxed">
            Run this on your Mac to attend calls locally (keeps VoIP RAM usage on your desktop instead of the VPS):
          </p>
          <pre className="p-3 rounded-xl bg-[#141413] text-zinc-100 font-mono text-xs overflow-x-auto">
            cd whatsapp/server-calling-go &amp;&amp; go run .
          </pre>
          <div className="flex items-center gap-2 pt-1">
            <input
              type="text"
              value={engineUrl}
              onChange={(e) => {
                setEngineUrl(e.target.value);
                try {
                  localStorage.setItem('wh_local_calling_url', e.target.value);
                } catch { }
              }}
              className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 font-mono text-xs text-[#171614] w-64 outline-none"
            />
            <button
              type="button"
              onClick={loadAll}
              className="px-3.5 py-1.5 rounded-lg bg-[#171614] text-white text-xs font-semibold cursor-pointer"
            >
              Check engine
            </button>
          </div>
        </div>
      )}

      {notice && (
        <div
          className={`p-3.5 rounded-xl text-xs flex items-center gap-2 border ${
            notice.type === 'ok'
              ? 'bg-[#EDF9F2] border-[#CBEFD9] text-[#128C4A]'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {notice.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{notice.text}</span>
        </div>
      )}

      {engineOnline && (
        <>
          {/* TOP GRID: VPS WHATSAPP LINK + VOICE CALL OTP */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* 1. VPS-Linked WhatsApp Companion Connection */}
            <div className="rounded-2xl bg-white border border-[#E5E3DC] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#EDF9F2] border border-[#CBEFD9] text-[#128C4A] flex items-center justify-center shrink-0">
                    <Link2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-[#171614]">Link VPS WhatsApp to Desktop</h2>
                    <p className="text-[11.5px] text-[#7D7A72]">
                      Account: <span className="font-mono text-[#171614]">{vpsInfo?.email || user?.email}</span> ·{' '}
                      <span className="font-mono text-[#128C4A]">{stats?.profile?.connected_phone || vpsInfo?.connectedPhone || '+27631380530'}</span>
                    </p>
                  </div>
                </div>
              </div>

              <p className="text-xs text-[#66635B] leading-relaxed">
                Links your VPS WhatsApp number as a companion Linked Device on your desktop so VoIP call audio runs on local RAM while your VPS stays online simultaneously.
              </p>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={linking || waStatus?.ready}
                  onClick={() => handleLinkVpsDevice('pairing')}
                  className="px-4 py-2.5 rounded-xl bg-[#171614] hover:bg-[#2B2A27] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {linking ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <KeyRound className="w-3.5 h-3.5 text-[#25D366]" />}
                  <span>Link {stats?.profile?.connected_phone || vpsInfo?.connectedPhone || '+27631380530'} via Code</span>
                </button>
                <button
                  type="button"
                  disabled={linking || waStatus?.ready}
                  onClick={() => handleLinkVpsDevice('qr')}
                  className="px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] hover:bg-[#F0EFEA] border border-[#E5E3DC] disabled:opacity-50 text-xs font-semibold text-[#171614] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>Show QR</span>
                </button>
              </div>

              {pairingInfo?.code && (
                <div className="p-4 rounded-xl bg-[#EDF9F2] border border-[#CBEFD9] space-y-1.5">
                  <div className="text-[11px] font-semibold text-[#128C4A] uppercase tracking-wider">
                    WhatsApp Linked-Device Pairing Code ({pairingInfo.phone})
                  </div>
                  <div className="text-2xl font-mono font-bold tracking-[6px] text-[#171614]">
                    {pairingInfo.code}
                  </div>
                  <p className="text-[11.5px] text-[#0F763E]">{pairingInfo.note}</p>
                </div>
              )}

              {waStatus?.qr && (
                <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] inline-block">
                  <img src={waStatus.qr} alt="Local Baileys Calling QR" className="w-44 h-44 rounded-lg" />
                </div>
              )}

              {/* Outbound Call-Back */}
              <div className="pt-3 border-t border-[#F0EFEA] space-y-2">
                <label className="text-[11px] font-semibold text-[#66635B] uppercase tracking-wider">
                  Place Outbound Call-Back
                </label>
                <div className="flex gap-2">
                  <input
                    type="tel"
                    value={callTarget}
                    onChange={(e) => setCallTarget(e.target.value)}
                    placeholder="+919876543210"
                    className="flex-1 px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] focus:border-[#171614] text-xs font-mono outline-none"
                  />
                  <button
                    type="button"
                    onClick={handlePlaceCall}
                    className="px-4 py-2 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <PhoneCall className="w-3.5 h-3.5" />
                    <span>Call</span>
                  </button>
                </div>
              </div>
            </div>

            {/* 2. Voice Call OTP (Replaces Text OTP) */}
            <div className="rounded-2xl bg-white border border-[#E5E3DC] p-5 space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] text-[#171614] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4 text-[#128C4A]" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-[#171614]">Voice Call OTP</h2>
                  <p className="text-[11.5px] text-[#7D7A72]">
                    Replaces text OTP with a WhatsApp Voice Call that reads a 6-digit code aloud.
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#66635B] mb-1">Recipient Phone</label>
                  <div className="flex gap-2">
                    <input
                      type="tel"
                      value={otpPhone}
                      onChange={(e) => setOtpPhone(e.target.value)}
                      placeholder="+27631380530"
                      className="flex-1 px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] focus:border-[#171614] text-xs font-mono outline-none"
                    />
                    <button
                      type="button"
                      disabled={otpBusy}
                      onClick={handleCallOtp}
                      className="px-4 py-2 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      {otpBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <PhoneCall className="w-3.5 h-3.5" />}
                      <span>Call with OTP</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#66635B] mb-1">Verify Spoken 6-Digit OTP</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="123456"
                      className="flex-1 px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] focus:border-[#171614] text-xs font-mono tracking-[4px] outline-none"
                    />
                    <button
                      type="button"
                      disabled={otpBusy || otpCode.length !== 6}
                      onClick={handleVerifyOtp}
                      className="px-4 py-2 rounded-xl bg-[#171614] hover:bg-[#2B2A27] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer shrink-0"
                    >
                      Verify
                    </button>
                  </div>
                </div>

                {otpStatus && (
                  <div
                    className={`p-3 rounded-xl text-xs font-mono border ${
                      otpStatus.type === 'err'
                        ? 'bg-red-50 border-red-200 text-red-700'
                        : 'bg-[#EDF9F2] border-[#CBEFD9] text-[#128C4A]'
                    }`}
                  >
                    {otpStatus.type === 'ok'
                      ? otpStatus.data?.simulated
                        ? `Local preview call (${otpStatus.data.ttsEngine}, ${otpStatus.data.ttsDurationMs}ms) · Code: ${otpStatus.data.previewCode}`
                        : `Calling ${otpStatus.data.phone} — pick up to hear your 6-digit OTP!`
                      : otpStatus.text}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* LIVE RINGING & ACTIVE CALLS */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-2xl bg-white border border-[#E5E3DC] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#171614] flex items-center gap-2">
                  <PhoneIncoming className="w-4 h-4 text-[#128C4A]" />
                  <span>Ringing Calls ({calls.ringing.length})</span>
                </h2>
              </div>
              {calls.ringing.length === 0 ? (
                <p className="text-xs text-[#7D7A72] py-4">No incoming calls ringing right now.</p>
              ) : (
                <div className="space-y-2.5">
                  {calls.ringing.map((c) => (
                    <div key={c.id} className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-[#171614]">{c.name || c.phone}</div>
                          <div className="text-[11px] font-mono text-[#7D7A72]">{c.phone}</div>
                        </div>
                        <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                          {c.isVideo ? 'Video' : 'Voice'}{c.simulated ? ' · Simulated' : ''}
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleAccept(c.id)}
                          className="flex-1 py-2 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>Take / Accept</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReject(c.id)}
                          className="flex-1 py-2 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <PhoneOff className="w-3.5 h-3.5" />
                          <span>Reject + AI Reply</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-white border border-[#E5E3DC] p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#171614] flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-[#128C4A]" />
                <span>Active Calls ({calls.active.length})</span>
              </h2>
              {calls.active.length === 0 ? (
                <p className="text-xs text-[#7D7A72] py-4">No active calls.</p>
              ) : (
                <div className="space-y-2.5">
                  {calls.active.map((c) => (
                    <div key={c.id} className="p-3.5 rounded-xl bg-[#EDF9F2]/50 border border-[#CBEFD9] space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-[#171614]">{c.name || c.phone}</div>
                          <div className="text-[11px] font-mono text-[#128C4A]">
                            {c.lastSpoken ? `Spoke: "${c.lastSpoken.text}"` : c.status}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleMute(c.id, !c.muted)}
                            className="p-2 rounded-lg bg-white border border-[#E5E3DC] text-[#171614] cursor-pointer"
                            title={c.muted ? 'Unmute' : 'Mute'}
                          >
                            {c.muted ? <MicOff className="w-3.5 h-3.5 text-red-600" /> : <Mic className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleHangup(c.id)}
                            className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <PhoneOff className="w-3.5 h-3.5" />
                            <span>End</span>
                          </button>
                        </div>
                      </div>
                      <div className="space-y-1.5 max-h-32 overflow-y-auto">
                        {(c.transcript || []).slice(-5).map((t, idx) => (
                          <div
                            key={idx}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-mono border ${
                              t.role === 'user'
                                ? 'bg-white border-[#E5E3DC] text-[#171614]'
                                : 'bg-[#EDF9F2] border-[#CBEFD9] text-[#128C4A]'
                            }`}
                          >
                            <strong>{t.role === 'user' ? 'Caller (STT)' : 'AI'}:</strong> {t.text}
                          </div>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={speakInputs[c.id] || ''}
                          onChange={(e) => setSpeakInputs((p) => ({ ...p, [c.id]: e.target.value }))}
                          placeholder="Type what to speak live into call..."
                          className="flex-1 px-3 py-1.5 rounded-lg bg-white border border-[#DEDCD4] text-xs outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleSpeak(c.id)}
                          className="px-3 py-1.5 rounded-lg bg-[#171614] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Send className="w-3 h-3" />
                          <span>Speak</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* TWO-WAY LIVE AI VOICE CALL ("I SPEAK -> HEAR AI SPEAK BACK SLOWLY") */}
          <div className="rounded-2xl bg-white border border-[#E5E3DC] p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#EDF9F2] border border-[#CBEFD9] text-[#128C4A] flex items-center justify-center shrink-0">
                  <Mic className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-[#171614]">
                    Two-Way AI Voice Call (Speak &amp; Hear AI Reply)
                  </h2>
                  <p className="text-[11.5px] text-[#7D7A72]">
                    Speak into your mic — AI listens, generates a reply, and speaks back slowly ({config.ttsRate || 135} WPM) through your speakers &amp; active WhatsApp call.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={toggleMicCall}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    micActive
                      ? 'bg-red-600 hover:bg-red-700 text-white'
                      : 'bg-[#128C4A] hover:bg-[#0F763E] text-white'
                  }`}
                >
                  {micActive ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                  <span>{micActive ? 'Stop AI Mic Call' : 'Start AI Voice Call'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetAiTalk}
                  className="px-3 py-2 rounded-xl bg-[#FAF9F6] hover:bg-[#F0EFEA] border border-[#E5E3DC] text-xs font-semibold text-[#66635B] cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="text-xs font-mono text-[#128C4A] bg-[#FAF9F6] border border-[#EAE8E1] rounded-xl px-3.5 py-2">
              {micStatus}
            </div>

            {aiTranscript.length > 0 && (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {aiTranscript.map((t, i) => (
                  <div
                    key={i}
                    className={`p-3 rounded-xl border text-xs ${
                      t.role === 'user'
                        ? 'bg-[#FAF9F6] border-[#E5E3DC] text-[#171614]'
                        : 'bg-[#EDF9F2] border-[#CBEFD9] text-[#171614]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10.5px] font-mono text-[#7D7A72] mb-1">
                      <span className="font-semibold text-[#171614]">
                        {t.role === 'user' ? 'You spoke' : 'AI replied'}
                      </span>
                      <span>
                        {t.role === 'assistant' ? `${t.provider || 'ai'} · ${t.ttsRate || 135} WPM` : 'mic'}
                      </span>
                    </div>
                    <div className="leading-relaxed">{t.text}</div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex gap-2">
              <input
                type="text"
                value={aiTalkInput}
                onChange={(e) => setAiTalkInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && aiTalkInput.trim()) {
                    const txt = aiTalkInput.trim();
                    setAiTalkInput('');
                    runAiTalkTurn(txt);
                  }
                }}
                placeholder="Or type what you say and hear the AI speak back..."
                className="flex-1 px-3.5 py-2 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] focus:border-[#171614] text-xs outline-none"
              />
              <button
                type="button"
                disabled={aiTalkBusy || !aiTalkInput.trim()}
                onClick={() => {
                  const txt = aiTalkInput.trim();
                  setAiTalkInput('');
                  runAiTalkTurn(txt);
                }}
                className="px-4 py-2 rounded-xl bg-[#171614] hover:bg-[#2B2A27] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {aiTalkBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Volume2 className="w-3.5 h-3.5 text-[#25D366]" />}
                <span>Speak &amp; Hear AI</span>
              </button>
            </div>
          </div>

          {/* OPENROUTER CALL AI SETTINGS */}
          <form onSubmit={handleSaveConfig} className="rounded-2xl bg-white border border-[#E5E3DC] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#128C4A]" />
                <h2 className="text-sm font-semibold text-[#171614]">Call Mode, Audio Speed &amp; OpenRouter Key</h2>
              </div>
              {config.hasOpenrouterKey && (
                <span className="text-[11px] font-mono text-[#128C4A] bg-[#EDF9F2] border border-[#CBEFD9] px-2.5 py-0.5 rounded-full">
                  Router Key Synced ({config.openrouterKeyMasks?.join(', ')})
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-[11px] font-medium text-[#66635B] mb-1">Incoming Call Mode</label>
                <select
                  value={config.mode}
                  onChange={(e) => setConfig({ ...config, mode: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] text-xs outline-none"
                >
                  <option value="manual">Manual (Ring → Take or Reject)</option>
                  <option value="auto_accept">Auto-Accept (Two-Way AI Voice)</option>
                  <option value="auto_reject">Auto-Reject (+ AI WhatsApp Reply)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#66635B] mb-1">
                  Audio Speed: <strong className="text-[#171614]">{config.ttsRate || 135} WPM</strong>{' '}
                  <span className="text-[#128C4A]">
                    ({(config.ttsRate || 135) <= 120 ? 'Very Slow' : (config.ttsRate || 135) <= 145 ? 'Slow & Clear' : 'Normal'})
                  </span>
                </label>
                <input
                  type="range"
                  min={100}
                  max={180}
                  step={5}
                  value={config.ttsRate || 135}
                  onChange={(e) => setConfig({ ...config, ttsRate: Number(e.target.value) })}
                  className="w-full accent-[#128C4A] mt-2"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#66635B] mb-1">Voice</label>
                <select
                  value={config.ttsVoice || 'Samantha'}
                  onChange={(e) => setConfig({ ...config, ttsVoice: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] text-xs outline-none"
                >
                  <option value="Samantha">Samantha (US)</option>
                  <option value="Rishi">Rishi (Indian English)</option>
                  <option value="Daniel">Daniel (UK)</option>
                  <option value="Karen">Karen (AU)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-medium text-[#66635B] mb-1">OpenRouter Model</label>
                <input
                  type="text"
                  value={config.openrouterModel}
                  onChange={(e) => setConfig({ ...config, openrouterModel: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] text-xs font-mono outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#66635B] mb-1">Override OpenRouter Key</label>
                <input
                  type="password"
                  value={orKeyInput}
                  onChange={(e) => setOrKeyInput(e.target.value)}
                  placeholder={config.hasOpenrouterKey ? 'Synced from VPS — enter to replace' : 'sk-or-v1-...'}
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] text-xs font-mono outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-mono text-[#66635B] truncate max-w-xl">{aiTestResult}</div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTestAi}
                  className="px-3.5 py-2 rounded-xl bg-[#FAF9F6] hover:bg-[#F0EFEA] border border-[#E5E3DC] text-xs font-semibold text-[#171614] cursor-pointer"
                >
                  Test &amp; Hear Slow Voice
                </button>
                <button
                  type="submit"
                  disabled={savingCfg}
                  className="px-4 py-2 rounded-xl bg-[#171614] hover:bg-[#2B2A27] text-white text-xs font-semibold cursor-pointer"
                >
                  {savingCfg ? 'Saving...' : 'Save Settings'}
                </button>
              </div>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
