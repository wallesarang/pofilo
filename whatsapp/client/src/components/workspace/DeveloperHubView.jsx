import React, { useState, useEffect } from 'react';
import {
  Key,
  Code2,
  Copy,
  Check,
  BookOpen,
  Package,
  Clock,
  Sparkles,
  Plus,
  RefreshCw
} from 'lucide-react';
import ApiKeysManager from '../ApiKeysManager';
import NpmSdkSection from '../NpmSdkSection';
import ApiDocs from '../ApiDocs';
import MessageLogs from '../MessageLogs';
import AntiBanTemplates from '../AntiBanTemplates';

export default function DeveloperHubView({
  keys,
  loadingKeys,
  logs,
  loadingLogs,
  hasOwnDevice,
  activeKey,
  initialConvertDraft,
  onCreateKey,
  onRevokeKey,
  onUpdateKey,
  onOpenGenerateKey,
  onRefreshLogs,
  showToast
}) {
  const [devTab, setDevTab] = useState('convert'); // 'convert' | 'keys' | 'npm' | 'docs' | 'logs' | 'templates'
  const [lang, setLang] = useState('curl'); // 'curl' | 'js' | 'python' | 'php'
  const [phone, setPhone] = useState(initialConvertDraft?.phone || '919876543210');
  const [message, setMessage] = useState(initialConvertDraft?.message || 'Hello! Your order #4821 is confirmed.');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (initialConvertDraft) {
      if (initialConvertDraft.phone) setPhone(initialConvertDraft.phone);
      if (initialConvertDraft.message) setMessage(initialConvertDraft.message);
      setDevTab('convert');
    }
  }, [initialConvertDraft]);

  const apiKeyDisplay = activeKey || 'wh_live_YOUR_API_KEY';
  const safeMsg = JSON.stringify(message);
  const safePhone = JSON.stringify(phone.replace(/[^\d+]/g, '') || '919876543210');

  const snippets = {
    curl: `curl -X POST https://wapi.5araang.in/api/v1/send \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: ${apiKeyDisplay}" \\
  -d '{"phone": ${safePhone}, "message": ${safeMsg}}'`,
    js: `const res = await fetch('https://wapi.5araang.in/api/v1/send', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-API-Key': '${apiKeyDisplay}'
  },
  body: JSON.stringify({
    phone: ${safePhone},
    message: ${safeMsg}
  })
});
const data = await res.json();`,
    python: `import requests

res = requests.post(
    "https://wapi.5araang.in/api/v1/send",
    headers={"X-API-Key": "${apiKeyDisplay}"},
    json={"phone": ${safePhone}, "message": ${safeMsg}}
)
print(res.json())`,
    php: `$ch = curl_init("https://wapi.5araang.in/api/v1/send");
curl_setopt_array($ch, [
  CURLOPT_POST => true,
  CURLOPT_RETURNTRANSFER => true,
  CURLOPT_HTTPHEADER => [
    "Content-Type: application/json",
    "X-API-Key: ${apiKeyDisplay}"
  ],
  CURLOPT_POSTFIELDS => json_encode([
    "phone" => ${safePhone},
    "message" => ${safeMsg}
  ])
]);
$response = curl_exec($ch);`
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(snippets[lang]);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
    if (showToast) showToast('API snippet copied');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold tracking-tight text-[#171614]">
            API Keys &amp; Developer Converter
          </h3>
          <p className="text-[13px] text-[#7D7A72]">
            Convert any WhatsApp message or automation into a ready-to-run REST API call using your key.
          </p>
        </div>

        <button
          onClick={onOpenGenerateKey}
          className="px-4 py-2.5 rounded-xl bg-[#171614] hover:bg-[#2B2A27] text-white text-xs font-semibold inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New API Key</span>
        </button>
      </div>

      {/* Sub Navigation Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {[
          { id: 'convert', label: 'Convert to API', icon: Code2 },
          { id: 'keys', label: `API Keys (${keys.length})`, icon: Key },
          { id: 'logs', label: `Logs (${logs.length})`, icon: Clock },
          { id: 'npm', label: 'NPM SDK', icon: Package },
          { id: 'docs', label: 'REST Docs', icon: BookOpen },
          { id: 'templates', label: 'Anti-Ban Templates', icon: Sparkles }
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setDevTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer border ${
                devTab === t.id
                  ? 'bg-[#171614] text-white border-[#171614]'
                  : 'bg-white text-[#66635B] hover:text-[#171614] border-[#EAE8E1]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: CONVERT TO API + KEYS SUMMARY */}
      {devTab === 'convert' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 rounded-2xl bg-white border border-[#EAE8E1] p-5 space-y-4">
              <div>
                <h4 className="text-[15px] font-semibold text-[#171614]">Instant API converter</h4>
                <p className="text-xs text-[#7D7A72] mt-0.5">
                  Type a phone number and message to generate production code automatically.
                </p>
              </div>

              <div>
                <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">Recipient phone</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs font-mono outline-none focus:border-[#171614] focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">Message payload</label>
                <textarea
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-[13px] outline-none resize-none focus:border-[#171614] focus:bg-white"
                />
              </div>

              <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10.5px] font-mono uppercase text-[#9A968C]">Active API Key</div>
                  <div className="text-xs font-mono text-[#171614] truncate">
                    {activeKey ? `${activeKey.slice(0, 14)}••••••••` : 'No key generated yet'}
                  </div>
                </div>
                <button
                  onClick={onOpenGenerateKey}
                  className="px-3 py-1.5 rounded-lg bg-white border border-[#EAE8E1] hover:border-[#171614] text-xs font-medium text-[#171614] shrink-0 cursor-pointer"
                >
                  {activeKey ? '+ New' : 'Create key'}
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 rounded-2xl bg-[#171614] text-[#F5F4F0] overflow-hidden border border-[#2A2926]">
              <div className="px-4 py-3 border-b border-[#2A2926] flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-1">
                  {[
                    { id: 'curl', label: 'cURL' },
                    { id: 'js', label: 'Node / JS' },
                    { id: 'python', label: 'Python' },
                    { id: 'php', label: 'PHP' }
                  ].map((l) => (
                    <button
                      key={l.id}
                      onClick={() => setLang(l.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-mono transition-colors cursor-pointer ${
                        lang === l.id ? 'bg-[#25D366] text-[#0E2416] font-semibold' : 'text-[#A8A59C] hover:text-white'
                      }`}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>

                <button
                  onClick={handleCopy}
                  className="px-3 py-1.5 rounded-lg bg-[#252420] hover:bg-[#32312C] text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[#25D366]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy code'}</span>
                </button>
              </div>

              <pre className="p-5 text-[12.5px] font-mono leading-relaxed overflow-x-auto text-[#E8E6DF]">
                <code>{snippets[lang]}</code>
              </pre>
            </div>
          </div>

          <ApiKeysManager
            keys={keys}
            loading={loadingKeys}
            onCreateKey={onCreateKey}
            onRevokeKey={onRevokeKey}
            onUpdateKey={onUpdateKey}
            hasOwnDevice={hasOwnDevice}
          />
        </div>
      )}

      {devTab === 'keys' && (
        <ApiKeysManager
          keys={keys}
          loading={loadingKeys}
          onCreateKey={onCreateKey}
          onRevokeKey={onRevokeKey}
          onUpdateKey={onUpdateKey}
          hasOwnDevice={hasOwnDevice}
        />
      )}

      {devTab === 'npm' && (
        <NpmSdkSection
          activeKey={activeKey}
          onOpenGenerateKey={onOpenGenerateKey}
        />
      )}

      {devTab === 'docs' && <ApiDocs />}

      {devTab === 'templates' && <AntiBanTemplates />}

      {devTab === 'logs' && (
        <div className="border border-[#EAE8E1] rounded-2xl p-6 bg-white">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h4 className="text-[15px] font-semibold text-[#171614]">Dispatch History</h4>
              <p className="text-xs text-[#7D7A72]">All outbound messages sent via Workspace or API.</p>
            </div>
            <button
              onClick={onRefreshLogs}
              className="p-2 border border-[#EAE8E1] rounded-xl hover:border-[#171614] text-[#66635B] cursor-pointer"
              title="Refresh logs"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
          <MessageLogs logs={logs} loading={loadingLogs} onRefresh={onRefreshLogs} />
        </div>
      )}
    </div>
  );
}
