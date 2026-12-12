import React, { useState } from 'react';
import { Copy, Check, Key, Terminal, ShieldCheck, Layers, Radio, Activity, AlertTriangle } from 'lucide-react';

const LANGUAGES = [
  { id: 'node', label: 'Node.js', install: 'npm install whape' },
  { id: 'python', label: 'Python', install: 'pip install whape' },
  { id: 'php', label: 'PHP', install: 'composer require whape/sdk' },
  { id: 'go', label: 'Go', install: 'go get github.com/sarangwalle/whape' },
  { id: 'rust', label: 'Rust', install: 'cargo add whape' },
  { id: 'flutter', label: 'Flutter', install: 'flutter pub add whape' },
  { id: 'powershell', label: 'PowerShell', install: 'Built-in Invoke-RestMethod' },
  { id: 'curl', label: 'cURL', install: 'macOS / Linux / Git Bash' }
];

const ENDPOINTS = [
  {
    id: 'send',
    method: 'POST',
    path: '/api/v1/send',
    title: 'Send Message',
    desc: 'Send a direct WhatsApp text message to any phone number. Routes exclusively via your own WhatsApp if linked, or via the Shared Admin Pool.',
    params: [
      { field: 'phone', type: 'string', req: 'Yes', desc: 'Recipient number with country code (e.g. +919876543210).' },
      { field: 'message', type: 'string', req: 'Yes', desc: 'Message body text (supports anti-ban codes like -847291-).' },
      { field: 'options', type: 'object', req: 'No', desc: 'Optional { simulateTyping: true, minDelayMs: 1500 }.' }
    ],
    response: `{
  "success": true,
  "status": "delivered",
  "recipient": "+919876543210",
  "messageId": "3EB0C8B198A2D7E9F4",
  "timestamp": "2026-11-25T10:30:00.000Z",
  "quota": {
    "plan": "basic",
    "dailyLimit": 5000,
    "usedToday": 12,
    "remainingToday": 4988
  }
}`,
    code: {
      node: `const res = await fetch("https://wapi.5araang.in/api/v1/send", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-API-Key": process.env.WHAPE_API_KEY
  },
  body: JSON.stringify({
    phone: "+919876543210",
    message: "Your access code is -847291-. Valid for 10 mins."
  })
});
const data = await res.json();
console.log(data);`,
      python: `import requests

res = requests.post(
    "https://wapi.5araang.in/api/v1/send",
    headers={
        "Content-Type": "application/json",
        "X-API-Key": "wh_live_your_key_here",
    },
    json={
        "phone": "+919876543210",
        "message": "Your access code is -847291-. Valid for 10 mins.",
    },
)
print(res.json())`,
      php: `<?php
$ch = curl_init("https://wapi.5araang.in/api/v1/send");
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => [
        "Content-Type: application/json",
        "X-API-Key: wh_live_your_key_here"
    ],
    CURLOPT_POSTFIELDS => json_encode([
        "phone" => "+919876543210",
        "message" => "Your access code is -847291-. Valid for 10 mins."
    ])
]);
echo curl_exec($ch);`,
      go: `package main

import (
    "bytes"
    "fmt"
    "net/http"
)

func main() {
    body := []byte(\`{"phone":"+919876543210","message":"Your access code is -847291-."}\`)
    req, _ := http.NewRequest("POST", "https://wapi.5araang.in/api/v1/send", bytes.NewBuffer(body))
    req.Header.Set("Content-Type", "application/json")
    req.Header.Set("X-API-Key", "wh_live_your_key_here")
    resp, _ := http.DefaultClient.Do(req)
    fmt.Println(resp.Status)
}`,
      rust: `let client = reqwest::Client::new();
let res = client
    .post("https://wapi.5araang.in/api/v1/send")
    .header("X-API-Key", "wh_live_your_key_here")
    .json(&serde_json::json!({
        "phone": "+919876543210",
        "message": "Your access code is -847291-. Valid for 10 mins."
    }))
    .send()
    .await?;`,
      flutter: `import 'dart:convert';
import 'package:http/http.dart' as http;

final res = await http.post(
  Uri.parse('https://wapi.5araang.in/api/v1/send'),
  headers: {
    'Content-Type': 'application/json',
    'X-API-Key': 'wh_live_your_key_here',
  },
  body: jsonEncode({
    'phone': '+919876543210',
    'message': 'Your access code is -847291-. Valid for 10 mins.',
  }),
);`,
      powershell: `Invoke-RestMethod -Uri "https://wapi.5araang.in/api/v1/send" \`
  -Method Post \`
  -Headers @{ "X-API-Key" = "wh_live_your_key_here" } \`
  -ContentType "application/json" \`
  -Body '{"phone":"+919876543210","message":"Your access code is -847291-."}'`,
      curl: `curl -X POST https://wapi.5araang.in/api/v1/send \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: wh_live_your_key_here" \\
  -d '{"phone":"+919876543210","message":"Your access code is -847291-."}'`
    }
  },
  {
    id: 'broadcast',
    method: 'POST',
    path: '/api/v1/broadcast',
    title: 'Broadcast Messages',
    desc: 'Send a message to multiple recipients sequentially with automatic anti-ban pacing and per-recipient delivery reporting.',
    params: [
      { field: 'recipients', type: 'string[]', req: 'Yes', desc: 'Array of phone numbers or WhatsApp group/channel JIDs.' },
      { field: 'message', type: 'string', req: 'Yes', desc: 'Message text to send to every recipient.' }
    ],
    response: `{
  "success": true,
  "batchSize": 2,
  "sent": 2,
  "failed": 0,
  "antiBanPacing": "ENFORCED",
  "results": [
    { "recipient": "+919876543210", "success": true, "messageId": "3EB0A1..." },
    { "recipient": "+919123456789", "success": true, "messageId": "3EB0A2..." }
  ]
}`,
    code: {
      node: `const res = await fetch("https://wapi.5araang.in/api/v1/broadcast", {
  method: "POST",
  headers: { "Content-Type": "application/json", "X-API-Key": process.env.WHAPE_API_KEY },
  body: JSON.stringify({
    recipients: ["+919876543210", "+919123456789"],
    message: "Heads up! Your order is out for delivery today."
  })
});`,
      python: `requests.post(
    "https://wapi.5araang.in/api/v1/broadcast",
    headers={"Content-Type": "application/json", "X-API-Key": "wh_live_your_key_here"},
    json={
        "recipients": ["+919876543210", "+919123456789"],
        "message": "Heads up! Your order is out for delivery today.",
    },
)`,
      php: `curl_setopt($ch, CURLOPT_URL, "https://wapi.5araang.in/api/v1/broadcast");
curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode([
    "recipients" => ["+919876543210", "+919123456789"],
    "message" => "Heads up! Your order is out for delivery today."
]));`,
      go: `body := []byte(\`{"recipients":["+919876543210","+919123456789"],"message":"Order out for delivery!"}\`)
req, _ := http.NewRequest("POST", "https://wapi.5araang.in/api/v1/broadcast", bytes.NewBuffer(body))`,
      rust: `client.post("https://wapi.5araang.in/api/v1/broadcast")
    .header("X-API-Key", "wh_live_your_key_here")
    .json(&serde_json::json!({
        "recipients": ["+919876543210", "+919123456789"],
        "message": "Heads up! Your order is out for delivery today."
    })).send().await?;`,
      flutter: `await http.post(
  Uri.parse('https://wapi.5araang.in/api/v1/broadcast'),
  headers: {'Content-Type': 'application/json', 'X-API-Key': 'wh_live_your_key_here'},
  body: jsonEncode({'recipients': ['+919876543210'], 'message': 'Order out for delivery!'}),
);`,
      powershell: `Invoke-RestMethod -Uri "https://wapi.5araang.in/api/v1/broadcast" -Method Post -Headers @{ "X-API-Key" = "wh_live_your_key_here" } -ContentType "application/json" -Body '{"recipients":["+919876543210"],"message":"Order out for delivery!"}'`,
      curl: `curl -X POST https://wapi.5araang.in/api/v1/broadcast -H "Content-Type: application/json" -H "X-API-Key: wh_live_your_key_here" -d '{"recipients":["+919876543210"],"message":"Order out for delivery!"}'`
    }
  },
  {
    id: 'channel',
    method: 'POST',
    path: '/api/v1/channel/send',
    title: 'Send to Channel',
    desc: 'Post an update directly to a WhatsApp Channel / Newsletter using its @newsletter JID.',
    params: [
      { field: 'channelId', type: 'string', req: 'Yes', desc: 'Newsletter JID (e.g. 120363199999999999@newsletter).' },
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
      node: `await fetch("https://wapi.5araang.in/api/v1/channel/send", {
  method: "POST",
  headers: { "Content-Type": "application/json", "X-API-Key": process.env.WHAPE_API_KEY },
  body: JSON.stringify({ channelId: "120363199999999999@newsletter", message: "New release is live!" })
});`,
      python: `requests.post(
    "https://wapi.5araang.in/api/v1/channel/send",
    headers={"Content-Type": "application/json", "X-API-Key": "wh_live_your_key_here"},
    json={"channelId": "120363199999999999@newsletter", "message": "New release is live!"},
)`,
      php: `curl_setopt($ch, CURLOPT_URL, "https://wapi.5araang.in/api/v1/channel/send");
curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode([
    "channelId" => "120363199999999999@newsletter",
    "message" => "New release is live!"
]));`,
      go: `body := []byte(\`{"channelId":"120363199999999999@newsletter","message":"New release is live!"}\`)
req, _ := http.NewRequest("POST", "https://wapi.5araang.in/api/v1/channel/send", bytes.NewBuffer(body))`,
      rust: `client.post("https://wapi.5araang.in/api/v1/channel/send")
    .header("X-API-Key", "wh_live_your_key_here")
    .json(&serde_json::json!({ "channelId": "120363199999999999@newsletter", "message": "New release is live!" }))
    .send().await?;`,
      flutter: `await http.post(
  Uri.parse('https://wapi.5araang.in/api/v1/channel/send'),
  headers: {'Content-Type': 'application/json', 'X-API-Key': 'wh_live_your_key_here'},
  body: jsonEncode({'channelId': '120363199999999999@newsletter', 'message': 'New release is live!'}),
);`,
      powershell: `Invoke-RestMethod -Uri "https://wapi.5araang.in/api/v1/channel/send" -Method Post -Headers @{ "X-API-Key" = "wh_live_your_key_here" } -ContentType "application/json" -Body '{"channelId":"120363199999999999@newsletter","message":"New release is live!"}'`,
      curl: `curl -X POST https://wapi.5araang.in/api/v1/channel/send -H "Content-Type: application/json" -H "X-API-Key: wh_live_your_key_here" -d '{"channelId":"120363199999999999@newsletter","message":"New release is live!"}'`
    }
  },
  {
    id: 'status',
    method: 'GET',
    path: '/api/v1/status',
    title: 'Gateway Status',
    desc: 'Check live gateway health and anti-ban queue metrics.',
    params: [],
    response: `{
  "service": "WhatsApp Developer Gateway",
  "status": "ONLINE",
  "antiBanQueue": { "active": true, "pending": 0, "processing": false }
}`,
    code: {
      node: `const res = await fetch("https://wapi.5araang.in/api/v1/status");
console.log(await res.json());`,
      python: `print(requests.get("https://wapi.5araang.in/api/v1/status").json())`,
      php: `echo file_get_contents("https://wapi.5araang.in/api/v1/status");`,
      go: `resp, _ := http.Get("https://wapi.5araang.in/api/v1/status")`,
      rust: `let res = reqwest::get("https://wapi.5araang.in/api/v1/status").await?;`,
      flutter: `final res = await http.get(Uri.parse('https://wapi.5araang.in/api/v1/status'));`,
      powershell: `Invoke-RestMethod -Uri "https://wapi.5araang.in/api/v1/status"`,
      curl: `curl https://wapi.5araang.in/api/v1/status`
    }
  }
];

export default function ApiDocs() {
  const [selectedLang, setSelectedLang] = useState('node');
  const [activeEndpoint, setActiveEndpoint] = useState('send');
  const [copiedId, setCopiedId] = useState(null);

  const currentLang = LANGUAGES.find((l) => l.id === selectedLang) || LANGUAGES[0];
  const ep = ENDPOINTS.find((e) => e.id === activeEndpoint) || ENDPOINTS[0];

  const handleCopy = (id, text) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="space-y-8 font-sans">
      {/* Header */}
      <div className="border-b border-[#E5E5E5] pb-6">
        <span className="text-xs font-semibold uppercase tracking-widest text-[#8E8B82]">
          REST API Reference
        </span>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#1A1916] mt-1">
          API Documentation
        </h1>
      </div>

      {/* Global Language Selector Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-[#FAFAFA] border border-[#E5E5E5]">
        <div className="flex flex-wrap gap-1.5">
          {LANGUAGES.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setSelectedLang(l.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                selectedLang === l.id
                  ? 'bg-[#1A1916] text-white shadow-2xs'
                  : 'text-[#6B6860] hover:text-[#1A1916] hover:bg-white'
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
        <span className="text-[11px] font-mono text-[#8E8B82] px-2">
          Setup: <strong className="text-[#1A1916]">{currentLang.install}</strong>
        </span>
      </div>

      {/* Main Split: Sidebar Endpoints + Full Reference */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar */}
        <aside className="lg:col-span-3 space-y-2">
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#8E8B82] px-2 pb-1">
            Endpoints
          </div>
          {ENDPOINTS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveEndpoint(item.id)}
              className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                activeEndpoint === item.id
                  ? 'bg-[#1A1916] text-white border-[#1A1916]'
                  : 'bg-white text-[#1A1916] border-[#E5E5E5] hover:bg-[#FAFAFA]'
              }`}
            >
              <span className="text-xs font-semibold truncate">{item.title}</span>
              <span
                className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                  activeEndpoint === item.id
                    ? 'bg-white/20 text-white'
                    : item.method === 'POST'
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-blue-50 text-blue-700'
                }`}
              >
                {item.method}
              </span>
            </button>
          ))}

          {/* Status Codes Mini Card */}
          <div className="mt-6 p-4 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] space-y-2 text-xs">
            <div className="font-semibold text-[#1A1916] flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
              <span>HTTP Status Codes</span>
            </div>
            <div className="space-y-1 font-mono text-[11px] text-[#6B6860]">
              <div><strong className="text-[#0F9B4B]">200</strong> Delivered</div>
              <div><strong className="text-[#1A1916]">400</strong> Missing phone/message</div>
              <div><strong className="text-[#1A1916]">401</strong> Invalid API key</div>
              <div><strong className="text-[#1A1916]">429</strong> Daily quota reached</div>
              <div><strong className="text-[#1A1916]">503</strong> Own WhatsApp offline</div>
            </div>
          </div>
        </aside>

        {/* Right Content */}
        <div className="lg:col-span-9 space-y-6">
          {/* Endpoint Header & Description */}
          <div className="p-6 rounded-2xl border border-[#E5E5E5] bg-white space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="px-2.5 py-1 rounded-md bg-[#1A1916] text-white font-mono text-xs font-bold">
                {ep.method}
              </span>
              <code className="font-mono text-sm font-semibold text-[#1A1916]">{ep.path}</code>
            </div>
            <p className="text-sm text-[#6B6860] leading-relaxed">{ep.desc}</p>

            {/* Parameters Table */}
            {ep.params.length > 0 && (
              <div className="overflow-x-auto border border-[#E5E5E5] rounded-xl">
                <table className="w-full text-left text-xs divide-y divide-[#E5E5E5]">
                  <thead className="bg-[#FAFAFA] font-mono text-[11px] text-[#8E8B82] uppercase">
                    <tr>
                      <th className="py-2.5 px-4">Field</th>
                      <th className="py-2.5 px-4">Type</th>
                      <th className="py-2.5 px-4">Required</th>
                      <th className="py-2.5 px-4">Description</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E5E5] bg-white">
                    {ep.params.map((p) => (
                      <tr key={p.field}>
                        <td className="py-2.5 px-4 font-mono font-semibold text-[#1A1916]">{p.field}</td>
                        <td className="py-2.5 px-4 font-mono text-[#6B6860]">{p.type}</td>
                        <td className="py-2.5 px-4">{p.req}</td>
                        <td className="py-2.5 px-4 text-[#6B6860]">{p.desc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Code Example Card */}
          <div className="rounded-2xl bg-[#111110] border border-[#2A2A28] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#2A2A28] flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-mono text-white/70">
                <Terminal className="w-3.5 h-3.5 text-[#25D366]" />
                <span>{currentLang.label} · {ep.title}</span>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('code', ep.code[selectedLang])}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs text-white cursor-pointer transition-colors"
              >
                {copiedId === 'code' ? <Check className="w-3.5 h-3.5 text-[#25D366]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedId === 'code' ? 'Copied' : 'Copy Code'}</span>
              </button>
            </div>
            <pre className="p-5 font-mono text-xs text-white/85 overflow-x-auto leading-relaxed">
              {ep.code[selectedLang]}
            </pre>
          </div>

          {/* Response Card */}
          <div className="rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-[#E5E5E5] flex items-center justify-between">
              <span className="text-xs font-mono font-semibold text-[#0F9B4B]">✓ 200 OK Response</span>
              <button
                type="button"
                onClick={() => handleCopy('res', ep.response)}
                className="text-xs text-[#6B6860] hover:text-[#1A1916] cursor-pointer"
              >
                {copiedId === 'res' ? 'Copied' : 'Copy JSON'}
              </button>
            </div>
            <pre className="p-4 font-mono text-xs text-[#1A1916] overflow-x-auto leading-relaxed">
              {ep.response}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
