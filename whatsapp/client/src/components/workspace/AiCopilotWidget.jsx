import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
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
  ChevronUp,
  Database
} from 'lucide-react';
import {
  runWorkspaceCopilot,
  fetchWorkspaceAIMemory,
  clearWorkspaceAIMemory
} from '../../lib/workspaceApi';

const QUICK_PROMPTS = [
  'I run a catering service — build my custom WhatsApp CRM, tailored Google Sheet columns for events/menus/guests/leads, and intake automations',
  'Create a complete WhatsApp booking & client tracking module for a service business with custom Google Sheet tabs',
  'Build an order capture & payment follow-up automation module with custom sheet columns for my store',
  'Design a lead qualification & support ticket CRM module on WhatsApp synced to Google Sheets'
];

const KIND_LABELS = {
  whatsapp: 'WhatsApp Flow',
  telegram: 'Telegram',
  sheet: 'Google Sheet',
  product: 'Catalog',
  ai: 'AI Persona'
};

const INITIAL_MSG = {
  role: 'assistant',
  content:
    'Tell me about your business in plain words. I will index your workspace context, design unique CRM modules & custom Google Sheet columns specifically for your business, generate runnable module code, and build your WhatsApp automations automatically — free.',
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
    <div className="mt-2 w-full max-w-[94%] rounded-xl bg-[#171614] text-white border border-[#2C2A26] overflow-hidden">
      <div className="px-3 py-2 flex items-center justify-between gap-2 bg-[#1F1E1B]">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-white/90 hover:text-white cursor-pointer"
        >
          <Code2 className="w-3.5 h-3.5 text-[#25D366]" />
          <span>Generated Module Code</span>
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
                Apps Script
              </button>
              <button
                type="button"
                onClick={() => setTab('json')}
                className={`px-2 py-0.5 rounded cursor-pointer ${tab === 'json' ? 'bg-[#25D366] text-[#171614] font-semibold' : 'text-white/65'}`}
              >
                JSON Schema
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
        <pre className="p-3 text-[10.5px] font-mono leading-relaxed text-[#E5E3DC] overflow-x-auto max-h-56">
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
          agents: c.agents || [],
          created,
          modules: c.modules || [],
          spreadsheetUrl: c.spreadsheetUrl || '',
          moduleCode: c.moduleCode || '',
          blueprintJson: c.blueprintJson || '',
          rag: c.rag || null
        }
      ]);
      loadMemory();
      if (onWorkspaceMutated) onWorkspaceMutated();
      if (created.length > 0 && showToast) {
        showToast(`AI Architect built ${created.length} module item(s)`);
      }
    } else {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.error || 'Something went wrong. Please try again.',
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
        <div className="fixed bottom-24 right-4 sm:right-6 z-50 w-[calc(100vw-2rem)] sm:w-[460px] h-[600px] max-h-[82vh] bg-white border border-[#DEDCD4] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-4 py-3.5 bg-[#171614] text-white flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[#128C4A] flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-semibold leading-tight">Whape AI Architect</span>
                  <span className="text-[9.5px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#25D366]/20 text-[#25D366] font-semibold">
                    Free
                  </span>
                </div>
                <div className="text-[11px] text-white/65">RAG Context · Custom Sheet Modules · n8n Flows</div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                title="Indexed Memory (max 1 MB)"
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

          {/* Persistent 1 MB Memory Drawer (toggleable) */}
          {showMemory && (
            <div className="p-3.5 bg-[#FAF9F6] border-b border-[#EAE8E1] max-h-56 overflow-y-auto space-y-2.5 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[11px] font-semibold text-[#171614] flex items-center gap-1.5">
                  <Brain className="w-3.5 h-3.5 text-[#128C4A]" />
                  <span>Indexed Workspace Memory</span>
                  <span className="font-mono text-[10px] text-[#7D7A72]">
                    ({((memory?.usedBytes || 0) / 1024).toFixed(1)} KB / 1 MB)
                  </span>
                </div>
                {(memory?.entries?.length || 0) > 0 && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (!confirm('Clear saved AI Architect memory?')) return;
                      const res = await clearWorkspaceAIMemory();
                      if (res.success && res.memory) {
                        setMemory(res.memory);
                        if (showToast) showToast('AI memory cleared');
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
                  Every business module, Google Sheet schema, and automation you build is automatically indexed here for RAG retrieval.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {memory.entries.map((entry) => (
                    <div key={entry.id} className="p-2 rounded-lg bg-white border border-[#EAE8E1] text-[11px] space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#171614] truncate">{entry.userPrompt}</span>
                        <span className="text-[9.5px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#EDF9F2] text-[#128C4A] shrink-0">
                          {entry.platform}
                        </span>
                      </div>
                      <div className="text-[#66635B]">{entry.summary}</div>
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
                  className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-[#171614] text-white rounded-br-sm'
                      : m.isError
                        ? 'bg-red-50 border border-red-200 text-red-700 rounded-bl-sm'
                        : 'bg-white border border-[#EAE8E1] text-[#171614] rounded-bl-sm'
                  }`}
                >
                  {m.content}
                </div>

                {/* Multi-Agent + RAG Trace */}
                {Array.isArray(m.agents) && m.agents.length > 0 && (
                  <div className="mt-2 w-full max-w-[94%] rounded-xl bg-white border border-[#EAE8E1] p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[#7D7A72]">
                        Architect Pipeline
                      </span>
                      {m.rag && (
                        <span className="text-[10px] font-mono text-[#128C4A] bg-[#EDF9F2] px-1.5 py-0.5 rounded inline-flex items-center gap-1">
                          <Database className="w-2.5 h-2.5" />
                          RAG: {m.rag.indexedCount || 0} indexed
                        </span>
                      )}
                    </div>
                    {m.agents.map((ag, ai) => (
                      <div key={ai} className="flex items-start gap-2 text-[11px]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#128C4A] mt-1.5 shrink-0" />
                        <div className="min-w-0">
                          <span className="font-semibold text-[#171614]">{ag.agent}:</span>{' '}
                          <span className="text-[#66635B]">{ag.detail}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Custom Business Google Sheet Modules Designed by Architect */}
                {Array.isArray(m.modules) && m.modules.length > 0 && (
                  <div className="mt-2 w-full max-w-[94%] rounded-xl bg-white border border-[#DEDCD4] p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#171614]">
                        <Table2 className="w-3.5 h-3.5 text-[#0F9D58]" />
                        <span>Custom Google Sheet Modules</span>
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
                            <span className="text-[11.5px] font-semibold text-[#171614]">{mod.tabName}</span>
                            <span
                              className={`text-[9.5px] font-mono px-1.5 py-0.5 rounded ${
                                mod.provisioned
                                  ? 'bg-[#EDF9F2] text-[#0F9D58]'
                                  : 'bg-amber-50 text-amber-700'
                              }`}
                            >
                              {mod.provisioned ? 'Live in Sheet' : 'Ready on Connect'}
                            </span>
                          </div>
                          {mod.description && (
                            <p className="text-[10.5px] text-[#66635B]">{mod.description}</p>
                          )}
                          {Array.isArray(mod.columns) && mod.columns.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-0.5">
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

                {/* Inspectable Runnable Module Code (Apps Script + JSON Schema) */}
                {(m.moduleCode || m.blueprintJson) && (
                  <ModuleCodeCard moduleCode={m.moduleCode} blueprintJson={m.blueprintJson} />
                )}

                {/* Created Items Cards */}
                {Array.isArray(m.created) && m.created.length > 0 && (
                  <div className="mt-2 w-full max-w-[94%] space-y-1.5">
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
                              onNavigate(item.tab);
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
                <span>Indexing RAG context, designing modules &amp; building flows...</span>
              </div>
            )}

            {/* Quick starters on first open */}
            {messages.length === 1 && !sending && (
              <div className="pt-1 space-y-1.5">
                <div className="text-[10.5px] font-mono uppercase text-[#9A968C]">Describe any business</div>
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
              placeholder="Describe your business & CRM modules..."
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#F6F5F0] border border-[#DEDCD4] focus:border-[#171614] focus:bg-white text-xs outline-none"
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
        className="fixed bottom-6 right-4 sm:right-6 z-50 h-13 px-4 rounded-full bg-[#171614] hover:bg-[#2B2A27] text-white shadow-xl border border-white/10 inline-flex items-center gap-2.5 cursor-pointer transition-transform active:scale-95"
      >
        <span className="w-7 h-7 rounded-full bg-[#128C4A] flex items-center justify-center">
          <Sparkles className="w-3.5 h-3.5 text-white" />
        </span>
        <span className="text-xs font-semibold pr-1">AI Architect</span>
      </button>
    </>
  );
}
