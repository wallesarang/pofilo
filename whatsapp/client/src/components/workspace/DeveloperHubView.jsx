import React, { useState } from 'react';
import {
  Key,
  Sparkles,
  Clock,
  BookOpen,
  RefreshCw,
  Copy,
  Check,
  Smartphone,
  Terminal,
  ShieldCheck
} from 'lucide-react';
import ApiKeysManager from '../ApiKeysManager';
import NpmSdkSection from '../NpmSdkSection';
import ApiDocs from '../ApiDocs';
import MessageLogs from '../MessageLogs';

export default function DeveloperHubView({
  keys = [],
  loadingKeys = false,
  logs = [],
  loadingLogs = false,
  hasOwnDevice = false,
  sseConnected = false,
  activeKey,
  onCreateKey,
  onRevokeKey,
  onUpdateKey,
  onOpenGenerateKey,
  onRefreshLogs,
  onNavigate,
  showToast
}) {
  const [devTab, setDevTab] = useState('whatsapp'); // 'whatsapp' | 'ai' | 'logs' | 'docs'
  const [aiLang, setAiLang] = useState('curl');
  const [copiedId, setCopiedId] = useState('');

  const waKeys = keys.filter((k) => (k.scope || (String(k.key_prefix || '').startsWith('wh_ai_') ? 'ai' : 'whatsapp')) === 'whatsapp');
  const aiKeys = keys.filter((k) => (k.scope || (String(k.key_prefix || '').startsWith('wh_ai_') ? 'ai' : 'whatsapp')) === 'ai');

  const copySnippet = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(''), 1800);
    if (showToast) showToast('Copied to clipboard');
  };

  const waQuickSend = `curl -X POST https://wapi.5araang.in/api/v1/send \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: wh_live_YOUR_SECRET_KEY" \\
  -d '{"phone": "+919876543210", "message": "Hello from Whape!"}'`;

  const aiSnippets = {
    curl: `curl -X POST https://wapi.5araang.in/api/v1/ai/chat \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: wh_ai_YOUR_AI_KEY" \\
  -d '{
    "message": "Summarize our return policy in 2 lines.",
    "systemPrompt": "Be concise and helpful."
  }'`,
    node: `const res = await fetch("https://wapi.5araang.in/api/v1/ai/chat", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-API-Key": process.env.WHAPE_AI_API_KEY
  },
  body: JSON.stringify({
    message: "Summarize our return policy in 2 lines.",
    systemPrompt: "Be concise and helpful."
  })
});
const data = await res.json();
console.log(data.reply);`,
    python: `import requests

res = requests.post(
    "https://wapi.5araang.in/api/v1/ai/chat",
    headers={
        "Content-Type": "application/json",
        "X-API-Key": "wh_ai_YOUR_AI_KEY",
    },
    json={
        "message": "Summarize our return policy in 2 lines.",
        "systemPrompt": "Be concise and helpful.",
    },
)
print(res.json()["reply"])`
  };

  return (
    <div className="w-full max-w-5xl space-y-5 pb-12">
      {/* Clean Header */}
      <div className="rounded-2xl bg-white border border-[#E5E3DC] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-lg font-bold tracking-tight text-[#171614]">API Keys</h1>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#EDF9F2] text-[#128C4A] border border-[#CBEFD9]">
              <ShieldCheck className="w-3 h-3" />
              Salted Hash Protection
            </span>
          </div>
          <p className="text-xs text-[#66635B]">
            Separate salted keys for <strong>WhatsApp Send API</strong> (message sending only) and <strong>Whape AI API</strong>.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate && onNavigate('device')}
          className={`px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 self-start sm:self-center cursor-pointer ${
            hasOwnDevice
              ? 'bg-[#EDF9F2] border-[#CBEFD9] text-[#128C4A]'
              : 'bg-[#FAF9F6] border-[#E5E3DC] text-[#171614]'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>{hasOwnDevice ? 'WhatsApp Connected' : 'Connect WhatsApp'}</span>
        </button>
      </div>

      {/* Clean Navigation Tabs (No Webhooks / Buttons tab, No 2FA/CORS clutter) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {[
          { id: 'whatsapp', label: `WhatsApp API (${waKeys.length})`, icon: Key },
          { id: 'ai', label: `AI API Key (${aiKeys.length})`, icon: Sparkles },
          { id: 'logs', label: `Dispatch Log (${logs.length})`, icon: Clock },
          { id: 'docs', label: 'README & SDKs', icon: BookOpen }
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setDevTab(t.id)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer border ${
                devTab === t.id
                  ? 'bg-[#171614] text-white border-[#171614]'
                  : 'bg-white text-[#66635B] hover:text-[#171614] border-[#E5E3DC]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: WHATSAPP SEND-ONLY API KEYS */}
      {devTab === 'whatsapp' && (
        <div className="space-y-5">
          <ApiKeysManager
            keys={keys}
            loading={loadingKeys}
            scope="whatsapp"
            onCreateKey={onCreateKey}
            onRevokeKey={onRevokeKey}
            onUpdateKey={onUpdateKey}
            hasOwnDevice={hasOwnDevice}
          />

          {/* Compact Send-Only Quick Example */}
          <div className="rounded-2xl bg-[#141413] text-white overflow-hidden border border-[#2A2926]">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-mono text-white/80">
                <Terminal className="w-3.5 h-3.5 text-[#25D366]" />
                <span>POST /api/v1/send · Send Message Only</span>
              </div>
              <button
                type="button"
                onClick={() => copySnippet(waQuickSend, 'wa_quick')}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedId === 'wa_quick' ? <Check className="w-3 h-3 text-[#25D366]" /> : <Copy className="w-3 h-3" />}
                <span>{copiedId === 'wa_quick' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <pre className="p-4 text-xs font-mono text-zinc-200 overflow-x-auto leading-relaxed">
              <code>{waQuickSend}</code>
            </pre>
          </div>
        </div>
      )}

      {/* TAB 2: DEDICATED AI API KEYS */}
      {devTab === 'ai' && (
        <div className="space-y-5">
          <ApiKeysManager
            keys={keys}
            loading={loadingKeys}
            scope="ai"
            onCreateKey={onCreateKey}
            onRevokeKey={onRevokeKey}
            onUpdateKey={onUpdateKey}
            hasOwnDevice={hasOwnDevice}
          />

          {/* AI API Key Usage Snippet */}
          <div className="rounded-2xl bg-[#141413] text-white overflow-hidden border border-[#2A2926]">
            <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-mono text-white/85">
                <Sparkles className="w-3.5 h-3.5 text-[#25D366]" />
                <span>POST /api/v1/ai/chat · Whape AI API</span>
              </div>
              <div className="flex items-center gap-1.5">
                {['curl', 'node', 'python'].map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setAiLang(lang)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-mono uppercase cursor-pointer ${
                      aiLang === lang ? 'bg-white text-[#171614] font-semibold' : 'bg-white/10 text-white/75 hover:bg-white/20'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => copySnippet(aiSnippets[aiLang], 'ai_quick')}
                  className="ml-1 px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[11px] inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedId === 'ai_quick' ? <Check className="w-3 h-3 text-[#25D366]" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedId === 'ai_quick' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
            <pre className="p-4 text-xs font-mono text-zinc-200 overflow-x-auto leading-relaxed">
              <code>{aiSnippets[aiLang]}</code>
            </pre>
          </div>
        </div>
      )}

      {/* TAB 3: DISPATCH LOG */}
      {devTab === 'logs' && (
        <div className="border border-[#E5E3DC] rounded-2xl p-5 sm:p-6 bg-white">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-[#171614]">Dispatch Log</h3>
              <p className="text-xs text-[#7D7A72]">
                {sseConnected ? 'Live server push enabled — recent WhatsApp API dispatches.' : 'Recent WhatsApp API dispatches.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onRefreshLogs}
              className="px-3 py-1.5 border border-[#E5E3DC] rounded-xl hover:border-[#171614] text-xs font-medium text-[#171614] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>
          <MessageLogs logs={logs} loading={loadingLogs} onRefresh={onRefreshLogs} />
        </div>
      )}

      {/* TAB 4: README + REDESIGNED SDK BELOW IT */}
      {devTab === 'docs' && (
        <div className="space-y-5">
          <ApiDocs />
          <NpmSdkSection activeKey={activeKey} onOpenGenerateKey={onOpenGenerateKey} />
        </div>
      )}
    </div>
  );
}
