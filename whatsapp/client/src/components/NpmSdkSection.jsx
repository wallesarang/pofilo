import React, { useState } from 'react';
import { Copy, Check, Terminal, Package, Key } from 'lucide-react';

const SDKS = [
  {
    id: 'node',
    label: 'Node.js',
    install: 'npm install whape-sdk',
    file: 'send.mjs',
    code: (key) => `import { Whape } from 'whape-sdk';

const whape = new Whape({ apiKey: '${key}' });

const res = await whape.send({
  phone: '+919876543210',
  message: 'Your order #4821 has been confirmed.'
});

console.log(res.messageId);`
  },
  {
    id: 'python',
    label: 'Python',
    install: 'pip install whape',
    file: 'send.py',
    code: (key) => `import requests

res = requests.post(
    "https://wapi.5araang.in/api/v1/send",
    headers={
        "Content-Type": "application/json",
        "X-API-Key": "${key}",
    },
    json={
        "phone": "+919876543210",
        "message": "Your order #4821 has been confirmed.",
    },
)
print(res.json())`
  },
  {
    id: 'go',
    label: 'Go',
    install: 'go get github.com/psarang098-ship-it/whape-go',
    file: 'main.go',
    code: (key) => `package main

import (
    "bytes"
    "fmt"
    "net/http"
)

func main() {
    payload := []byte(\`{"phone":"+919876543210","message":"Order #4821 confirmed."}\`)
    req, _ := http.NewRequest("POST", "https://wapi.5araang.in/api/v1/send", bytes.NewBuffer(payload))
    req.Header.Set("Content-Type", "application/json")
    req.Header.Set("X-API-Key", "${key}")
    resp, _ := http.DefaultClient.Do(req)
    fmt.Println(resp.Status)
}`
  },
  {
    id: 'rust',
    label: 'Rust',
    install: 'cargo add whape',
    file: 'main.rs',
    code: (key) => `let res = reqwest::Client::new()
    .post("https://wapi.5araang.in/api/v1/send")
    .header("X-API-Key", "${key}")
    .json(&serde_json::json!({
        "phone": "+919876543210",
        "message": "Your order #4821 has been confirmed."
    }))
    .send()
    .await?;`
  },
  {
    id: 'flutter',
    label: 'Flutter',
    install: 'flutter pub add whape',
    file: 'send.dart',
    code: (key) => `import 'dart:convert';
import 'package:http/http.dart' as http;

final res = await http.post(
  Uri.parse('https://wapi.5araang.in/api/v1/send'),
  headers: {
    'Content-Type': 'application/json',
    'X-API-Key': '${key}',
  },
  body: jsonEncode({
    'phone': '+919876543210',
    'message': 'Your order #4821 has been confirmed.',
  }),
);`
  },
  {
    id: 'curl',
    label: 'cURL',
    install: 'curl (built-in)',
    file: 'send.sh',
    code: (key) => `curl -X POST https://wapi.5araang.in/api/v1/send \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: ${key}" \\
  -d '{"phone":"+919876543210","message":"Your order #4821 has been confirmed."}'`
  }
];

export default function NpmSdkSection({ activeKey, onOpenGenerateKey }) {
  const [selectedId, setSelectedId] = useState('node');
  const [copiedId, setCopiedId] = useState(null);

  const sdk = SDKS.find((s) => s.id === selectedId) || SDKS[0];
  const keyDisplay = activeKey || 'wh_live_YOUR_SECRET_KEY';
  const snippet = sdk.code(keyDisplay);

  const handleCopy = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="rounded-2xl border border-[#E5E3DC] bg-white overflow-hidden">
      {/* Clean SDK README Header */}
      <div className="p-5 sm:p-6 border-b border-[#EFECE4] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] flex items-center justify-center shrink-0 text-[#171614]">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-[#171614] tracking-tight">
              SDK README &amp; Quickstart
            </h3>
            <p className="text-xs text-[#66635B] mt-0.5">
              Drop-in message sending for your backend. Developer keys are strictly send-only (AI replies run in Wapp AI &amp; Connectors).
            </p>
          </div>
        </div>

        {onOpenGenerateKey && (
          <button
            type="button"
            onClick={onOpenGenerateKey}
            className="px-3.5 py-2 rounded-xl bg-[#171614] hover:bg-[#2B2A27] text-white text-xs font-semibold inline-flex items-center gap-1.5 self-start sm:self-center cursor-pointer shrink-0"
          >
            <Key className="w-3.5 h-3.5" />
            <span>New API Key</span>
          </button>
        )}
      </div>

      {/* Language Switcher + Install Command Row */}
      <div className="px-5 sm:px-6 py-3.5 bg-[#FAF9F6] border-b border-[#EFECE4] flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {SDKS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedId(item.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                selectedId === item.id
                  ? 'bg-[#171614] text-white'
                  : 'bg-white text-[#66635B] hover:text-[#171614] border border-[#E5E3DC]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 bg-white border border-[#E5E3DC] rounded-xl px-3 py-1.5">
          <code className="text-[11.5px] font-mono text-[#171614] truncate">{sdk.install}</code>
          <button
            type="button"
            onClick={() => handleCopy(sdk.install, 'install')}
            className="text-[#7D7A72] hover:text-[#171614] cursor-pointer shrink-0"
            title="Copy install command"
          >
            {copiedId === 'install' ? <Check className="w-3.5 h-3.5 text-[#128C4A]" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Clean Code Block */}
      <div className="bg-[#141413] text-white">
        <div className="px-5 py-2.5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-mono text-white/70">
            <Terminal className="w-3.5 h-3.5 text-[#25D366]" />
            <span>{sdk.file}</span>
          </div>
          <button
            type="button"
            onClick={() => handleCopy(snippet, 'code')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-medium text-white cursor-pointer"
          >
            {copiedId === 'code' ? <Check className="w-3.5 h-3.5 text-[#25D366]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedId === 'code' ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
        <pre className="p-5 font-mono text-xs text-zinc-200 overflow-x-auto leading-relaxed">
          <code>{snippet}</code>
        </pre>
      </div>
    </div>
  );
}
