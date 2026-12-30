import React, { useState, useEffect, useCallback } from 'react';
import {
  Send,
  Key,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ExternalLink,
  LogOut,
  Zap,
  Bot
} from 'lucide-react';
import {
  fetchWorkspaceTelegram,
  connectTelegramBot,
  disconnectTelegramBot
} from '../../lib/workspaceApi';

export default function TelegramView({ isPro = false, onNavigate, onOpenUpgrade, showToast }) {
  const [loading, setLoading] = useState(true);
  const [tg, setTg] = useState({
    botConnected: false,
    botUsername: '',
    botName: '',
    webhookActive: false
  });

  const [botToken, setBotToken] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [statusError, setStatusError] = useState('');
  const [statusSuccess, setStatusSuccess] = useState('');

  const loadTelegram = useCallback(async () => {
    const res = await fetchWorkspaceTelegram();
    if (res.success && res.telegram) {
      setTg(res.telegram);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadTelegram();
  }, [loadTelegram]);

  const handleConnect = async (e) => {
    e.preventDefault();
    setStatusError('');
    setStatusSuccess('');
    if (!botToken.trim()) {
      setStatusError('Paste your Telegram Bot API token from @BotFather.');
      return;
    }
    setConnecting(true);
    const res = await connectTelegramBot(botToken.trim());
    setConnecting(false);
    if (res.success && res.telegram) {
      setTg(res.telegram);
      setBotToken('');
      setStatusSuccess(`Connected @${res.telegram.botUsername} — webhook is live!`);
      if (showToast) showToast(`Telegram @${res.telegram.botUsername} connected`);
    } else {
      setStatusError(res.error || 'Could not verify Telegram Bot API token.');
    }
  };

  const handleDisconnect = async () => {
    if (!confirm('Disconnect this Telegram Bot?')) return;
    setDisconnecting(true);
    const res = await disconnectTelegramBot();
    setDisconnecting(false);
    if (res.success) {
      setTg({ botConnected: false, botUsername: '', botName: '', webhookActive: false });
      setStatusSuccess('');
      if (showToast) showToast('Telegram Bot disconnected');
    }
  };

  if (loading) {
    return (
      <div className="py-16 flex items-center justify-center gap-2 text-xs text-[#7D7A72]">
        <Loader2 className="w-4 h-4 animate-spin" />
        Loading Telegram...
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5 pb-8">
      <div className="bg-white border border-[#EAE8E1] rounded-2xl p-6 space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#EDF9F2] border border-[#CBEFD9] text-[#128C4A] flex items-center justify-center shrink-0">
              <Send className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-[16px] font-semibold text-[#171614] tracking-tight">
                  {tg.botConnected ? `@${tg.botUsername}` : 'Connect Telegram Bot'}
                </h2>
                <span
                  className={`text-[10.5px] font-mono font-semibold px-2.5 py-0.5 rounded-full border ${
                    tg.botConnected
                      ? 'bg-[#EDF9F2] text-[#128C4A] border-[#CBEFD9]'
                      : 'bg-[#FAF9F6] text-[#66635B] border-[#EAE8E1]'
                  }`}
                >
                  {tg.botConnected ? 'LIVE' : 'NOT CONNECTED'}
                </span>
              </div>
              <p className="text-xs text-[#7D7A72] mt-0.5">
                Connect your Telegram Bot API key once — your Automations, Wapp AI, CRM &amp; Analytics run automatically across WhatsApp + Telegram.
              </p>
            </div>
          </div>

          {tg.botConnected && (
            <button
              type="button"
              disabled={disconnecting}
              onClick={handleDisconnect}
              className="px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              {disconnecting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LogOut className="w-3.5 h-3.5" />}
              <span>Disconnect</span>
            </button>
          )}
        </div>

        {/* Connected Summary OR API Token Form */}
        {tg.botConnected ? (
          <div className="p-4 rounded-xl bg-[#EDF9F2] border border-[#CBEFD9] space-y-3">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2 text-xs text-[#0F6E39] font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Bot <strong>@{tg.botUsername}</strong> is live and synced with your workspace.
                </span>
              </div>
              {tg.botUsername && (
                <a
                  href={`https://t.me/${tg.botUsername}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-[#128C4A] hover:underline inline-flex items-center gap-1"
                >
                  <span>Open in Telegram</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            {onNavigate && (
              <div className="flex items-center gap-2 flex-wrap pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('automations')}
                  className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#FAF9F6] border border-[#CBEFD9] text-xs font-semibold text-[#171614] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5 text-[#128C4A]" />
                  <span>Manage Flows (WA + TG)</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('ai')}
                  className="px-3.5 py-2 rounded-xl bg-[#171614] hover:bg-[#2B2A27] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Bot className="w-3.5 h-3.5 text-[#25D366]" />
                  <span>Open Wapp AI</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleConnect} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-[#171614] mb-1.5">
                Telegram Bot API Token (from @BotFather)
              </label>
              <div className="relative">
                <Key className="w-4 h-4 text-[#9A968C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={botToken}
                  onChange={(e) => setBotToken(e.target.value)}
                  placeholder="1234567890:AAHxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#DEDCD4] focus:border-[#171614] focus:bg-white text-xs font-mono outline-none"
                />
              </div>
              <p className="text-[11px] text-[#7D7A72] mt-1.5">
                Open <strong>@BotFather</strong> in Telegram → send <code>/newbot</code> → copy the HTTP API token and paste it above.
              </p>
            </div>

            {statusError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{statusError}</span>
              </div>
            )}
            {statusSuccess && (
              <div className="p-3 rounded-xl bg-[#EDF9F2] border border-[#CBEFD9] text-xs text-[#128C4A] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{statusSuccess}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={connecting || !botToken.trim()}
              className="w-full py-2.5 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {connecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              <span>{connecting ? 'Connecting Bot...' : 'Connect Telegram Bot'}</span>
            </button>
          </form>
        )}

        <div className="pt-3 border-t border-[#F0EFEA] text-[11.5px] text-[#7D7A72]">
          {isPro
            ? 'Pro active: You can run flows combined across WhatsApp + Telegram, or create Telegram-only flows inside Automations.'
            : (
              <>
                All visual automations run combined on WhatsApp + Telegram automatically.{' '}
                {onOpenUpgrade && (
                  <button
                    type="button"
                    onClick={() => onOpenUpgrade('pro')}
                    className="text-[#128C4A] font-semibold hover:underline cursor-pointer"
                  >
                    Upgrade to Pro
                  </button>
                )}{' '}
                to create separate Telegram-only flows.
              </>
            )}
        </div>
      </div>
    </div>
  );
}
