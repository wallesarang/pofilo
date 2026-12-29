import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Send,
  Loader2,
  CheckCircle2,
  ArrowUpRight,
  RotateCcw,
  Brain,
  Trash2,
  Code2,
  Copy,
  Check,
  Table2,
  ExternalLink,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import {
  runWorkspaceCopilot,
  fetchWorkspaceAIMemory,
  clearWorkspaceAIMemory
} from '../../lib/workspaceApi';

// Custom sleek Whape AI emblem icon
function WhapeAiIcon({ className = 'w-4 h-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 2.5L14.4 9.1L21 11.5L14.4 13.9L12 20.5L9.6 13.9L3 11.5L9.6 9.1L12 2.5Z"
        fill="currentColor"
      />
      <circle cx="19" cy="5" r="1.5" fill="currentColor" opacity="0.7" />
    </svg>
  );
}

const QUICK_PROMPTS = [
  'I run a catering service — create custom Google Sheet columns and WhatsApp booking & lead flows',
  'Build a 1-2-3-4 WhatsApp menu bot for my business with prices and inquiry capture',
  'Set up an order intake & customer tracking flow synced to Google Sheets',
  'Create a lead qualification & support flow on WhatsApp'
];

const KIND_LABELS = {
  whatsapp: 'Automation',
  telegram: 'Telegram',
  sheet: 'Sheet',
  product: 'Catalog',
  ai: 'AI'
};

const INITIAL_MSG = {
  role: 'assistant',
  content:
    'Hi! Describe your business or what you want to automate. I will create your custom Google Sheet tabs, columns, and WhatsApp automations right away.',
  created: []
};

function ModuleCodeCard({ moduleCode, blueprintJson }) {
  const [expanded, setExpanded] = useState(false);
  const [tab, setTab] = useState('script');
  const [copied, setCopied] = useState(false);

  const activeText = tab === 'script' ? (moduleCode || blueprintJson || '') : (blueprintJson || moduleCode || '');
  if (!activeText) return null;

  const handleCopy = () => {
    navigator.clipboard?.writeText(activeText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="mt-2 w-full rounded-xl bg-[#171614] text-white border border-[#2C2A26] overflow-hidden">
      <div className="px-3 py-2 flex items-center justify-between gap-2 bg-[#1F1E1B]">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-white/90 hover:text-white cursor-pointer"
        >
          <Code2 className="w-3.5 h-3.5 text-[#25D366]" />
          <span>View Code</span>
          {expanded ? <ChevronUp className="w-3.5 h-3.5 text-white/60" /> : <ChevronDown className="w-3.5 h-3.5 text-white/60" />}
        </button>

        <div className="flex items-center gap-1.5">
          {expanded && moduleCode && blueprintJson && (
            <div className="flex items-center bg-black/40 rounded-md p-0.5 text-[10px]">
              <button
                type="button"
                onClick={() => setTab('script')}
                className={`px-2 py-0.5 rounded cursor-pointer ${tab === 'script' ? 'bg-[#25D366] text-[#171614] font-semibold' : 'text-white/65'}`}
              >
                Script
              </button>
              <button
                type="button"
                onClick={() => setTab('json')}
                className={`px-2 py-0.5 rounded cursor-pointer ${tab === 'json' ? 'bg-[#25D366] text-[#171614] font-semibold' : 'text-white/65'}`}
              >
                JSON
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-[10px] font-medium inline-flex items-center gap-1 cursor-pointer"
          >
            {copied ? <Check className="w-3 h-3 text-[#25D366]" /> : <Copy className="w-3 h-3" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      {expanded && (
        <pre className="p-3 text-[10.5px] font-mono leading-relaxed text-[#E5E3DC] overflow-x-auto max-h-52">
          <code>{activeText}</code>
        </pre>
      )}
    </div>
  );
}

export default function AiCopilotWidget({ onNavigate, onWorkspaceMutated, showToast }) {
  const [open, setOpen] = useState(false);
  const [showMemory, setShowMemory] = useState(false);
  const [memory, setMemory] = useState(null);
  const [messages, setMessages] = useState([INITIAL_MSG]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef(null);

  const loadMemory = () => {
    fetchWorkspaceAIMemory().then((res) => {
      if (res.success && res.memory) setMemory(res.memory);
    });
  };

  useEffect(() => {
    if (open) {
      loadMemory();
      if (endRef.current) {
        endRef.current.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }, [messages, open]);

  const sendPrompt = async (rawText) => {
    const text = (rawText ?? input).trim();
    if (!text || sending) return;

    const history = messages
      .filter((m) => m !== INITIAL_MSG)
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, { role: 'user', content: text }]);
    setInput('');
    setSending(true);

    const res = await runWorkspaceCopilot(text, history);
    setSending(false);

    if (res.success && res.copilot) {
      const c = res.copilot;
      const created = c.created || [];
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: c.reply,
          created,
          modules: c.modules || [],
          spreadsheetUrl: c.spreadsheetUrl || '',
          moduleCode: c.moduleCode || '',
          blueprintJson: c.blueprintJson || ''
        }
      ]);
      loadMemory();
      if (onWorkspaceMutated) onWorkspaceMutated();
      if (created.length > 0 && showToast) {
        showToast(`Whape AI created ${created.length} item(s)`);
      }
    } else {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.error || 'Could not reach Whape AI right now. Please try again.',
          isError: true,
          created: []
        }
      ]);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendPrompt();
  };

  return (
    <>
      {/* CHAT PANEL */}
      {open && (
        <div className="fixed bottom-20 right-4 sm:right-6 z-50 w-[calc(100vw-2rem)] sm:w-[420px] h-[560px] max-h-[80vh] bg-white border border-[#DEDCD4] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-4 py-3 bg-[#171614] text-white flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#25D366] to-[#128C4A] flex items-center justify-center shrink-0 shadow-xs">
                <WhapeAiIcon className="w-4 h-4 text-[#171614]" />
              </div>
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-sm font-semibold tracking-tight truncate">Whape AI</span>
                <span className="text-[9.5px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#25D366]/20 text-[#25D366] font-semibold">
                  Free
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                title="Saved Memory"
                onClick={() => setShowMemory((v) => !v)}
                className={`px-2 py-1 rounded-lg text-[10.5px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  showMemory ? 'bg-[#128C4A] text-white' : 'text-white/75 hover:text-white hover:bg-white/10'
                }`}
              >
                <Brain className="w-3.5 h-3.5" />
                <span>{memory?.entries?.length || 0}</span>
              </button>
              <button
                type="button"
                title="New chat"
                onClick={() => { setShowMemory(false); setMessages([INITIAL_MSG]); }}
                className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="Close"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Memory Drawer */}
          {showMemory && (
            <div className="p-3.5 bg-[#FAF9F6] border-b border-[#EAE8E1] max-h-48 overflow-y-auto space-y-2 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[11px] font-semibold text-[#171614] flex items-center gap-1.5">
                  <Brain className="w-3.5 h-3.5 text-[#128C4A]" />
                  <span>Saved Context</span>
                  <span className="font-mono text-[10px] text-[#7D7A72]">
                    ({((memory?.usedBytes || 0) / 1024).toFixed(1)} KB)
                  </span>
                </div>
                {(memory?.entries?.length || 0) > 0 && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (!confirm('Clear saved Whape AI memory?')) return;
                      const res = await clearWorkspaceAIMemory();
                      if (res.success && res.memory) {
                        setMemory(res.memory);
                        if (showToast) showToast('Memory cleared');
                      }
                    }}
                    className="text-[10.5px] text-red-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Clear</span>
                  </button>
                )}
              </div>

              {(memory?.entries?.length || 0) === 0 ? (
                <p className="text-[11px] text-[#7D7A72]">
                  Nothing saved yet. Every flow and sheet you build is remembered automatically.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {memory.entries.map((entry) => (
                    <div key={entry.id} className="p-2 rounded-lg bg-white border border-[#EAE8E1] text-[11px] space-y-0.5">
                      <div className="font-semibold text-[#171614] truncate">{entry.userPrompt}</div>
                      <div className="text-[#66635B] truncate">{entry.summary}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAF9F6]">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap break-words ${
                    m.role === 'user'
                      ? 'bg-[#171614] text-white rounded-br-sm'
                      : m.isError
                        ? 'bg-red-50 border border-red-200 text-red-700 rounded-bl-sm'
                        : 'bg-white border border-[#EAE8E1] text-[#171614] rounded-bl-sm'
                  }`}
                >
                  {m.content}
                </div>

                {/* Generated Google Sheet Tabs */}
                {Array.isArray(m.modules) && m.modules.length > 0 && (
                  <div className="mt-2 w-full rounded-xl bg-white border border-[#DEDCD4] p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#171614]">
                        <Table2 className="w-3.5 h-3.5 text-[#0F9D58]" />
                        <span>Google Sheet Tabs</span>
                      </div>
                      {m.spreadsheetUrl ? (
                        <a
                          href={m.spreadsheetUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[10.5px] font-semibold text-[#0F9D58] hover:underline inline-flex items-center gap-1"
                        >
                          <span>Open Sheet</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        onNavigate && (
                          <button
                            type="button"
                            onClick={() => {
                              onNavigate('connectors');
                              setOpen(false);
                            }}
                            className="text-[10.5px] font-semibold text-[#0F9D58] hover:underline cursor-pointer"
                          >
                            Connect Google Sheets →
                          </button>
                        )
                      )}
                    </div>

                    <div className="space-y-2">
                      {m.modules.map((mod, mi) => (
                        <div key={mi} className="p-2 rounded-lg bg-[#FAF9F6] border border-[#EAE8E1] space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11.5px] font-semibold text-[#171614] truncate">{mod.tabName}</span>
                            <span
                              className={`text-[9.5px] font-mono px-1.5 py-0.5 rounded shrink-0 ${
                                mod.provisioned
                                  ? 'bg-[#EDF9F2] text-[#0F9D58]'
                                  : 'bg-amber-50 text-amber-700'
                              }`}
                            >
                              {mod.provisioned ? 'Created' : 'Ready'}
                            </span>
                          </div>
                          {Array.isArray(mod.columns) && mod.columns.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {mod.columns.map((col, ci) => (
                                <span
                                  key={ci}
                                  className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white border border-[#E5E3DC] text-[#42403B]"
                                >
                                  {col}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Code Block */}
                {(m.moduleCode || m.blueprintJson) && (
                  <ModuleCodeCard moduleCode={m.moduleCode} blueprintJson={m.blueprintJson} />
                )}

                {/* Created Items */}
                {Array.isArray(m.created) && m.created.length > 0 && (
                  <div className="mt-2 w-full space-y-1.5">
                    {m.created.map((item, ci) => (
                      <div
                        key={ci}
                        className="p-2.5 rounded-xl bg-[#EDF9F2] border border-[#CBEFD9] flex items-center justify-between gap-2"
                      >
                        <div className="flex items-start gap-2 min-w-0">
                          <CheckCircle2 className="w-4 h-4 text-[#128C4A] shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-white text-[#128C4A] border border-[#CBEFD9] font-semibold">
                                {KIND_LABELS[item.kind] || item.kind}
                              </span>
                              <span className="text-xs font-semibold text-[#171614] truncate">
                                {item.title}
                              </span>
                            </div>
                            {item.detail && (
                              <div className="text-[11px] text-[#0F763E] truncate mt-0.5">
                                {item.detail}
                              </div>
                            )}
                          </div>
                        </div>
                        {item.tab && onNavigate && (
                          <button
                            type="button"
                            onClick={() => {
                              onNavigate(item.tab, item.itemId || '');
                              setOpen(false);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#F5F5F5] border border-[#CBEFD9] text-[11px] font-semibold text-[#128C4A] inline-flex items-center gap-0.5 shrink-0 cursor-pointer"
                          >
                            <span>Open</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-[#66635B] bg-white border border-[#EAE8E1] rounded-2xl px-3.5 py-2.5 w-fit">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#128C4A]" />
                <span>Whape AI is building...</span>
              </div>
            )}

            {messages.length === 1 && !sending && (
              <div className="pt-1 space-y-1.5">
                <div className="text-[10.5px] font-mono uppercase text-[#9A968C]">Try asking</div>
                <div className="flex flex-col gap-1.5">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendPrompt(q)}
                      className="text-left text-[11.5px] px-3 py-2 rounded-xl bg-white hover:bg-[#EDF9F2] border border-[#EAE8E1] hover:border-[#CBEFD9] text-[#4A4842] hover:text-[#128C4A] transition-colors cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Input */}
          <form onSubmit={handleSubmit} className="p-3 bg-white border-t border-[#EAE8E1] flex items-center gap-2 shrink-0">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={sending}
              placeholder="Ask Whape AI to build anything..."
              className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-[#F6F5F0] border border-[#DEDCD4] focus:border-[#171614] focus:bg-white text-xs outline-none"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="p-2.5 rounded-xl bg-[#171614] hover:bg-[#2B2A27] disabled:opacity-40 text-white cursor-pointer shrink-0 transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* FLOATING LAUNCH BUTTON */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="fixed bottom-5 right-4 sm:right-6 z-50 h-11 px-4 rounded-full bg-[#171614] hover:bg-[#2B2A27] text-white shadow-xl border border-white/10 inline-flex items-center gap-2 cursor-pointer transition-all active:scale-95"
      >
        <span className="w-6 h-6 rounded-full bg-gradient-to-br from-[#25D366] to-[#128C4A] flex items-center justify-center shrink-0">
          <WhapeAiIcon className="w-3.5 h-3.5 text-[#171614]" />
        </span>
        <span className="text-xs font-semibold tracking-tight pr-0.5">Whape AI</span>
      </button>
    </>
  );
}
