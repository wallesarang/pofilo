import React, { useState } from 'react';
import { api } from '../api';
import { Send, Loader2, CheckCheck, MessageSquare, Copy, Check, Terminal, Sparkles, ArrowRight, AlertTriangle } from 'lucide-react';

export default function QuickSendPlayground({ activeKey, onMessageSent, remaining, dailyLimit = 5, onOpenUpgrade }) {
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [apiKey, setApiKey] = useState(activeKey || '');
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState(null);
  const [error, setError] = useState(null);
  const [copiedCurl, setCopiedCurl] = useState(false);

  // Sync if parent passes new active key
  React.useEffect(() => {
    if (activeKey) setApiKey(activeKey);
  }, [activeKey]);

  const [snippetLang, setSnippetLang] = useState('curl'); // 'curl', 'python', 'php', 'node'

  const snippets = {
    curl: `curl -X POST https://wapi.5araang.in/api/v1/send \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: ${apiKey || 'wh_live_••••••••'}" \\
  -d '{
    "phone": "${phone || '+919876543210'}",
    "message": "${(message || '').replace(/"/g, '\\"')}"
  }'`,

    python: `import requests
res = requests.post("https://wapi.5araang.in/api/v1/send",
  headers={"X-API-Key": "${apiKey || 'wh_live_••••••••'}", "Content-Type": "application/json"},
  json={"phone": "${phone || '+919876543210'}", "message": "${(message || '').replace(/"/g, '\\"')}"}
)
print(res.json())`,

    php: `<?php
$ch = curl_init("https://wapi.5araang.in/api/v1/send");
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_POST, true);
curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode([
  "phone" => "${phone || '+919876543210'}",
  "message" => "${(message || '').replace(/"/g, '\\"')}"
]));
curl_setopt($ch, CURLOPT_HTTPHEADER, [
  "Content-Type: application/json",
  "X-API-Key: ${apiKey || 'wh_live_••••••••'}"
]);
echo curl_exec($ch);`,

    node: `import axios from 'axios';
const res = await axios.post('https://wapi.5araang.in/api/v1/send', {
  phone: '${phone || '+919876543210'}',
  message: '${(message || '').replace(/'/g, "\\'")}'
}, {
  headers: { 'X-API-Key': '${apiKey || 'wh_live_••••••••'}' }
});
console.log(res.data);`
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(snippets[snippetLang]);
    setCopiedCurl(true);
    setTimeout(() => setCopiedCurl(false), 2000);
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!phone.trim()) {
      setError('Please provide a recipient phone number.');
      return;
    }
    if (!message.trim()) {
      setError('Message body cannot be empty.');
      return;
    }
    if (!apiKey.trim()) {
      setError('Please select or paste an API key.');
      return;
    }

    setLoading(true);
    setError(null);
    setResponse(null);

    try {
      const res = await api('/api/v1/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': apiKey.trim()
        },
        body: JSON.stringify({
          phone: phone.trim(),
          message: message.trim()
        })
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Failed to dispatch message');
        setResponse(data);
      } else {
        setResponse(data);
        if (onMessageSent) onMessageSent();
      }
    } catch (err) {
      setError(err.message || 'Network error communicating with gateway server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="border border-[#E5E5E5] rounded-xl bg-white shadow-sm overflow-hidden">
      {/* Header */}
      <div className="p-6 border-b border-[#E5E5E5] flex flex-wrap items-center justify-between gap-4 bg-[#FAFAFA]">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2 h-2 rounded-full bg-[#25D366]" />
            <h2 className="text-[18px] font-semibold text-[#1A1916]">Interactive Test Dispatch</h2>
          </div>
          <p className="text-[13px] text-[#6B6860]">
            Send a real message right now. Watch the live preview update in real-time as you type.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] px-2.5 py-1 rounded bg-white border border-[#E5E5E5] text-[#1A1916] font-medium">
            POST /api/v1/send
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#E5E5E5]">
        {/* Left Form: 7 cols */}
        <div className="lg:col-span-7 p-6 sm:p-7 space-y-5">
          <form onSubmit={handleSend} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="font-mono text-[11px] text-[#6B6860] block mb-1.5 uppercase tracking-wider">
                  Recipient Phone
                </label>
                <input
                  type="text"
                  placeholder="e.g. +91 98765 43210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-[#E5E5E5] rounded-lg font-mono text-[13px] text-[#1A1916] outline-none focus:border-[#1A1916] transition-colors"
                />
              </div>

              <div>
                <label className="font-mono text-[11px] text-[#6B6860] block mb-1.5 uppercase tracking-wider">
                  Active API Key
                </label>
                <input
                  type="text"
                  placeholder="wh_live_..."
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-[#E5E5E5] rounded-lg font-mono text-[13px] text-[#1A1916] outline-none focus:border-[#1A1916] transition-colors"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="font-mono text-[11px] text-[#6B6860] uppercase tracking-wider">
                  Message Body
                </label>
                <span className="font-mono text-[11px] text-[#B0AEA8]">
                  {message.length} characters
                </span>
              </div>
              <textarea
                rows={3}
                placeholder="Type your message text here..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E5E5E5] rounded-lg text-[13.5px] text-[#1A1916] outline-none focus:border-[#1A1916] transition-colors resize-none leading-relaxed"
              />
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-mono text-red-600">
                {error}
              </div>
            )}

            {response && (
              <div className={`p-3 rounded-lg border font-mono text-xs ${response.success
                  ? 'bg-[#ECFBF3] border-[rgba(37,211,102,0.3)] text-[#0F9B4B]'
                  : 'bg-red-50 border-red-200 text-red-600'
                }`}>
                {response.success ? (
                  <div className="space-y-1">
                    <p className="font-semibold">✓ Message accepted & dispatched!</p>
                    <p className="text-[11px] opacity-80">Message ID: {response.messageId || response.id || 'msg_live_ok'}</p>
                  </div>
                ) : (
                  <p>Error: {response.error || 'Failed to dispatch'}</p>
                )}
              </div>
            )}

            {/* Quota Alerts & Upgrade Trigger */}
            {typeof remaining === 'number' && (remaining === 0 || (dailyLimit === 5 && remaining <= 2) || (dailyLimit === 80 && remaining <= 10)) && (
              <div className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${remaining === 0
                  ? 'bg-red-50 border-red-200 text-red-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}>
                <div className="flex items-center gap-2">
                  <AlertTriangle className={`w-4 h-4 shrink-0 ${remaining === 0 ? 'text-red-600' : 'text-amber-600'}`} />
                  <span className="text-xs">
                    {remaining === 0
                      ? 'Daily message limit reached (0 remaining). Quota resets at 00:00 UTC.'
                      : `Only ${remaining} of ${dailyLimit} messages left today.`
                    }
                  </span>
                </div>
                {onOpenUpgrade && (
                  <button
                    type="button"
                    onClick={onOpenUpgrade}
                    className="px-3 py-1.5 rounded-lg bg-[#1A1916] hover:bg-[#2C2B27] text-white text-[11px] font-semibold flex items-center gap-1 shrink-0 transition-all shadow-xs cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3 text-amber-300" />
                    <span>Upgrade</span>
                  </button>
                )}
              </div>
            )}

            <div className="pt-2 flex items-center justify-between gap-3">
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-2.5 rounded-lg bg-[#1A1916] hover:bg-[#2C2B27] disabled:opacity-50 text-white text-[13.5px] font-medium flex items-center gap-2 transition-all shadow-sm"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Sending...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Send Test Message</span>
                  </>
                )}
              </button>
              <span className="text-[12px] text-[#8E8B82]">
                Consumes 1 daily quota credit
              </span>
            </div>
          </form>

          {/* Multi-language code snippet */}
          <div className="mt-4 pt-4 border-t border-[#E5E5E5]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-1 overflow-x-auto">
                {[
                  { id: 'curl', label: 'cURL' },
                  { id: 'python', label: 'Python' },
                  { id: 'php', label: 'PHP' },
                  { id: 'node', label: 'Node.js' }
                ].map(l => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setSnippetLang(l.id)}
                    className={`px-2 py-0.5 rounded text-[11px] font-mono transition-colors cursor-pointer ${snippetLang === l.id
                        ? 'bg-[#1A1916] text-white font-bold'
                        : 'text-[#6B6860] hover:text-[#1A1916] bg-gray-100'
                      }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                className="text-[11px] font-mono text-[#6B6860] hover:text-[#1A1916] flex items-center gap-1 transition-colors self-end sm:self-center cursor-pointer"
              >
                {copiedCurl ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                <span>{copiedCurl ? 'Copied' : `Copy ${snippetLang.toUpperCase()}`}</span>
              </button>
            </div>
            <pre className="p-3 rounded-lg bg-[#F5F5F5] border border-[#E5E5E5] font-mono text-[11.5px] text-[#1A1916] overflow-x-auto leading-relaxed">
              <code>{snippets[snippetLang]}</code>
            </pre>
          </div>
        </div>

        {/* Right Phone Mockup: 5 cols */}
        <div className="lg:col-span-5 p-6 sm:p-7 bg-[#FAFAFA] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E5E5] mb-4">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-[#25D366]/20 flex items-center justify-center text-[#0F9B4B]">
                  <MessageSquare className="w-3.5 h-3.5" />
                </div>
                <div>
                  <p className="text-[12.5px] font-semibold text-[#1A1916] leading-none">
                    {phone || '+91 Handset'}
                  </p>
                  <p className="text-[10px] text-[#0F9B4B] font-mono mt-0.5">online</p>
                </div>
              </div>
              <span className="font-mono text-[10px] text-[#B0AEA8]">Live Handset Simulator</span>
            </div>

            {/* Chat conversation area */}
            <div className="space-y-3 py-2">
              <div className="text-center">
                <span className="font-mono text-[10px] text-[#B0AEA8] bg-white px-2 py-0.5 rounded border border-[#E5E5E5]">
                  TODAY
                </span>
              </div>

              {/* Message Bubble */}
              <div className="bg-white border border-[#E5E5E5] rounded-xl rounded-tl-sm p-4 shadow-sm relative ml-1 max-w-[95%]">
                <p className="text-[13px] text-[#1A1916] leading-relaxed whitespace-pre-wrap break-words">
                  {message || <span className="text-[#B0AEA8] italic">Start typing a message on the left...</span>}
                </p>
                <div className="flex items-center justify-end gap-1 mt-2">
                  <span className="font-mono text-[10px] text-[#B0AEA8]">Just now</span>
                  <CheckCheck className={`w-3.5 h-3.5 ${response?.success ? 'text-[#34B7F1]' : 'text-[#B0AEA8]'}`} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
