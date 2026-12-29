import React, { useState, useEffect, useMemo } from 'react';
import {
  Check,
  Send,
  Loader2,
  AlertCircle,
  Trash2,
  Bot,
  BookOpen,
  ShieldAlert,
  Sparkles,
  Crown,
  Lock,
  ListOrdered,
  RotateCcw,
  Key,
  Plus,
  Search,
  Package,
  Layers,
  Sliders,
  ArrowUpRight
} from 'lucide-react';
import {
  fetchWorkspaceAI,
  saveWorkspaceAI,
  testWorkspaceAI
} from '../../lib/workspaceApi';

const MODELS = [
  {
    id: 'whape_lite',
    name: 'Whape Lite',
    rate: '₹0.10',
    unit: '/reply',
    desc: 'Fast replies with Malayalam, Hindi, Hinglish & English support.'
  },
  {
    id: 'whape_pro',
    name: 'Whape Pro',
    rate: '₹0.25',
    unit: '/reply',
    desc: 'Natural, detailed answers for FAQs, policies, and support.'
  },
  {
    id: 'whape_max',
    name: 'Whape Max',
    rate: '₹0.35',
    unit: '/reply',
    flagship: true,
    desc: 'Smartest AI model for sales closing, lead qualification & complex chats.'
  }
];

const BYOK_PROVIDERS = [
  { id: 'openrouter', label: 'OpenRouter API Key', hint: 'sk-or-v1-...' },
  { id: 'gemini', label: 'Google Gemini Key', hint: 'AIza...' },
  { id: 'openai', label: 'OpenAI Key', hint: 'sk-...' },
  { id: 'deepseek', label: 'DeepSeek Key', hint: 'sk-...' }
];

const PERSONA_CHIPS = [
  {
    label: 'Sales Closer',
    prompt:
      'You are our friendly sales assistant on WhatsApp. Reply in 1-2 crisp sentences, share exact prices from our catalog, and guide customers to place an order.'
  },
  {
    label: 'Customer Support',
    prompt:
      'You are a polite customer support assistant. Answer questions clearly using our FAQs and timings. If the customer asks for an agent or has a complaint, hand over to our team.'
  },
  {
    label: 'Lead Qualifier',
    prompt:
      'Greet leads warmly, ask what product or service they need and their city/budget in 1 short question, and keep replies concise.'
  },
  {
    label: 'Multilingual Desk',
    prompt:
      'Reply warmly in the exact language the customer uses (English, Malayalam, Manglish, Hindi, or Hinglish) in 1-2 short sentences.'
  }
];

const MODULE_CATEGORIES = ['All', 'Sales', 'Leads', 'Support', 'Bookings', 'Payments', 'Language', 'Custom'];

const BUILTIN_AI_MODULES = [
  {
    id: 'mod_lead_qualify',
    name: 'Lead Qualifier',
    category: 'Leads',
    desc: 'Ask 1 short qualifying question (need, city, or budget) before routing.',
    rule: 'When a new prospect shows interest, politely ask 1 short qualifying question (requirement, quantity, or timeline) to understand their need.'
  },
  {
    id: 'mod_catalog_concierge',
    name: 'Catalog & Price Concierge',
    category: 'Sales',
    desc: 'Recommend exact in-stock items & prices from your CRM Catalog.',
    rule: 'Always check the synced CRM product catalog and quote exact product names and prices without inventing items.'
  },
  {
    id: 'mod_order_capture',
    name: 'Order & Quantity Extractor',
    category: 'Sales',
    desc: 'Extract item, size/quantity & delivery address cleanly.',
    rule: 'When a customer wants to order, confirm the exact product name, quantity/variant, and ask for their full delivery address and PIN code.'
  },
  {
    id: 'mod_upsell',
    name: 'Smart Upsell & Combo Closer',
    category: 'Sales',
    desc: 'Suggest one complementary add-on or bundle deal naturally.',
    rule: 'After answering a product question, suggest one helpful complementary product or bundle option without being pushy.'
  },
  {
    id: 'mod_bulk_quote',
    name: 'Bulk & Wholesale Quote Desk',
    category: 'Sales',
    desc: 'Handle B2B / high-quantity pricing & GST requests.',
    rule: 'If the user asks for wholesale, bulk, or corporate orders, ask for required quantity, delivery city, and timeline for a custom quote.'
  },
  {
    id: 'mod_support_triage',
    name: 'Support Ticket Triage',
    category: 'Support',
    desc: 'Identify issue, give quick fix, or collect order/ticket details.',
    rule: 'For support issues, ask for the order ID or issue summary in 1 short line and provide a calm, step-by-step fix if covered in FAQs.'
  },
  {
    id: 'mod_sentiment_guard',
    name: 'Angry Customer Sentiment Guard',
    category: 'Support',
    desc: 'De-escalate frustrated customers & offer fast team escalation.',
    rule: 'If a customer sounds frustrated or upset, apologize empathetically without arguing and assure priority team follow-up.'
  },
  {
    id: 'mod_refund_policy',
    name: 'Refund & Return Policy Guard',
    category: 'Support',
    desc: 'Answer exchange/refund rules strictly from your FAQs.',
    rule: 'Answer return, cancellation, and refund questions strictly according to our stated FAQs; never promise unauthorized refunds.'
  },
  {
    id: 'mod_order_status',
    name: 'Delivery & Order Status Helper',
    category: 'Support',
    desc: 'Ask for order ID or phone number to assist tracking.',
    rule: 'When asked about delivery status, ask for the order reference ID or registered phone number so our team can share live tracking.'
  },
  {
    id: 'mod_booking_slot',
    name: 'Appointment & Slot Scheduler',
    category: 'Bookings',
    desc: 'Collect preferred date, time slot & service type smoothly.',
    rule: 'For appointments or bookings, ask for the preferred date, time slot, and service type, then confirm details clearly.'
  },
  {
    id: 'mod_after_hours',
    name: 'After-Hours 24/7 Receptionist',
    category: 'Bookings',
    desc: 'Capture messages outside business hours and promise callback.',
    rule: 'If contacted outside business hours, let the customer know their message is noted and confirm the team will reply first thing during open hours.'
  },
  {
    id: 'mod_payment_helper',
    name: 'Razorpay & UPI Payment Helper',
    category: 'Payments',
    desc: 'Guide buyers through UPI / Razorpay checkout smoothly.',
    rule: 'When a customer is ready to pay, guide them cleanly on how to complete UPI or online checkout and reassure them of instant confirmation.'
  },
  {
    id: 'mod_faq_strict',
    name: 'Strict FAQ Grounding Guard',
    category: 'Support',
    desc: 'Never hallucinate policies — stay grounded in your FAQs.',
    rule: 'Never invent prices, discounts, or policies that are not in our FAQs or catalog. Offer to connect a team member if unsure.'
  },
  {
    id: 'mod_multilingual',
    name: 'Auto-Language Matcher',
    category: 'Language',
    desc: 'Reply natively in English, Malayalam, Manglish, Hindi, or Hinglish.',
    rule: 'Automatically detect and reply in the exact language and script the customer uses (English, Malayalam, Manglish, Hindi, or Hinglish).'
  },
  {
    id: 'mod_concise_wa',
    name: 'Crisp WhatsApp Style',
    category: 'Language',
    desc: 'Keep every reply short (1-3 lines), mobile-friendly & scannable.',
    rule: 'Keep every reply concise (1 to 3 short sentences max), warm, and easy to read on a phone screen.'
  },
  {
    id: 'mod_vip_care',
    name: 'VIP & Repeat Buyer Care',
    category: 'Leads',
    desc: 'Give repeat/high-value customers warm priority attention.',
    rule: 'Acknowledge returning or bulk buyers warmly and prioritize fast answers and easy reordering.'
  },
  {
    id: 'mod_review_collector',
    name: '5-Star Review Collector',
    category: 'Leads',
    desc: 'Invite happy customers to share quick feedback or a review.',
    rule: 'When a customer expresses satisfaction or thanks you after a completed order, thank them warmly and invite a quick review.'
  },
  {
    id: 'mod_spam_filter',
    name: 'Spam & Irrelevant Shield',
    category: 'Leads',
    desc: 'Politely close promotional spam without wasting replies.',
    rule: 'If a message is obvious promotional spam unrelated to our business, respond in one polite short line or decline cleanly.'
  }
];

const MODULE_MARKER = '\n\n--- WAPP_AI_MODULES ---\n';

const QUICK_SIM_PROMPTS = [
  'Hi, what are your prices?',
  'I want to book a slot tomorrow',
  'I have a support issue',
  'Can I talk to a human?'
];

function normalizeTier(raw) {
  const v = String(raw || '').toLowerCase();
  if (v === 'whape_max' || v === 'yc') return 'whape_max';
  if (v === 'whape_pro' || v === 'claude') return 'whape_pro';
  return 'whape_lite';
}

function splitPromptAndModules(fullPrompt) {
  const raw = String(fullPrompt || '');
  const idx = raw.indexOf(MODULE_MARKER);
  if (idx === -1) return { basePrompt: raw, moduleBlock: '' };
  return {
    basePrompt: raw.slice(0, idx).trim(),
    moduleBlock: raw.slice(idx + MODULE_MARKER.length).trim()
  };
}

function buildCombinedPrompt(basePrompt, enabledIds, customModules) {
  const activeBuiltin = BUILTIN_AI_MODULES.filter((m) => enabledIds.includes(m.id));
  const activeCustom = (customModules || []).filter((m) => m.enabled !== false && m.rule?.trim());
  const rules = [
    ...activeBuiltin.map((m) => `- [${m.name}] ${m.rule}`),
    ...activeCustom.map((m) => `- [${m.name}] ${m.rule.trim()}`)
  ];
  const cleanBase = String(basePrompt || '').trim();
  if (rules.length === 0) return cleanBase;
  return `${cleanBase}${MODULE_MARKER}${rules.join('\n')}`;
}

export default function AiSettingsView({
  user,
  workspace,
  isPro = false,
  onOpenUpgrade,
  onNavigate,
  showToast
}) {
  const safeUid = String(user?.id || user?.email || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_');
  const modStorageKey = `wh_wapp_ai_modules_v1_${safeUid}`;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [activeTab, setActiveTab] = useState('modules'); // 'modules' | 'prompt' | 'faqs' | 'handover'
  const [modCategory, setModCategory] = useState('All');
  const [modQuery, setModQuery] = useState('');

  // Saved module selections & custom designed modules
  const [enabledModuleIds, setEnabledModuleIds] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(modStorageKey) || '{}');
      if (Array.isArray(saved.enabledIds)) return saved.enabledIds;
    } catch { }
    return ['mod_catalog_concierge', 'mod_multilingual', 'mod_concise_wa'];
  });
  const [customModules, setCustomModules] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(modStorageKey) || '{}');
      if (Array.isArray(saved.custom)) return saved.custom;
    } catch { }
    return [];
  });

  // Add custom module inline form
  const [showAddMod, setShowAddMod] = useState(false);
  const [newModName, setNewModName] = useState('');
  const [newModCat, setNewModCat] = useState('Custom');
  const [newModRule, setNewModRule] = useState('');

  // Core AI config
  const [enabled, setEnabled] = useState(true);
  const [billingMode, setBillingMode] = useState('managed');
  const [selectedModel, setSelectedModel] = useState('whape_lite');
  const [byokProvider, setByokProvider] = useState('gemini');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [hasCustomKey, setHasCustomKey] = useState(false);
  const [keyMask, setKeyMask] = useState('');

  const [basePrompt, setBasePrompt] = useState('');
  const [faqs, setFaqs] = useState('');
  const [includeCatalog, setIncludeCatalog] = useState(true);
  const [handoverText, setHandoverText] = useState('human, agent, call me, manager');
  const [handoverMessage, setHandoverMessage] = useState('');
  const [maxDailyReplies, setMaxDailyReplies] = useState(200);
  const [usedToday, setUsedToday] = useState(0);

  // Top Live Bot Simulator state
  const [chatHistory, setChatHistory] = useState([
    { role: 'meta', text: 'Send a message below to test Wapp AI live with your active modules, FAQs & catalog.' }
  ]);
  const [testInput, setTestInput] = useState('');
  const [testing, setTesting] = useState(false);

  const persistModulesLocal = (ids, custom) => {
    try {
      localStorage.setItem(modStorageKey, JSON.stringify({ enabledIds: ids, custom }));
    } catch { }
  };

  const applyServerConfig = (ai) => {
    setEnabled(Boolean(ai.enabled));
    const mode = ai.billingMode === 'byok' ? 'byok' : 'managed';
    setBillingMode(mode);
    if (mode === 'managed') {
      setSelectedModel(normalizeTier(ai.provider));
    } else {
      setByokProvider(BYOK_PROVIDERS.some((p) => p.id === ai.provider) ? ai.provider : 'gemini');
    }
    setHasCustomKey(Boolean(ai.hasCustomKey));
    setKeyMask(ai.keyMask || '');
    const split = splitPromptAndModules(ai.systemPrompt || '');
    setBasePrompt(split.basePrompt);
    // Sync enabled built-in modules from saved server prompt if present
    if (split.moduleBlock) {
      const matchedIds = BUILTIN_AI_MODULES.filter((m) =>
        split.moduleBlock.includes(`[${m.name}]`)
      ).map((m) => m.id);
      if (matchedIds.length > 0) {
        setEnabledModuleIds(matchedIds);
      }
    }
    setFaqs(ai.faqs || '');
    setIncludeCatalog(ai.includeCatalog !== false);
    setHandoverText((ai.handoverKeywords || []).join(', '));
    setHandoverMessage(ai.handoverMessage || '');
    setMaxDailyReplies(ai.maxDailyReplies || 200);
    setUsedToday(ai.usedToday || 0);
  };

  useEffect(() => {
    let active = true;
    fetchWorkspaceAI().then((res) => {
      if (!active) return;
      if (res.success && res.ai) applyServerConfig(res.ai);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const activeModelObj = MODELS.find((m) => m.id === selectedModel) || MODELS[0];
  const activeByokObj = BYOK_PROVIDERS.find((p) => p.id === byokProvider) || BYOK_PROVIDERS[0];
  const products = workspace?.crm?.products || [];
  const catalogCount = products.length;

  const combinedPrompt = useMemo(
    () => buildCombinedPrompt(basePrompt, enabledModuleIds, customModules),
    [basePrompt, enabledModuleIds, customModules]
  );

  const toggleBuiltinModule = (id) => {
    setEnabledModuleIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      persistModulesLocal(next, customModules);
      return next;
    });
  };

  const handleAddCustomModule = (e) => {
    e.preventDefault();
    const name = newModName.trim();
    const rule = newModRule.trim();
    if (!name || !rule) return;
    const nextCustom = [
      {
        id: `cmod_${Date.now().toString(36)}`,
        name,
        category: newModCat || 'Custom',
        desc: rule.length > 84 ? `${rule.slice(0, 81)}...` : rule,
        rule,
        enabled: true
      },
      ...customModules
    ];
    setCustomModules(nextCustom);
    persistModulesLocal(enabledModuleIds, nextCustom);
    setNewModName('');
    setNewModRule('');
    setShowAddMod(false);
    if (showToast) showToast(`Module "${name}" added — click Save Wapp AI to publish`);
  };

  const toggleCustomModule = (id) => {
    const next = customModules.map((m) => (m.id === id ? { ...m, enabled: m.enabled === false } : m));
    setCustomModules(next);
    persistModulesLocal(enabledModuleIds, next);
  };

  const deleteCustomModule = (id) => {
    const next = customModules.filter((m) => m.id !== id);
    setCustomModules(next);
    persistModulesLocal(enabledModuleIds, next);
  };

  const filteredModules = useMemo(() => {
    const q = modQuery.trim().toLowerCase();
    const all = [
      ...customModules.map((m) => ({ ...m, isCustom: true })),
      ...BUILTIN_AI_MODULES.map((m) => ({ ...m, isCustom: false }))
    ];
    return all.filter((m) => {
      if (modCategory !== 'All' && m.category !== modCategory) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.desc.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q)
      );
    });
  }, [modCategory, modQuery, customModules]);

  const activeModulesTotal =
    enabledModuleIds.length + customModules.filter((m) => m.enabled !== false).length;

  const handleSave = async (e, { clearKey = false } = {}) => {
    if (e) e.preventDefault();
    if (!isPro) {
      if (onOpenUpgrade) onOpenUpgrade('pro');
      return;
    }
    setSaving(true);
    const handoverKeywords = handoverText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const providerToSave = billingMode === 'managed' ? selectedModel : byokProvider;
    const res = await saveWorkspaceAI({
      configured: true,
      enabled,
      billingMode,
      provider: providerToSave,
      model: billingMode === 'managed' ? selectedModel : '',
      apiKey: clearKey ? '' : apiKeyInput.trim(),
      clearKey,
      systemPrompt: combinedPrompt,
      faqs,
      includeCatalog,
      handoverKeywords,
      handoverMessage,
      maxDailyReplies: Number(maxDailyReplies) || 200
    });
    setSaving(false);

    if (res.success && res.ai) {
      applyServerConfig(res.ai);
      setApiKeyInput('');
      if (showToast) showToast(clearKey ? 'API Key removed' : 'Wapp AI saved');
    } else if (showToast) {
      showToast(res.error || 'Could not save Wapp AI settings');
    }
  };

  const runSimMessage = async (msgText) => {
    const q = String(msgText || '').trim();
    if (!q || testing) return;
    setTestInput('');
    setTesting(true);
    setChatHistory((prev) => [...prev, { role: 'user', text: q }]);

    const res = await testWorkspaceAI(q, combinedPrompt);
    setTesting(false);

    if (res.success && res.result) {
      setChatHistory((prev) => [
        ...prev,
        {
          role: 'bot',
          text: res.result.reply,
          meta: `${res.result.model || activeModelObj.name} · ${res.result.durationMs || 0}ms${res.result.handover ? ' · Handover triggered' : ''}`
        }
      ]);
    } else {
      setChatHistory((prev) => [
        ...prev,
        { role: 'error', text: res.error || 'Could not generate a Wapp AI reply right now.' }
      ]);
    }
  };

  if (loading) {
    return (
      <div className="p-10 flex items-center justify-center gap-2 text-xs text-[#7D7A72]">
        <Loader2 className="w-4 h-4 animate-spin" />
        Loading Wapp AI...
      </div>
    );
  }

  // FREE / BASIC PLAN VIEW: PRO GATE
  if (!isPro) {
    return (
      <div className="w-full max-w-4xl mx-auto space-y-5 pb-10">
        <div className="rounded-2xl bg-[#171614] text-white p-6 sm:p-7 space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-[#25D366] text-[11px] font-mono font-semibold">
            <Crown className="w-3.5 h-3.5" />
            <span>PRO PLAN REQUIRED FOR WAPP AI</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
            Wapp AI — Modular 24/7 WhatsApp Intelligence
          </h2>
          <p className="text-xs sm:text-sm text-white/75 leading-relaxed max-w-2xl">
            On the <strong>Free plan</strong>, you can build unlimited visual automations using <strong>Trigger Words</strong> and <strong>1-2-3-4 Numbered Menus</strong>. Upgrade to <strong>Pro (₹299/mo)</strong> to unlock Wapp AI modules, live bot simulator, and automatic FAQ + Catalog replies.
          </p>
          <div className="flex items-center gap-3 flex-wrap pt-1">
            <button
              type="button"
              onClick={() => onOpenUpgrade && onOpenUpgrade('pro')}
              className="px-5 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1EC35B] text-[#0A3416] text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <Crown className="w-4 h-4" />
              <span>Upgrade to Pro · ₹299/mo</span>
            </button>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('automations')}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ListOrdered className="w-4 h-4" />
                <span>Build Free 1-2-3-4 Visual Flow</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const dailyPct = Math.min(100, Math.round(((usedToday || 0) / Math.max(1, Number(maxDailyReplies) || 200)) * 100));

  return (
    <div className="w-full space-y-4 pb-8">
      {/* CLEAN TOP HEADER BAR (No Draft badge, No Flow Canvas / Sheets / Auto-Reply buttons) */}
      <div className="bg-white border border-[#DEDCD4] rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#171614] text-[#25D366] flex items-center justify-center shrink-0">
            <Bot className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-[15.5px] font-semibold text-[#171614] tracking-tight">
                Wapp AI
              </h2>
              <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-[#171614] text-[#25D366]">
                <Crown className="w-2.5 h-2.5" />
                PRO
              </span>
              <span className="text-[10.5px] font-mono px-2 py-0.5 rounded-full bg-[#EDF9F2] text-[#128C4A] border border-[#CBEFD9]">
                {activeModulesTotal} modules active
              </span>
            </div>
            <p className="text-[11.5px] text-[#7D7A72] truncate">
              Design modular AI behaviors trained on your FAQs, rules &amp; product catalog
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={(e) => handleSave(e)}
          className="px-4 py-2 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
          <span>{saving ? 'Saving...' : 'Save Wapp AI'}</span>
        </button>
      </div>

      {/* TOP LIVE BOT SIMULATOR (Full-width prominent test bar) */}
      <div className="bg-white border border-[#DEDCD4] rounded-2xl overflow-hidden">
        <div className="px-4 py-2.5 bg-[#171614] text-white flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#25D366]" />
            <span className="text-xs font-semibold">Live Wapp AI Simulator</span>
            <span className="text-[10.5px] font-mono text-white/60">
              · {billingMode === 'managed' ? activeModelObj.name : activeByokObj.label}
            </span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {QUICK_SIM_PROMPTS.map((qp) => (
              <button
                key={qp}
                type="button"
                disabled={testing}
                onClick={() => runSimMessage(qp)}
                className="hidden md:inline-flex px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[10.5px] text-white/85 transition-colors cursor-pointer"
              >
                {qp}
              </button>
            ))}
            <button
              type="button"
              onClick={() =>
                setChatHistory([
                  { role: 'meta', text: 'Simulator cleared. Send a message to test Wapp AI live.' }
                ])
              }
              className="text-[11px] text-white/70 hover:text-white inline-flex items-center gap-1 cursor-pointer ml-1"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Clear</span>
            </button>
          </div>
        </div>

        <div className="max-h-[220px] min-h-[120px] overflow-y-auto p-3.5 space-y-2.5 bg-[#F6F5F1]">
          {chatHistory.map((m, i) => (
            <div key={i} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div
                className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-[#171614] text-white rounded-br-sm'
                    : m.role === 'error'
                      ? 'bg-red-50 border border-red-200 text-red-700 flex items-center gap-1.5'
                      : m.role === 'meta'
                        ? 'bg-white/85 border border-dashed border-[#D5D1C6] text-[#66635B] text-[11px]'
                        : 'bg-[#EDF9F2] border border-[#CBEFD9] text-[#171614] rounded-bl-sm'
                }`}
              >
                {m.role === 'error' && <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
                <span>{m.text}</span>
              </div>
              {m.meta && (
                <span className="text-[10px] font-mono text-[#9A968C] mt-0.5 px-1">
                  {m.meta}
                </span>
              )}
            </div>
          ))}
          {testing && (
            <div className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-white border border-[#EAE8E1] text-xs text-[#66635B]">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#128C4A]" />
              <span>Wapp AI thinking...</span>
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSimMessage(testInput);
          }}
          className="p-2.5 bg-white border-t border-[#EAE8E1] flex items-center gap-2"
        >
          <input
            type="text"
            value={testInput}
            onChange={(e) => setTestInput(e.target.value)}
            placeholder="Test Wapp AI like a customer (e.g. What are your prices? Do you deliver today?)"
            className="flex-1 px-3.5 py-2 rounded-xl bg-[#FAF9F6] border border-[#DEDCD4] focus:border-[#171614] focus:bg-white text-xs outline-none"
          />
          <button
            type="submit"
            disabled={testing || !testInput.trim()}
            className="px-4 py-2 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Test</span>
          </button>
        </form>
      </div>

      {/* MAIN 2-COLUMN WORKSPACE: LEFT MODULES & DESIGNER (7 cols) | RIGHT API KEY, BOT RULES & CATALOG BOX (5 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT 7 COLS: WAPP AI MODULES BUILDER + PROMPT + FAQS + HANDOVER */}
        <div className="xl:col-span-7 bg-white border border-[#DEDCD4] rounded-2xl overflow-hidden">
          <div className="px-4 pt-3 border-b border-[#EFECE4] flex items-center gap-1 overflow-x-auto">
            {[
              { id: 'modules', label: `AI Modules (${activeModulesTotal})`, icon: Layers },
              { id: 'prompt', label: 'Bot Prompt & Role', icon: Bot },
              { id: 'faqs', label: 'FAQs & Policies', icon: BookOpen },
              { id: 'handover', label: 'Human Handover', icon: ShieldAlert }
            ].map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`px-3 py-2 text-xs font-medium inline-flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'border-[#171614] text-[#171614] font-semibold'
                      : 'border-transparent text-[#7D7A72] hover:text-[#171614]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-5 space-y-4">
            {/* TAB 1: MODULES DESIGNER & LIBRARY */}
            {activeTab === 'modules' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-[#9A968C] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={modQuery}
                      onChange={(e) => setModQuery(e.target.value)}
                      placeholder="Search Wapp AI modules (sales, booking, support, multilingual...)"
                      className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] focus:border-[#171614] focus:bg-white text-xs outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddMod((v) => !v)}
                    className="px-3.5 py-2 rounded-xl bg-[#171614] hover:bg-[#2B2A27] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Design Module</span>
                  </button>
                </div>

                {/* Inline Custom Module Designer */}
                {showAddMod && (
                  <form
                    onSubmit={handleAddCustomModule}
                    className="p-4 rounded-xl bg-[#FAF9F6] border border-[#DEDCD4] space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#171614] inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#128C4A]" />
                        Create Custom Wapp AI Module
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowAddMod(false)}
                        className="text-[11px] text-[#7D7A72] hover:text-[#171614] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        value={newModName}
                        onChange={(e) => setNewModName(e.target.value)}
                        placeholder="Module name (e.g. EMI Advisor)"
                        className="sm:col-span-2 px-3 py-2 rounded-xl bg-white border border-[#D4D1C8] text-xs outline-none focus:border-[#171614]"
                      />
                      <select
                        value={newModCat}
                        onChange={(e) => setNewModCat(e.target.value)}
                        className="px-3 py-2 rounded-xl bg-white border border-[#D4D1C8] text-xs outline-none"
                      >
                        {MODULE_CATEGORIES.filter((c) => c !== 'All').map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                    <textarea
                      rows={2}
                      value={newModRule}
                      onChange={(e) => setNewModRule(e.target.value)}
                      placeholder="Describe the exact rule/behavior for this module..."
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#D4D1C8] text-xs outline-none resize-none focus:border-[#171614]"
                    />
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={!newModName.trim() || !newModRule.trim()}
                        className="px-4 py-1.5 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                      >
                        Add Module
                      </button>
                    </div>
                  </form>
                )}

                {/* Category Filter Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {MODULE_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setModCategory(cat)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap cursor-pointer border transition-colors ${
                        modCategory === cat
                          ? 'bg-[#171614] text-white border-[#171614]'
                          : 'bg-[#FAF9F6] text-[#66635B] border-[#EAE8E1] hover:text-[#171614]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                {/* Modules Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[460px] overflow-y-auto pr-0.5">
                  {filteredModules.map((mod) => {
                    const isOn = mod.isCustom
                      ? mod.enabled !== false
                      : enabledModuleIds.includes(mod.id);
                    return (
                      <div
                        key={mod.id}
                        onClick={() =>
                          mod.isCustom ? toggleCustomModule(mod.id) : toggleBuiltinModule(mod.id)
                        }
                        className={`p-3 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                          isOn
                            ? 'bg-[#EDF9F2] border-[#CBEFD9]'
                            : 'bg-[#FAF9F6] border-[#EAE8E1] hover:border-[#D4D1C8]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-semibold text-[#171614]">
                                {mod.name}
                              </span>
                              <span className="text-[9.5px] font-mono uppercase px-1.5 py-0.5 rounded bg-white/80 border border-black/5 text-[#66635B]">
                                {mod.category}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#66635B] mt-1 leading-snug">
                              {mod.desc}
                            </p>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {mod.isCustom && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  deleteCustomModule(mod.id);
                                }}
                                className="p-1 rounded-lg text-[#8E8B82] hover:text-red-600 hover:bg-white cursor-pointer"
                                title="Delete custom module"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <span
                              className={`w-5 h-5 rounded-full flex items-center justify-center border ${
                                isOn
                                  ? 'bg-[#128C4A] border-[#128C4A] text-white'
                                  : 'bg-white border-[#CFCBC0] text-transparent'
                              }`}
                            >
                              <Check className="w-3 h-3" />
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 2: BOT PROMPT & ROLE */}
            {activeTab === 'prompt' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#171614] mb-1">
                    Core instructions for Wapp AI
                  </label>
                  <p className="text-[11.5px] text-[#7D7A72] mb-2">
                    Describe your business, tone, and how Wapp AI should respond. Your enabled modules are automatically attached.
                  </p>
                  <textarea
                    rows={6}
                    value={basePrompt}
                    onChange={(e) => setBasePrompt(e.target.value)}
                    placeholder="e.g. You are our WhatsApp assistant. Reply in 1-2 short lines using our product prices and FAQs..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#D4D1C8] focus:border-[#171614] focus:bg-white text-sm outline-none resize-none leading-relaxed"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-[#9A968C]">
                    Quick role templates
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {PERSONA_CHIPS.map((chip) => (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => setBasePrompt(chip.prompt)}
                        className="px-2.5 py-1 rounded-lg bg-[#FAF9F6] hover:bg-[#EDF9F2] border border-[#E3E0D7] hover:border-[#CBEFD9] text-xs font-medium text-[#55524B] hover:text-[#128C4A] transition-colors cursor-pointer"
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: FAQS & POLICIES */}
            {activeTab === 'faqs' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#171614] mb-1">
                    Business FAQs, timings &amp; store policies
                  </label>
                  <p className="text-[11.5px] text-[#7D7A72] mb-2">
                    Paste timings, address, delivery terms, refund rules, and common Q&amp;As so Wapp AI answers accurately.
                  </p>
                  <textarea
                    rows={8}
                    value={faqs}
                    onChange={(e) => setFaqs(e.target.value)}
                    placeholder="Open Mon-Sat 10 AM to 8 PM. Free delivery above ₹999. Cash on delivery & UPI accepted."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#D4D1C8] focus:border-[#171614] focus:bg-white text-sm outline-none resize-none leading-relaxed"
                  />
                </div>
              </div>
            )}

            {/* TAB 4: HUMAN HANDOVER */}
            {activeTab === 'handover' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#171614] mb-1">
                    Pause AI &amp; alert team if customer says
                  </label>
                  <input
                    type="text"
                    value={handoverText}
                    onChange={(e) => setHandoverText(e.target.value)}
                    placeholder="human, agent, call me, manager"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#D4D1C8] text-xs outline-none focus:border-[#171614] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#171614] mb-1">
                    Handover reply sent to customer
                  </label>
                  <textarea
                    rows={4}
                    value={handoverMessage}
                    onChange={(e) => setHandoverMessage(e.target.value)}
                    placeholder="Connecting you to a live team member right now. Someone will reply shortly."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#D4D1C8] text-xs outline-none resize-none focus:border-[#171614] focus:bg-white"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT 5 COLS: REDESIGNED CONTROL BOX FOR API KEY, BOT RULES & CATALOG */}
        <form onSubmit={handleSave} className="xl:col-span-5 space-y-4">
          {/* Card 1: Bot Status & Daily Limit */}
          <div className="bg-white border border-[#DEDCD4] rounded-2xl p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-[#128C4A]" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#171614]">
                  Bot Status &amp; Rules
                </h3>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                onClick={() => setEnabled((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer ${
                  enabled
                    ? 'bg-[#EDF9F2] border-[#CBEFD9] text-[#128C4A]'
                    : 'bg-[#FAF9F6] border-[#EAE8E1] text-[#66635B]'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${enabled ? 'bg-[#25D366]' : 'bg-[#B0AEA8]'}`} />
                <span>{enabled ? 'Active' : 'Paused'}</span>
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#66635B]">Daily AI Replies</span>
                <span className="font-mono font-semibold text-[#171614]">
                  {usedToday} / {maxDailyReplies}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#F0EFEA] overflow-hidden">
                <div className="h-full rounded-full bg-[#128C4A]" style={{ width: `${Math.max(3, dailyPct)}%` }} />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <label className="text-xs text-[#55524B]">Daily reply cap</label>
              <input
                type="number"
                min={10}
                max={5000}
                value={maxDailyReplies}
                onChange={(e) => setMaxDailyReplies(e.target.value)}
                className="w-28 px-2.5 py-1.5 rounded-xl bg-[#FAF9F6] border border-[#D4D1C8] text-xs font-mono text-right outline-none"
              />
            </div>
          </div>

          {/* Card 2: AI Engine & Own API Key Box */}
          <div className="bg-white border border-[#DEDCD4] rounded-2xl p-4 space-y-3.5">
            <div className="flex items-center gap-2">
              <Key className="w-4 h-4 text-[#171614]" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#171614]">
                AI Model &amp; API Key
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1]">
              <button
                type="button"
                onClick={() => setBillingMode('managed')}
                className={`py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  billingMode === 'managed'
                    ? 'bg-[#171614] text-white'
                    : 'text-[#66635B] hover:text-[#171614]'
                }`}
              >
                Whape AI
              </button>
              <button
                type="button"
                onClick={() => setBillingMode('byok')}
                className={`py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  billingMode === 'byok'
                    ? 'bg-[#171614] text-white'
                    : 'text-[#66635B] hover:text-[#171614]'
                }`}
              >
                Own API Key
              </button>
            </div>

            {billingMode === 'managed' ? (
              <div className="space-y-2">
                {MODELS.map((m) => {
                  const sel = selectedModel === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelectedModel(m.id)}
                      className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        sel
                          ? 'border-[#128C4A] bg-[#EDF9F2]'
                          : 'border-[#EAE8E1] bg-[#FAF9F6] hover:border-[#CFCBC0]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#171614]">{m.name}</div>
                        <div className="text-[10.5px] text-[#66635B] truncate">{m.desc}</div>
                      </div>
                      <span className="font-mono text-xs font-bold text-[#171614] shrink-0">
                        {m.rate}
                        <span className="font-normal text-[10px] text-[#7D7A72]">{m.unit}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2.5">
                <select
                  value={byokProvider}
                  onChange={(e) => setByokProvider(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#D4D1C8] text-xs outline-none"
                >
                  {BYOK_PROVIDERS.map((p) => (
                    <option key={p.id} value={p.id}>{p.label}</option>
                  ))}
                </select>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-medium text-[#55524B]">Secret Key</label>
                    {hasCustomKey && (
                      <button
                        type="button"
                        onClick={() => handleSave(null, { clearKey: true })}
                        className="text-[11px] text-red-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        Remove
                      </button>
                    )}
                  </div>
                  <input
                    type="password"
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    placeholder={hasCustomKey ? `Saved (${keyMask})` : `Paste key (${activeByokObj.hint})`}
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#D4D1C8] text-xs font-mono outline-none focus:border-[#171614] focus:bg-white"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Card 3: Catalog Sync Box */}
          <div className="bg-white border border-[#DEDCD4] rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-[#128C4A]" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#171614]">
                  Product Catalog ({catalogCount})
                </h3>
              </div>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('crm')}
                  className="text-[11px] font-medium text-[#128C4A] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                >
                  Manage <ArrowUpRight className="w-3 h-3" />
                </button>
              )}
            </div>

            <label className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] cursor-pointer">
              <span className="text-xs font-medium text-[#171614]">
                Sync catalog prices &amp; stock to Wapp AI
              </span>
              <input
                type="checkbox"
                checked={includeCatalog}
                onChange={(e) => setIncludeCatalog(e.target.checked)}
                className="accent-[#128C4A] w-4 h-4"
              />
            </label>

            {catalogCount > 0 ? (
              <div className="space-y-1.5 max-h-[140px] overflow-y-auto">
                {products.slice(0, 6).map((p) => (
                  <div
                    key={p.id}
                    className="px-2.5 py-1.5 rounded-lg bg-[#FAF9F6] border border-[#F0EFEA] flex items-center justify-between text-xs"
                  >
                    <span className="font-medium text-[#171614] truncate">{p.name}</span>
                    <span className="font-mono text-[11px] text-[#128C4A] font-semibold shrink-0 ml-2">
                      {p.price}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-[#7D7A72]">
                No catalog items yet. Add products in CRM Chats → Products to let Wapp AI quote prices automatically.
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-xl bg-[#171614] hover:bg-[#2B2A27] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              <span>{saving ? 'Saving Wapp AI...' : 'Save All Wapp AI Settings'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
