import React, { useState, useEffect } from 'react';
import {
  Bot,
  Key,
  Check,
  Send,
  Loader2,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Trash2,
  Sparkles,
  UserCheck
} from 'lucide-react';
import {
  fetchWorkspaceAI,
  saveWorkspaceAI,
  testWorkspaceAI
} from '../../lib/workspaceApi';

const PROVIDERS = [
  {
    id: 'groq',
    name: 'Groq',
    rate: '~₹3 / 1K replies',
    note: 'Fastest (<0.5s) · Free tier available',
    models: [
      { id: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B Instant (Cheapest & Fastest)' },
      { id: 'openai/gpt-oss-20b', label: 'GPT-OSS 20B (Ultra-low cost)' },
      { id: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B Versatile (Smarter)' }
    ],
    keyHint: 'gsk_...'
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    rate: '~₹6 / 1K replies',
    note: 'Best Malayalam, Hindi & Hinglish · Free tier',
    models: [
      { id: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash-Lite (Lowest cost)' },
      { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (Balanced)' }
    ],
    keyHint: 'AIza...'
  },
  {
    id: 'openai',
    name: 'OpenAI',
    rate: '~₹5 / 1K replies',
    note: 'Reliable short replies & formatting',
    models: [
      { id: 'gpt-4.1-nano', label: 'GPT-4.1 Nano (Cheapest OpenAI)' },
      { id: 'gpt-4o-mini', label: 'GPT-4o Mini' }
    ],
    keyHint: 'sk-...'
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    rate: '~₹6 / 1K replies',
    note: 'Deep prompt caching for FAQs',
    models: [
      { id: 'deepseek-chat', label: 'DeepSeek Chat (Low cost)' }
    ],
    keyHint: 'sk-...'
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    rate: 'Free & low-cost',
    note: 'Access free & budget open models',
    models: [
      { id: 'meta-llama/llama-3.1-8b-instruct:free', label: 'Llama 3.1 8B (Free)' },
      { id: 'google/gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash-Lite' }
    ],
    keyHint: 'sk-or-...'
  }
];

export default function AiSettingsView({ onNavigate, showToast }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [enabled, setEnabled] = useState(false);
  const [provider, setProvider] = useState('groq');
  const [model, setModel] = useState('llama-3.1-8b-instant');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [hasCustomKey, setHasCustomKey] = useState(false);
  const [keyMask, setKeyMask] = useState('');
  const [managedProviders, setManagedProviders] = useState([]);
  const [systemPrompt, setSystemPrompt] = useState('');
  const [faqs, setFaqs] = useState('');
  const [includeCatalog, setIncludeCatalog] = useState(true);
  const [handoverText, setHandoverText] = useState('human, agent, call me, manager');
  const [handoverMessage, setHandoverMessage] = useState('');
  const [maxDailyReplies, setMaxDailyReplies] = useState(150);
  const [usedToday, setUsedToday] = useState(0);

  // Live AI Test state
  const [testMsg, setTestMsg] = useState('Hi, what are your prices and shop timings?');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [testError, setTestError] = useState(null);

  const applyFromServer = (ai) => {
    setEnabled(Boolean(ai.enabled));
    setProvider(ai.provider || 'groq');
    setModel(ai.model || 'llama-3.1-8b-instant');
    setHasCustomKey(Boolean(ai.hasCustomKey));
    setKeyMask(ai.keyMask || '');
    setManagedProviders(Array.isArray(ai.managedProviders) ? ai.managedProviders : []);
    setSystemPrompt(ai.systemPrompt || '');
    setFaqs(ai.faqs || '');
    setIncludeCatalog(ai.includeCatalog !== false);
    setHandoverText((ai.handoverKeywords || []).join(', '));
    setHandoverMessage(ai.handoverMessage || '');
    setMaxDailyReplies(ai.maxDailyReplies || 150);
    setUsedToday(ai.usedToday || 0);
  };

  useEffect(() => {
    let active = true;
    fetchWorkspaceAI().then((res) => {
      if (!active) return;
      if (res.success && res.ai) {
        applyFromServer(res.ai);
      }
      setLoading(false);
    });
    return () => { active = false; };
  }, []);

  const currentProviderDef = PROVIDERS.find((p) => p.id === provider) || PROVIDERS[0];

  const handleSelectProvider = (provId) => {
    setProvider(provId);
    const def = PROVIDERS.find((p) => p.id === provId);
    if (def && def.models[0]) {
      setModel(def.models[0].id);
    }
  };

  const handleSave = async (e, clearKey = false) => {
    if (e) e.preventDefault();
    setSaving(true);
    const handoverKeywords = handoverText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const res = await saveWorkspaceAI({
      enabled,
      provider,
      model,
      apiKey: clearKey ? '' : apiKeyInput.trim(),
      clearKey,
      systemPrompt,
      faqs,
      includeCatalog,
      handoverKeywords,
      handoverMessage,
      maxDailyReplies: Number(maxDailyReplies) || 150
    });
    setSaving(false);

    if (res.success && res.ai) {
      applyFromServer(res.ai);
      setApiKeyInput('');
      if (showToast) showToast(clearKey ? 'API key removed' : 'AI settings saved');
    } else if (showToast) {
      showToast(res.error || 'Failed to save AI settings');
    }
  };

  const handleRunTest = async (e) => {
    e.preventDefault();
    if (!testMsg.trim()) return;
    setTesting(true);
    setTestError(null);
    setTestResult(null);
    const res = await testWorkspaceAI(testMsg.trim());
    setTesting(false);
    if (res.success && res.result) {
      setTestResult(res.result);
    } else {
      setTestError(res.error || 'Could not run AI test.');
    }
  };

  if (loading) {
    return (
      <div className="p-10 text-center text-xs text-[#7D7A72]">
        Loading AI settings...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Control Strip */}
      <div className="rounded-2xl bg-white border border-[#EAE8E1] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
            enabled
              ? 'bg-[#EDF9F2] border-[#CBEFD9] text-[#128C4A]'
              : 'bg-[#FAF9F6] border-[#EAE8E1] text-[#66635B]'
          }`}>
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-[15.5px] font-semibold tracking-tight text-[#171614]">
                AI Auto-Replies
              </h3>
              <span className={`text-[10.5px] font-medium px-2 py-0.5 rounded-full ${
                enabled ? 'bg-[#EDF9F2] text-[#128C4A]' : 'bg-[#F3F2EE] text-[#7D7A72]'
              }`}>
                {enabled ? 'Fallback AI On' : 'Fallback AI Off'}
              </span>
            </div>
            <p className="text-xs text-[#7D7A72] mt-0.5">
              Keyword &amp; booking rules run first (free). AI only replies when no rule matches or inside an{' '}
              <button
                type="button"
                onClick={() => onNavigate('automations')}
                className="text-[#128C4A] font-medium hover:underline cursor-pointer"
              >
                AI Reply block
              </button>.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right">
            <div className="text-xs font-mono font-semibold text-[#171614]">
              {usedToday} / {maxDailyReplies}
            </div>
            <div className="text-[10.5px] text-[#9A968C]">AI replies today</div>
          </div>

          <button
            type="button"
            onClick={() => setEnabled((v) => !v)}
            aria-label="Toggle Fallback AI"
            className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
              enabled ? 'bg-[#128C4A]' : 'bg-[#DDDAD2]'
            }`}
          >
            <span className={`block w-5 h-5 rounded-full bg-white transition-transform ${enabled ? 'translate-x-5' : 'translate-x-0'}`} />
          </button>
        </div>
      </div>

      {/* Main Split: Configuration (Left) + Live AI Test Sandbox (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form onSubmit={handleSave} className="lg:col-span-7 space-y-5">
          {/* Provider & Low-Cost Model Picker */}
          <div className="rounded-2xl bg-white border border-[#EAE8E1] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-[#171614]">Low-cost AI provider &amp; model</h4>
              <span className="text-[11px] text-[#128C4A] font-medium">{currentProviderDef.rate}</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {PROVIDERS.map((p) => {
                const active = provider === p.id;
                const hasManaged = managedProviders.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectProvider(p.id)}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#EDF9F2] border-[#128C4A]'
                        : 'bg-[#FAF9F6] border-[#EAE8E1] hover:border-[#CFCBC0]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold text-[#171614]">{p.name}</span>
                      {hasManaged && (
                        <span className="text-[9.5px] font-mono px-1.5 py-0.5 rounded bg-white text-[#128C4A] border border-[#CBEFD9]">
                          Ready
                        </span>
                      )}
                    </div>
                    <div className="text-[10.5px] text-[#7D7A72] mt-0.5">{p.rate}</div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">Model</label>
                <select
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none focus:border-[#171614] focus:bg-white"
                >
                  {currentProviderDef.models.map((m) => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">
                  Daily AI reply cap
                </label>
                <input
                  type="number"
                  min={10}
                  max={5000}
                  value={maxDailyReplies}
                  onChange={(e) => setMaxDailyReplies(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs font-mono outline-none focus:border-[#171614] focus:bg-white"
                />
              </div>
            </div>

            {/* Own API Key (BYOK) */}
            <div className="pt-2 border-t border-[#F0EFEA] space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[11.5px] font-medium text-[#66635B] inline-flex items-center gap-1.5">
                  <Key className="w-3.5 h-3.5 text-[#128C4A]" />
                  <span>Your {currentProviderDef.name} API Key (BYOK)</span>
                </label>
                {hasCustomKey && (
                  <button
                    type="button"
                    onClick={() => handleSave(null, true)}
                    className="text-[11px] text-[#7D7A72] hover:text-[#B42318] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Remove key</span>
                  </button>
                )}
              </div>

              <input
                type="password"
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder={hasCustomKey ? `Saved (${keyMask}) — paste new key to replace` : `Paste your ${currentProviderDef.name} key (${currentProviderDef.keyHint})`}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-xs font-mono outline-none"
              />
              <p className="text-[11px] text-[#7D7A72]">
                {currentProviderDef.note}. Stored privately — never shown again after saving.
              </p>
            </div>
          </div>

          {/* Prompt, FAQs & Human Handover */}
          <div className="rounded-2xl bg-white border border-[#EAE8E1] p-5 space-y-4">
            <h4 className="text-sm font-semibold text-[#171614]">Business instructions &amp; FAQs</h4>

            <div>
              <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">
                How should AI talk to customers?
              </label>
              <textarea
                rows={3}
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
                placeholder="Reply briefly in English, Hinglish, or Manglish like a helpful shop owner..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-xs outline-none resize-none leading-relaxed"
              />
            </div>

            <div>
              <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">
                FAQs, timings, shipping &amp; policies
              </label>
              <textarea
                rows={4}
                value={faqs}
                onChange={(e) => setFaqs(e.target.value)}
                placeholder="Open Mon-Sat 10 AM - 8 PM. Free delivery above ₹999. Returns accepted within 7 days..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-xs outline-none resize-none leading-relaxed"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#171614] cursor-pointer">
              <input
                type="checkbox"
                checked={includeCatalog}
                onChange={(e) => setIncludeCatalog(e.target.checked)}
                className="accent-[#128C4A] w-4 h-4"
              />
              <span>Automatically share CRM Product Catalog prices &amp; stock with AI</span>
            </label>

            <div className="pt-3 border-t border-[#F0EFEA] space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#171614]">
                <UserCheck className="w-3.5 h-3.5 text-[#128C4A]" />
                <span>Human handover</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[#66635B] mb-1">Handover keywords</label>
                  <input
                    type="text"
                    value={handoverText}
                    onChange={(e) => setHandoverText(e.target.value)}
                    placeholder="human, agent, call me, manager"
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#66635B] mb-1">Handover reply</label>
                  <input
                    type="text"
                    value={handoverMessage}
                    onChange={(e) => setHandoverMessage(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-xl bg-[#171614] hover:bg-[#2B2A27] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                <span>{saving ? 'Saving...' : 'Save AI settings'}</span>
              </button>
            </div>
          </div>
        </form>

        {/* RIGHT: LIVE AI SANDBOX TESTER */}
        <div className="lg:col-span-5 rounded-2xl bg-white border border-[#EAE8E1] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#F0EFEA] pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#128C4A]" />
              <h4 className="text-sm font-semibold text-[#171614]">Test AI reply live</h4>
            </div>
            <span className="text-[10.5px] font-mono text-[#7D7A72]">Save settings first</span>
          </div>

          <form onSubmit={handleRunTest} className="space-y-3">
            <div>
              <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">
                Sample customer message
              </label>
              <textarea
                rows={3}
                value={testMsg}
                onChange={(e) => setTestMsg(e.target.value)}
                placeholder="Type what a customer might ask on WhatsApp..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-xs outline-none resize-none"
              />
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                'What are your prices?',
                'Shop open today?',
                'Talk to a human please'
              ].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => setTestMsg(sample)}
                  className="text-[11px] px-2.5 py-1 rounded-lg bg-[#FAF9F6] hover:bg-[#EDF9F2] border border-[#EAE8E1] text-[#66635B] hover:text-[#128C4A] cursor-pointer"
                >
                  {sample}
                </button>
              ))}
            </div>

            <button
              type="submit"
              disabled={testing || !testMsg.trim()}
              className="w-full py-2.5 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span>{testing ? 'Generating reply...' : 'Test AI reply'}</span>
            </button>
          </form>

          {testError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{testError}</span>
            </div>
          )}

          {testResult && (
            <div className="rounded-2xl bg-[#FAF9F6] border border-[#EAE8E1] p-4 space-y-3">
              <div className="flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1 font-medium text-[#128C4A]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {testResult.handover ? 'Human Handover Triggered' : `${testResult.provider} · ${testResult.model}`}
                </span>
                <span className="font-mono text-[#7D7A72]">{testResult.durationMs}ms</span>
              </div>

              <div className="rounded-xl rounded-tr-sm bg-[#EDF9F2] border border-[#CBEFD9] p-3 text-[13px] text-[#171614] whitespace-pre-wrap leading-relaxed">
                {testResult.reply}
              </div>
            </div>
          )}

          <div className="pt-2 border-t border-[#F0EFEA] space-y-1.5 text-[11.5px] text-[#7D7A72]">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#128C4A]" />
              <span>Strict token cap (~180 output tokens) keeps AI costs ultra-low</span>
            </div>
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#128C4A]" />
              <span>Keyword &amp; Booking rules run before AI at ₹0 token cost</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
