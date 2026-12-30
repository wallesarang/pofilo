import React, { useState } from 'react';
import { Copy, Check, Terminal, Info } from 'lucide-react';

const LANGUAGES = [
  { id: 'curl', label: 'cURL' },
  { id: 'node', label: 'Node.js' },
  { id: 'python', label: 'Python' },
  { id: 'go', label: 'Go' }
];

const ENDPOINTS = [
  {
    id: 'send',
    method: 'POST',
    path: '/api/v1/send',
    title: 'Send WhatsApp Message',
    desc: 'Send a direct WhatsApp message from your connected number. This endpoint is send-only and does not trigger AI replies.',
    params: [
      { field: 'phone', type: 'string', req: 'Yes', desc: 'Recipient phone number with country code (e.g. +919876543210).' },
      { field: 'message', type: 'string', req: 'Yes', desc: 'Plain text message body (up to 4,000 characters).' }
    ],
    response: `{
  "success": true,
  "status": "delivered",
  "recipient": "+919876543210",
  "messageId": "3EB0C8B198A2D7E9F4",
  "timestamp": "2026-12-30T10:30:00Z",
  "quota": {
    "plan": "pro",
    "dailyLimit": 999999999,
    "usedToday": 12,
    "remainingToday": 999999987
  }
}`,
    code: {
      curl: `curl -X POST https://wapi.5araang.in/api/v1/send \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: wh_live_YOUR_SECRET_KEY" \\
  -d '{"phone":"+919876543210","message":"Your order #4821 has shipped."}'`,
      node: `const res = await fetch("https://wapi.5araang.in/api/v1/send", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-API-Key": process.env.WHAPE_API_KEY
  },
  body: JSON.stringify({
    phone: "+919876543210",
    message: "Your order #4821 has shipped."
  })
});
console.log(await res.json());`,
      python: `import requests

res = requests.post(
    "https://wapi.5araang.in/api/v1/send",
    headers={
        "Content-Type": "application/json",
        "X-API-Key": "wh_live_YOUR_SECRET_KEY",
    },
    json={
        "phone": "+919876543210",
        "message": "Your order #4821 has shipped.",
    },
)
print(res.json())`,
      go: `body := []byte(\`{"phone":"+919876543210","message":"Your order #4821 has shipped."}\`)
req, _ := http.NewRequest("POST", "https://wapi.5araang.in/api/v1/send", bytes.NewBuffer(body))
req.Header.Set("Content-Type", "application/json")
req.Header.Set("X-API-Key", "wh_live_YOUR_SECRET_KEY")
resp, _ := http.DefaultClient.Do(req)`
    }
  },
  {
    id: 'channel',
    method: 'POST',
    path: '/api/v1/channel/send',
    title: 'Post to Channel',
    desc: 'Publish an announcement to a WhatsApp Channel (@newsletter JID) using your WhatsApp send key.',
    params: [
      { field: 'channelId', type: 'string', req: 'Yes', desc: 'WhatsApp Channel JID (e.g. 120363199999999999@newsletter).' },
      { field: 'message', type: 'string', req: 'Yes', desc: 'Announcement text to publish.' }
    ],
    response: `{
  "success": true,
  "status": "delivered",
  "recipient": "120363199999999999@newsletter",
  "isChannel": true,
  "messageId": "3EB0C91A..."
}`,
    code: {
      curl: `curl -X POST https://wapi.5araang.in/api/v1/channel/send \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: wh_live_YOUR_SECRET_KEY" \\
  -d '{"channelId":"120363199999999999@newsletter","message":"New catalog is live!"}'`,
      node: `await fetch("https://wapi.5araang.in/api/v1/channel/send", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-API-Key": process.env.WHAPE_API_KEY
  },
  body: JSON.stringify({
    channelId: "120363199999999999@newsletter",
    message: "New catalog is live!"
  })
});`,
      python: `requests.post(
    "https://wapi.5araang.in/api/v1/channel/send",
    headers={"Content-Type": "application/json", "X-API-Key": "wh_live_YOUR_SECRET_KEY"},
    json={"channelId": "120363199999999999@newsletter", "message": "New catalog is live!"},
)`,
      go: `body := []byte(\`{"channelId":"120363199999999999@newsletter","message":"New catalog is live!"}\`)
req, _ := http.NewRequest("POST", "https://wapi.5araang.in/api/v1/channel/send", bytes.NewBuffer(body))`
    }
  },
  {
    id: 'status',
    method: 'GET',
    path: '/api/v1/status',
    title: 'Gateway Status',
    desc: 'Check whether the Whape WhatsApp Gateway API is online.',
    params: [],
    response: `{
  "service": "WhatsApp Developer Gateway (Go)",
  "status": "ONLINE",
  "timestamp": "2026-12-30T10:30:00Z"
}`,
    code: {
      curl: `curl https://wapi.5araang.in/api/v1/status`,
      node: `const res = await fetch("https://wapi.5araang.in/api/v1/status");
console.log(await res.json());`,
      python: `print(requests.get("https://wapi.5araang.in/api/v1/status").json())`,
      go: `resp, _ := http.Get("https://wapi.5araang.in/api/v1/status")`
    }
  }
];

export default function ApiDocs() {
  const [selectedLang, setSelectedLang] = useState('curl');
  const [activeEndpoint, setActiveEndpoint] = useState('send');
  const [copiedId, setCopiedId] = useState(null);

  const ep = ENDPOINTS.find((e) => e.id === activeEndpoint) || ENDPOINTS[0];

  const handleCopy = (id, text) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="rounded-2xl border border-[#E5E3DC] bg-white overflow-hidden font-sans">
      {/* Clean README Header */}
      <div className="p-5 sm:p-6 border-b border-[#EFECE4] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-[#171614] tracking-tight">
            WhatsApp Send API README
          </h3>
          <p className="text-xs text-[#66635B] mt-0.5">
            Base URL: <code className="font-mono text-[#171614] bg-[#FAF9F6] px-1.5 py-0.5 rounded border border-[#EAE8E1]">https://wapi.5araang.in</code> · Header: <code className="font-mono text-[#171614] bg-[#FAF9F6] px-1.5 py-0.5 rounded border border-[#EAE8E1]">X-API-Key</code>
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {LANGUAGES.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setSelectedLang(l.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                selectedLang === l.id
                  ? 'bg-[#171614] text-white'
                  : 'bg-[#FAF9F6] text-[#66635B] hover:text-[#171614] border border-[#E5E3DC]'
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {/* Send-only Scope Note */}
      <div className="px-5 sm:px-6 py-3 bg-[#FAF9F6] border-b border-[#EFECE4] flex items-center gap-2 text-xs text-[#55524B]">
        <Info className="w-4 h-4 text-[#128C4A] shrink-0" />
        <span>
          WhatsApp Developer API keys (<code className="font-mono text-[#171614]">wh_live_...</code>) are <strong>send-only</strong>. Automated AI replies run exclusively inside Wapp AI, Automations &amp; Connectors — not on WhatsApp API documents.
        </span>
      </div>

      {/* Endpoints + Details */}
      <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-4 space-y-2">
          {ENDPOINTS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveEndpoint(item.id)}
              className={`w-full text-left px-3.5 py-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                activeEndpoint === item.id
                  ? 'bg-[#171614] text-white border-[#171614]'
                  : 'bg-[#FAF9F6] text-[#171614] border-[#E5E3DC] hover:bg-white'
              }`}
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">{item.title}</div>
                <div className={`text-[11px] font-mono truncate mt-0.5 ${activeEndpoint === item.id ? 'text-white/70' : 'text-[#7D7A72]'}`}>
                  {item.path}
                </div>
              </div>
              <span
                className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded ${
                  activeEndpoint === item.id
                    ? 'bg-white/15 text-white'
                    : item.method === 'POST'
                      ? 'bg-[#EDF9F2] text-[#128C4A]'
                      : 'bg-blue-50 text-blue-700'
                }`}
              >
                {item.method}
              </span>
            </button>
          ))}

          <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-[11px] font-mono text-[#66635B] space-y-1">
            <div className="font-sans font-semibold text-[#171614] text-xs mb-1.5">Response Codes</div>
            <div><strong className="text-[#128C4A]">200</strong> Message delivered</div>
            <div><strong className="text-[#171614]">400</strong> Missing phone or message</div>
            <div><strong className="text-[#171614]">401</strong> Invalid or revoked key</div>
            <div><strong className="text-[#171614]">403</strong> Wrong key scope</div>
            <div><strong className="text-[#171614]">429</strong> Rate or daily limit reached</div>
            <div><strong className="text-[#171614]">503</strong> WhatsApp disconnected</div>
          </div>
        </div>

        <div className="lg:col-span-8 space-y-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded bg-[#171614] text-white font-mono text-[11px] font-bold">
                {ep.method}
              </span>
              <code className="font-mono text-sm font-semibold text-[#171614]">{ep.path}</code>
            </div>
            <p className="text-xs text-[#66635B] leading-relaxed">{ep.desc}</p>

            {ep.params.length > 0 && (
              <div className="overflow-x-auto border border-[#EAE8E1] rounded-xl">
                <table className="w-full text-left text-xs divide-y divide-[#EAE8E1]">
                  <thead className="bg-[#FAF9F6] font-mono text-[10.5px] text-[#7D7A72] uppercase">
                    <tr>
                      <th className="py-2 px-3.5">Field</th>
                      <th className="py-2 px-3.5">Type</th>
                      <th className="py-2 px-3.5">Required</th>
                      <th className="py-2 px-3.5">Description</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE4] bg-white">
                    {ep.params.map((p) => (
                      <tr key={p.field}>
                        <td className="py-2 px-3.5 font-mono font-semibold text-[#171614]">{p.field}</td>
                        <td className="py-2 px-3.5 font-mono text-[#66635B]">{p.type}</td>
                        <td className="py-2 px-3.5 text-[#171614]">{p.req}</td>
                        <td className="py-2 px-3.5 text-[#66635B]">{p.desc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="rounded-xl bg-[#141413] text-white overflow-hidden">
            <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-white/70">
                <Terminal className="w-3.5 h-3.5 text-[#25D366]" />
                {selectedLang.toUpperCase()} Request
              </span>
              <button
                type="button"
                onClick={() => handleCopy('code', ep.code[selectedLang])}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] text-white cursor-pointer"
              >
                {copiedId === 'code' ? <Check className="w-3 h-3 text-[#25D366]" /> : <Copy className="w-3 h-3" />}
                <span>{copiedId === 'code' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <pre className="p-4 font-mono text-xs text-zinc-200 overflow-x-auto leading-relaxed">
              <code>{ep.code[selectedLang]}</code>
            </pre>
          </div>

          <div className="rounded-xl border border-[#EAE8E1] bg-[#FAF9F6] overflow-hidden">
            <div className="px-4 py-2 border-b border-[#EAE8E1] flex items-center justify-between">
              <span className="text-[11px] font-mono font-semibold text-[#128C4A]">200 OK JSON Response</span>
              <button
                type="button"
                onClick={() => handleCopy('res', ep.response)}
                className="text-[11px] text-[#66635B] hover:text-[#171614] cursor-pointer"
              >
                {copiedId === 'res' ? 'Copied' : 'Copy'}
              </button>
            </div>
            <pre className="p-4 font-mono text-[11.5px] text-[#171614] overflow-x-auto leading-relaxed">
              {ep.response}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
