import React, { useState } from 'react';
import { 
  Terminal, 
  Copy, 
  Check, 
  Code2, 
  Zap, 
  ShieldCheck, 
  Package, 
  ExternalLink, 
  CheckCircle2, 
  Sparkles,
  ArrowRight,
  Radio,
  Layers
} from 'lucide-react';

// Syntax-aware Colorful Code Tokenizer (VS Code / Mac IDE style)
function renderCodeTokens(code) {
  if (!code) return null;
  const lines = code.split('\n');

  return lines.map((line, lineIdx) => {
    const trimmed = line.trim();
    // Whole-line comments
    if (trimmed.startsWith('//') || trimmed.startsWith('#')) {
      return (
        <div key={lineIdx} className="text-zinc-500 italic font-mono leading-relaxed select-text">
          {line || ' '}
        </div>
      );
    }

    // Tokenizer matching strings, keywords, booleans, numbers, functions, and symbols
    const tokenRegex = /(\/\/.*$|#.*$|'(?:\\'|[^'])*'|"(?:\\"|[^"])*"|`(?:\\`|[^`])*`|\b(?:import|from|const|let|var|await|async|function|export|default|new|return|package|func|def|interface|class|require|print|echo|pub|fn|impl|struct|enum|match|use|final|void|library)\b|\b(?:true|false|null|undefined|Ok|Err|None|Some|nil)\b|\b\d+\b|\b[a-zA-Z0-9_]+(?=\()|[{}()[\]:;,.]|[a-zA-Z0-9_$]+|\s+|[^\s\w{}()[\]:;,.'"`]+)/g;

    const tokens = [];
    let match;
    while ((match = tokenRegex.exec(line)) !== null) {
      tokens.push(match[0]);
    }

    return (
      <div key={lineIdx} className="min-h-[1.4rem] font-mono leading-relaxed select-text">
        {tokens.map((token, tokIdx) => {
          // Trailing comments
          if (token.startsWith('//') || token.startsWith('#')) {
            return <span key={tokIdx} className="text-zinc-500 italic">{token}</span>;
          }
          // Strings: warm amber / soft gold
          if ((token.startsWith("'") && token.endsWith("'")) ||
              (token.startsWith('"') && token.endsWith('"')) ||
              (token.startsWith('`') && token.endsWith('`'))) {
            return <span key={tokIdx} className="text-[#FBBF24]">{token}</span>;
          }
          // Keywords: vivid lavender / purple
          if (/^(import|from|const|let|var|await|async|function|export|default|new|return|package|func|def|interface|class|require|pub|fn|impl|struct|enum|match|use|final|void|library)$/.test(token)) {
            return <span key={tokIdx} className="text-[#C084FC] font-medium">{token}</span>;
          }
          // Booleans & Null: soft rose
          if (/^(true|false|null|undefined|Ok|Err|None|Some|nil)$/.test(token)) {
            return <span key={tokIdx} className="text-[#FB7185] font-medium">{token}</span>;
          }
          // Numbers: warm orange
          if (/^\d+$/.test(token)) {
            return <span key={tokIdx} className="text-[#FB923C]">{token}</span>;
          }
          // cURL flags: coral
          if (/^(-X|-H|-d)$/.test(token)) {
            return <span key={tokIdx} className="text-[#FB7185] font-semibold">{token}</span>;
          }
          // Method / Function calls: sky blue
          const nextChar = line[tokenRegex.lastIndex];
          if (nextChar === '(') {
            return <span key={tokIdx} className="text-[#38BDF8]">{token}</span>;
          }
          // Default text / properties: crisp light gray
          return <span key={tokIdx} className="text-zinc-200">{token}</span>;
        })}
      </div>
    );
  });
}

export default function NpmSdkSection({ activeKey, onOpenGenerateKey }) {
  const [pkgManager, setPkgManager] = useState('npm'); // 'npm', 'pip', 'go', 'flutter', 'rust', 'curl'
  const [langTab, setLangTab] = useState('esm');
  const [copiedCode, setCopiedCode] = useState(null);

  const keyDisplay = activeKey || 'wh_live_your_api_key_here';

  const copyToClipboard = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(id);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const installCommands = {
    npm: 'npm install whape-sdk',
    pip: 'pip install whape',
    go: 'go get github.com/psarang098-ship-it/whape-go@v1.0.0',
    flutter: 'flutter pub add whape',
    rust: 'cargo add whape',
    curl: `curl -X POST https://wapi.5araang.in/api/v1/send -H "X-API-Key: ${keyDisplay}"`
  };

  const handleSelectPkg = (pkg) => {
    setPkgManager(pkg);
    const langMap = {
      npm: 'esm',
      pip: 'python',
      go: 'go',
      flutter: 'flutter',
      rust: 'rust',
      curl: 'curl'
    };
    if (langMap[pkg]) {
      setLangTab(langMap[pkg]);
    }
  };

  const codeSnippets = {
    esm: `import Whape from 'whape-sdk';

// Initialize with Anti-Ban Protection enabled
const whape = new Whape('${keyDisplay}', {
  antiBan: {
    enabled: true,         // Human pacing & typing indicator
    minDelayMs: 1500,      // Minimum delay between sends
    maxDelayMs: 3800,      // Randomized jitter cooldown
    simulateTyping: true   // Simulates WhatsApp typing presence
  }
});

// 1. Send direct transactional message
await whape.send({
  to: '+919876543210',
  text: 'Your verification code is 847291. Valid for 10 minutes.'
});

// 2. Broadcast to WhatsApp Channel / Newsletter
await whape.sendChannel({
  channelId: '120363177995644671@newsletter',
  text: 'Announcement: Version 2.0 release is now live!'
});

// 3. Strict Queue & Safe Broadcast
await whape.broadcast({
  recipients: ['+919876543210', '+919876543211', '+919876543212'],
  message: 'Webinar starts in 15 minutes!',
  onProgress: (p) => console.log(\`[\${p.percent}%] Delivered to \${p.currentRecipient}\`)
});`,

    python: `import whape

# Initialize Whape with Anti-Ban Protection
client = whape.Whape('${keyDisplay}', anti_ban={
    "enabled": True,
    "min_delay_ms": 1500,
    "max_delay_ms": 3800,
    "simulate_typing": True
})

# 1. Send direct transactional message
res = client.send(
    to="+919876543210",
    text="Your verification code is 847291. Valid for 10 minutes."
)
print("Delivered! Message ID:", res.get("messageId"))

# 2. Broadcast to WhatsApp Channel
client.send_channel(
    channel_id="120363177995644671@newsletter",
    text="Announcement: Version 2.0 release is now live!"
)

# 3. Safe broadcast with Anti-Ban pacing & callbacks
summary = client.broadcast(
    recipients=["+919876543210", "+919876543211"],
    message="Webinar starts in 15 minutes!",
    on_progress=lambda p: print(f"[{p['percent']}%] Delivered to {p['current_recipient']}")
)`,

    go: `package main

import (
	"context"
	"fmt"
	"log"

	"github.com/psarang098-ship-it/whape-go"
)

func main() {
	client, err := whape.NewClient("${keyDisplay}")
	if err != nil {
		log.Fatal(err)
	}

	ctx := context.Background()

	// 1. Send direct transactional message
	res, err := client.Send(ctx, "+919876543210", "Your verification code is 847291.")
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println("Delivered! Message ID:", res.MessageID)

	// 2. Broadcast with safe anti-ban pacing
	recipients := []string{"+919876543210", "+919876543211"}
	summary, err := client.Broadcast(ctx, recipients, "Webinar starts in 15 minutes!", func(p whape.BroadcastProgress) {
		fmt.Printf("[%d%%] Sent to %s\\n", p.Percent, p.CurrentRecipient)
	})
	if err != nil {
		log.Fatal(err)
	}
	fmt.Printf("Broadcast: %d sent, %d failed\\n", summary.Sent, summary.Failed)
}`,

    php: `<?php
use Whape\\Whape;

require_once __DIR__ . '/vendor/autoload.php';

$whape = new Whape('${keyDisplay}');

// 1. Send direct transactional WhatsApp message
$res = $whape->send('+919876543210', 'Your verification code is 847291.');
echo "Message ID: " . $res['messageId'] . "\\n";

// 2. Safe broadcast with anti-ban delay pacing
$summary = $whape->broadcast(
    ['+919876543210', '+919876543211'],
    'Webinar starts in 15 minutes!',
    function ($p) {
        echo "[{$p['percent']}%] Sent to {$p['currentRecipient']}\\n";
    }
);

// 3. Post to WhatsApp Channel / Newsletter
$whape->sendChannel('120363177995644671@newsletter', 'Version 2.0 release is now live!');
?>`,

    flutter: `import 'package:whape/whape.dart';

void main() async {
  final whape = Whape('${keyDisplay}');

  // 1. Send direct WhatsApp OTP or notification
  final response = await whape.send(
    to: '+919876543210',
    text: 'Your verification code is 847291. Valid for 10 minutes.',
  );
  print('Delivered! Message ID: \${response['messageId']}');

  // 2. Broadcast with Anti-Ban Pacing
  final summary = await whape.broadcast(
    recipients: ['+919876543210', '+919876543211'],
    message: 'Webinar starts in 15 minutes!',
    onProgress: (p) => print('[\${p.percent}%] Sent to \${p.currentRecipient}'),
  );

  // 3. Post to WhatsApp Channel
  await whape.sendChannel(
    channelId: '120363177995644671@newsletter',
    text: 'Announcement: Version 2.0 is live!',
  );
}`,

    rust: `use whape::WhapeClient;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let client = WhapeClient::new("${keyDisplay}")?;

    // 1. Send direct WhatsApp message
    let res = client.send("+919876543210", "Your OTP is 847291.").await?;
    println!("Delivered! ID: {:?}", res.message_id);

    // 2. Broadcast with safe anti-ban pacing
    let recipients = ["+919876543210", "+919876543211"];
    let summary = client.broadcast(&recipients, "Webinar in 15 mins!").await?;
    println!("Broadcast: {} sent, {} failed", summary.sent, summary.failed);

    // 3. Post to WhatsApp Channel
    client.send_channel("120363177995644671@newsletter", "Version 2.0 is live!").await?;

    Ok(())
}`,

    ts: `import Whape, { SendMessageResponse } from 'whape-sdk';

const whape = new Whape('${keyDisplay}', {
  antiBan: { enabled: true, minDelayMs: 1500, maxDelayMs: 3800 }
});

interface NotificationPayload {
  recipient: string;
  code: string;
}

async function dispatchOtp(payload: NotificationPayload): Promise<SendMessageResponse> {
  return await whape.send({
    to: payload.recipient,
    text: \`Your secure login code is \${payload.code}\`
  });
}

dispatchOtp({ recipient: '+919876543210', code: '847291' })
  .then(res => console.log('Delivered! Message ID:', res.messageId));`,

    curl: `curl -X POST https://wapi.5araang.in/api/v1/send \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: ${keyDisplay}" \\
  -d '{
    "phone": "+919876543210",
    "message": "Your verification code is 847291."
  }'`,

    cjs: `const { Whape } = require('whape-sdk');

// Initialize client
const whape = new Whape('${keyDisplay}');

whape.messages.send({
  phone: '+919876543210',
  message: 'Order #4829 has been packed and dispatched.'
})
.then(res => console.log('Message ID:', res.messageId))
.catch(err => console.error('Dispatch error:', err.message));`
  };

  const filenames = {
    esm: 'send-otp.mjs',
    python: 'send_otp.py',
    go: 'main.go',
    php: 'send_otp.php',
    flutter: 'main.dart',
    rust: 'main.rs',
    ts: 'send-otp.ts',
    curl: 'curl-request.sh',
    cjs: 'send-otp.cjs'
  };

  const getAiPrompt = () => {
    return `You are an expert full-stack developer. Integrate the official Whape WhatsApp Developer Gateway SDK into this project to send WhatsApp OTPs, notifications, and alerts.

1. Official SDK Packages by Ecosystem:
- Node.js / TypeScript: npm install whape-sdk
- Python (FastAPI, Django, Flask): pip install whape
- Go (Golang backend): go get github.com/psarang098-ship-it/whape-go@v1.0.0
- PHP (Laravel, WordPress, Symfony): composer require whape/whape-sdk
- Flutter & Dart: flutter pub add whape
- Rust: cargo add whape

2. Gateway Details:
- Endpoint: https://wapi.5araang.in/api/v1/send
- Channel Endpoint: https://wapi.5araang.in/api/v1/channel/send
- Active API Key: ${keyDisplay}

3. Anti-Ban Pacing & Human Presence Rules:
- Always keep antiBan enabled (minDelayMs: 1500, maxDelayMs: 3800)
- Simulate human typing presence before dispatch
- Enqueue multiple recipients sequentially to prevent WhatsApp ban

4. Implementation Code (Node.js / TypeScript):
\`\`\`typescript
import Whape from 'whape-sdk';

const whape = new Whape('${keyDisplay}', {
  antiBan: { enabled: true, minDelayMs: 1500, maxDelayMs: 3800, simulateTyping: true }
});

// Send direct OTP
await whape.send({
  to: '+919876543210',
  text: 'Your verification code is 847291. Valid for 10 minutes.'
});
\`\`\`

5. Implementation Code (Python):
\`\`\`python
import whape

client = whape.Whape('${keyDisplay}')
client.send(to='+919876543210', text='Your verification code is 847291.')
\`\`\`

Please integrate this cleanly with proper error handling, phone number sanitization, and anti-ban safeguards.`;
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Header Banner */}
      <div className="border border-[#E5E5E5] rounded-2xl p-6 sm:p-8 bg-gradient-to-br from-white via-[#FAFAFA] to-[#F5F5F5] relative overflow-hidden shadow-xs">
        <div className="max-w-3xl relative z-10">
          <div className="flex items-center gap-2 mb-3 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-[#1A1916] text-white">
              <Package className="w-3.5 h-3.5" />
              <span>whape-sdk@1.1.0</span>
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#ECFBF3] text-[#0F9B4B] border border-[#25D366]/30">
              <CheckCircle2 className="w-3 h-3" />
              <span>Official SDKs</span>
            </span>
            <span className="text-[11px] font-mono text-[#8E8B82] hidden sm:inline">
              npm · PyPI · Go · pub.dev · crates.io · REST
            </span>
          </div>

          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1A1916]">
            Official Multi-Platform SDKs &amp; API
          </h2>
          <p className="text-[13.5px] text-[#6B6860] mt-2 leading-relaxed">
            The fastest, most reliable way to integrate WhatsApp OTPs and transactional messaging into your Node.js, Python, Go, Flutter, Rust, or REST backend.
          </p>

          {/* Quick Install Bar & Copy AI Prompt Button in ONE Line */}
          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <div className="flex items-center bg-white border border-[#E5E5E5] rounded-xl overflow-hidden shadow-2xs divide-x divide-[#E5E5E5]">
              <div className="flex bg-[#FAFAFA]">
                {['npm', 'pip', 'go', 'flutter', 'rust', 'curl'].map((pkg) => (
                  <button
                    key={pkg}
                    onClick={() => handleSelectPkg(pkg)}
                    className={`px-3 py-2 text-xs font-mono font-medium transition-colors cursor-pointer ${
                      pkgManager === pkg
                        ? 'bg-white text-[#1A1916] font-bold shadow-2xs'
                        : 'text-[#8E8B82] hover:text-[#1A1916]'
                    }`}
                  >
                    {pkg}
                  </button>
                ))}
              </div>
              <div className="px-3.5 py-2 font-mono text-[13px] text-[#1A1916] flex items-center gap-2 select-all">
                <span className="text-[#8E8B82]">$</span>
                <span>{installCommands[pkgManager]}</span>
              </div>
            </div>

            <button
              onClick={() => copyToClipboard(installCommands[pkgManager], 'install')}
              className="bg-[#1A1916] hover:bg-[#2C2B27] text-white px-3.5 py-2 rounded-xl text-xs font-sans font-semibold flex items-center justify-center gap-1.5 transition-all shadow-xs cursor-pointer shrink-0"
            >
              {copiedCode === 'install' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Command</span>
                </>
              )}
            </button>

            {/* Copy AI Prompt Button - right beside Copy Command on the same line */}
            <button
              onClick={() => copyToClipboard(getAiPrompt(), 'ai')}
              className="bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 px-3.5 py-2 rounded-xl text-xs font-sans font-semibold flex items-center justify-center gap-1.5 transition-all shadow-2xs cursor-pointer shrink-0"
              title="Copy prompt for Cursor, Claude, or ChatGPT"
            >
              {copiedCode === 'ai' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-700">Copied AI Prompt!</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Copy AI Prompt (Cursor / Claude)</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Decorative background mark */}
        <div className="absolute right-4 -bottom-6 select-none opacity-5 pointer-events-none hidden md:block">
          <Terminal className="w-72 h-72 text-[#1A1916]" />
        </div>
      </div>

      {/* Mac Coder Style Code Window (Positioned First) */}
      <div className="border border-[#2C2B27] rounded-2xl bg-[#0F0E0C] text-white overflow-hidden shadow-2xl">
        {/* Mac OS Window Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 bg-[#181714]">
          <div className="flex items-center gap-4">
            {/* 3 Mac traffic lights */}
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-[#FF5F56] border border-[#E0443E]/50 inline-block shadow-2xs" />
              <span className="w-3 h-3 rounded-full bg-[#FFBD2E] border border-[#DEA123]/50 inline-block shadow-2xs" />
              <span className="w-3 h-3 rounded-full bg-[#27C93F] border border-[#1AAB29]/50 inline-block shadow-2xs" />
            </div>

            {/* Active File Tab Title */}
            <div className="flex items-center gap-2 font-mono text-xs text-white/80 bg-white/5 border border-white/10 px-3 py-1 rounded-md">
              <Code2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>{filenames[langTab]}</span>
            </div>
          </div>

          {/* Action buttons on the right */}
          <div className="flex items-center gap-2">
            {!activeKey && (
              <button
                onClick={onOpenGenerateKey}
                className="text-[11px] font-medium text-amber-300 hover:text-amber-200 underline cursor-pointer hidden sm:inline"
              >
                Insert live key
              </button>
            )}

            {/* Copy AI prompt button inside Mac titlebar */}
            <button
              onClick={() => copyToClipboard(getAiPrompt(), 'ai_bar')}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/80 border border-emerald-500/40 text-emerald-300 text-xs font-sans font-medium transition-all cursor-pointer"
            >
              {copiedCode === 'ai_bar' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Prompt Copied!</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Copy AI Prompt</span>
                </>
              )}
            </button>

            {/* Copy code button */}
            <button
              onClick={() => copyToClipboard(codeSnippets[langTab], 'snippet')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-sans font-medium text-white transition-all cursor-pointer border border-white/10"
            >
              {copiedCode === 'snippet' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-400">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Code</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Language Tabs Subheader */}
        <div className="flex items-center gap-1.5 px-4 py-2 border-b border-white/5 bg-[#12110E] overflow-x-auto scrollbar-none">
          <span className="text-[10px] font-sans font-semibold text-[#8E8B82] uppercase tracking-wider mr-2 shrink-0">
            Language:
          </span>
          {[
            { id: 'esm', label: 'Node.js (npm)' },
            { id: 'python', label: 'Python (pip)' },
            { id: 'go', label: 'Go' },
            { id: 'flutter', label: 'Flutter' },
            { id: 'rust', label: 'Rust' },
            { id: 'curl', label: 'cURL' },
            { id: 'ts', label: 'TypeScript' },
            { id: 'php', label: 'PHP' },
            { id: 'cjs', label: 'CommonJS' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setLangTab(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-sans font-medium transition-colors shrink-0 cursor-pointer ${
                langTab === tab.id
                  ? 'bg-white/10 text-white font-semibold border border-white/15'
                  : 'text-zinc-400 hover:text-white hover:bg-white/5'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Code Content with Colorful Syntax Highlighting (Dark Studio / VS Code style) */}
        <div className="p-5 font-mono text-[13px] leading-relaxed overflow-x-auto bg-[#121214] text-zinc-200 selection:bg-purple-500/30">
          <div className="font-mono">
            {renderCodeTokens(codeSnippets[langTab])}
          </div>
        </div>
      </div>

      {/* Feature Highlights Grid (Moved After Code Example) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl border border-[#E5E5E5] bg-white shadow-2xs space-y-2 hover:border-[#1A1916]/30 transition-all">
          <div className="w-8 h-8 rounded-lg bg-[#F5F5F5] border border-[#E5E5E5] flex items-center justify-center text-[#1A1916]">
            <Zap className="w-4 h-4 text-amber-600" />
          </div>
          <h4 className="text-sm font-semibold text-[#1A1916]">Sub-500ms Dispatches</h4>
          <p className="text-xs text-[#6B6860] leading-relaxed">
            Persistent HTTP keep-alive connection pooling to deliver time-sensitive OTPs without handshake overhead.
          </p>
        </div>

        <div className="p-5 rounded-xl border border-[#E5E5E5] bg-white shadow-2xs space-y-2 hover:border-[#1A1916]/30 transition-all">
          <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
            <ShieldCheck className="w-4 h-4 text-[#0F9B4B]" />
          </div>
          <h4 className="text-sm font-semibold text-[#1A1916]">Anti-Ban Protector</h4>
          <p className="text-xs text-[#6B6860] leading-relaxed">
            Strict FIFO queue with human typing presence emulation, dynamic delays, and jitter cooldowns to safeguard accounts.
          </p>
        </div>

        <div className="p-5 rounded-xl border border-[#E5E5E5] bg-white shadow-2xs space-y-2 hover:border-[#1A1916]/30 transition-all">
          <div className="w-8 h-8 rounded-lg bg-purple-50 border border-purple-200 flex items-center justify-center text-purple-700">
            <Radio className="w-4 h-4 text-purple-600" />
          </div>
          <h4 className="text-sm font-semibold text-[#1A1916]">Channels &amp; Broadcast</h4>
          <p className="text-xs text-[#6B6860] leading-relaxed">
            Directly transmit to WhatsApp Channels (@newsletter) and broadcast batches with realtime delivery callbacks.
          </p>
        </div>

        <div className="p-5 rounded-xl border border-[#E5E5E5] bg-white shadow-2xs space-y-2 hover:border-[#1A1916]/30 transition-all">
          <div className="w-8 h-8 rounded-lg bg-[#F5F5F5] border border-[#E5E5E5] flex items-center justify-center text-[#1A1916]">
            <Code2 className="w-4 h-4 text-blue-600" />
          </div>
          <h4 className="text-sm font-semibold text-[#1A1916]">Multi-Platform SDKs</h4>
          <p className="text-xs text-[#6B6860] leading-relaxed">
            Official production-ready client libraries for Node.js, Python (PyPI), Go, PHP, Flutter, and Rust.
          </p>
        </div>
      </div>

      {/* SDK API Methods Reference */}
      <div className="border border-[#E5E5E5] rounded-xl p-6 bg-white space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-[#1A1916]">SDK API Methods Reference</h3>
          <span className="text-xs font-mono text-[#8E8B82]">REST Gateway v1</span>
        </div>
        <div className="divide-y divide-[#E5E5E5] text-xs font-mono">
          <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="font-bold text-[#1A1916]">whape.send({'{ to, text, options }'})</span>
              <p className="font-sans text-[#6B6860] mt-0.5">Dispatches a direct WhatsApp transactional text or OTP with Anti-Ban typing simulation.</p>
            </div>
            <span className="text-[#0F9B4B] font-semibold bg-[#ECFBF3] px-2.5 py-0.5 rounded-full border border-[#25D366]/20 self-start">
              Promise&lt;SendMessageResponse&gt;
            </span>
          </div>

          <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="font-bold text-[#1A1916]">whape.sendChannel({'{ channelId, text }'})</span>
              <p className="font-sans text-[#6B6860] mt-0.5">Directly transmits announcements or media updates to a WhatsApp Channel / Newsletter.</p>
            </div>
            <span className="text-purple-600 font-semibold bg-purple-50 px-2.5 py-0.5 rounded-full border border-purple-200 self-start">
              Promise&lt;ChannelResponse&gt;
            </span>
          </div>

          <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="font-bold text-[#1A1916]">whape.broadcast({'{ recipients, message, onProgress }'})</span>
              <p className="font-sans text-[#6B6860] mt-0.5">Batches dispatches with anti-ban cooldown jitter and realtime progress event callbacks.</p>
            </div>
            <span className="text-amber-600 font-semibold bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200 self-start">
              Promise&lt;BroadcastSummary&gt;
            </span>
          </div>

          <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="font-bold text-[#1A1916]">whape.quota.get()</span>
              <p className="font-sans text-[#6B6860] mt-0.5">Fetches real-time daily message limits, remaining credits, and reset timestamp.</p>
            </div>
            <span className="text-blue-600 font-semibold bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200 self-start">
              Promise&lt;QuotaResponse&gt;
            </span>
          </div>

          <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="font-bold text-[#1A1916]">whape.messages.getStatus(messageId)</span>
              <p className="font-sans text-[#6B6860] mt-0.5">Checks delivery status, timestamp, and handset delivery confirmations.</p>
            </div>
            <span className="text-emerald-700 font-semibold bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 self-start">
              Promise&lt;StatusResponse&gt;
            </span>
          </div>

          <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="font-bold text-[#1A1916]">whape.queue.add({'{ to, text }'})</span>
              <p className="font-sans text-[#6B6860] mt-0.5">Pushes tasks to the thread-safe client-side FIFO queue with human typing delays.</p>
            </div>
            <span className="text-zinc-700 font-semibold bg-zinc-100 px-2.5 py-0.5 rounded-full border border-zinc-200 self-start">
              Promise&lt;QueueTaskResult&gt;
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
