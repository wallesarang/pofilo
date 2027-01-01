import React, { useState, useEffect, useMemo, useRef } from 'react';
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
  ListOrdered,
  RotateCcw,
  Key,
  Plus,
  Search,
  Package,
  MessageSquare,
  X,
  ChevronDown,
  ChevronUp,
  GripHorizontal,
  ArrowUpRight,
  FileText,
  Download
} from 'lucide-react';
import {
  fetchWorkspaceAI,
  saveWorkspaceAI,
  testWorkspaceAI,
  fetchBusinessReadme,
  saveBusinessReadme,
  fetchDailyLearning,
  setDailyLearningEnabled,
  runDailyLearningNow
} from '../../lib/workspaceApi';
import { buildBezierPath } from './N8nCanvas';

const MODELS = [
  {
    id: 'whape_lite',
    name: 'Whape Lite',
    rate: '₹0.10',
    unit: '/reply',
    desc: 'Fast replies · English, Malayalam, Hindi & Hinglish'
  },
  {
    id: 'whape_pro',
    name: 'Whape Pro',
    rate: '₹0.25',
    unit: '/reply',
    desc: 'Detailed, natural answers for FAQs & support'
  },
  {
    id: 'whape_max',
    name: 'Whape Max',
    rate: '₹0.35',
    unit: '/reply',
    desc: 'Smartest AI for sales closing & complex chats'
  }
];

const BYOK_PROVIDERS = [
  { id: 'openrouter', label: 'OpenRouter Key', hint: 'sk-or-v1-...' },
  { id: 'gemini', label: 'Google Gemini Key', hint: 'AIza...' },
  { id: 'openai', label: 'OpenAI Key', hint: 'sk-...' },
  { id: 'deepseek', label: 'DeepSeek Key', hint: 'sk-...' },
  { id: 'anthropic', label: 'Anthropic (Claude) Key', hint: 'sk-ant-...' },
  { id: 'groq', label: 'Groq Key', hint: 'gsk_...' }
];

const PERSONA_CHIPS = [
  {
    label: 'Sales Closer',
    prompt:
      'You are our friendly WhatsApp sales assistant. Reply in 1-2 crisp sentences, quote exact prices from our catalog, and guide buyers to order.'
  },
  {
    label: 'Support Agent',
    prompt:
      'You are a polite customer support assistant. Answer clearly using our FAQs and timings. Hand over to our team if the customer asks for an agent.'
  },
  {
    label: 'Lead Qualifier',
    prompt:
      'Greet leads warmly, ask 1 short qualifying question about what they need and their city/budget, and keep replies concise.'
  },
  {
    label: 'Multilingual',
    prompt:
      'Reply warmly in the exact language the customer uses (English, Malayalam, Manglish, Hindi, or Hinglish) in 1-2 short sentences.'
  }
];

const BUILTIN_PROMPT_MODULES = [
  {
    id: 'mod_catalog_concierge',
    name: 'Catalog & Prices',
    category: 'Sales',
    rule: 'Always check the synced CRM product catalog and quote exact product names and prices without inventing items.'
  },
  {
    id: 'mod_multilingual',
    name: 'Auto-Language',
    category: 'Language',
    rule: 'Automatically detect and reply in the exact language and script the customer uses (English, Malayalam, Manglish, Hindi, or Hinglish).'
  },
  {
    id: 'mod_concise_wa',
    name: 'Short WA Replies',
    category: 'Style',
    rule: 'Keep every reply concise (1 to 3 short sentences max), warm, and easy to read on a phone screen.'
  },
  {
    id: 'mod_lead_qualify',
    name: 'Lead Qualifier',
    category: 'Leads',
    rule: 'When a new prospect shows interest, ask 1 short qualifying question (requirement, quantity, or timeline).'
  },
  {
    id: 'mod_order_capture',
    name: 'Order Extractor',
    category: 'Sales',
    rule: 'When a buyer wants to order, confirm the product name, quantity/size, and ask for their full delivery address and PIN code.'
  },
  {
    id: 'mod_upsell',
    name: 'Smart Upsell',
    category: 'Sales',
    rule: 'After answering a product question, gently suggest one complementary add-on or bundle deal.'
  },
  {
    id: 'mod_bulk_quote',
    name: 'Bulk / B2B Quote',
    category: 'Sales',
    rule: 'For wholesale or bulk orders, collect required quantity, city, and timeline for a custom quote.'
  },
  {
    id: 'mod_support_triage',
    name: 'Support Triage',
    category: 'Support',
    rule: 'For support issues, ask for the order ID or issue summary in 1 line and give a calm fix if covered in FAQs.'
  },
  {
    id: 'mod_sentiment_guard',
    name: 'Angry Guard',
    category: 'Support',
    rule: 'If a customer sounds frustrated or upset, apologize empathetically without arguing and assure priority team follow-up.'
  },
  {
    id: 'mod_refund_policy',
    name: 'Refund Guard',
    category: 'Support',
    rule: 'Answer return, cancellation, and refund questions strictly from our FAQs; never promise unauthorized refunds.'
  },
  {
    id: 'mod_booking_slot',
    name: 'Slot Scheduler',
    category: 'Bookings',
    rule: 'For appointments or bookings, ask for preferred date, time slot, and service type, then confirm clearly.'
  },
  {
    id: 'mod_after_hours',
    name: 'After-Hours Desk',
    category: 'Bookings',
    rule: 'Outside business hours, note the customer request and confirm the team will reply first thing during open hours.'
  },
  {
    id: 'mod_payment_helper',
    name: 'UPI / Pay Helper',
    category: 'Payments',
    rule: 'Guide ready buyers smoothly through UPI or Razorpay checkout and reassure them of instant confirmation.'
  },
  {
    id: 'mod_faq_strict',
    name: 'Strict FAQ Only',
    category: 'Support',
    rule: 'Never invent prices, discounts, or policies not in our FAQs or catalog. Offer a team member if unsure.'
  },
  {
    id: 'mod_vip_care',
    name: 'VIP Buyer Care',
    category: 'Leads',
    rule: 'Acknowledge returning or high-value buyers warmly and prioritize quick answers and easy reordering.'
  },
  {
    id: 'mod_review_collector',
    name: 'Review Collector',
    category: 'Leads',
    rule: 'When a customer thanks you after a completed order, thank them warmly and invite a quick 5-star review.'
  }
];

const MODULE_MARKER = '\n\n--- WAPP_AI_MODULES ---\n';

const DEFAULT_POS = {
  trigger: { x: 20, y: 50 },
  agent: { x: 266, y: 36 },
  reply: { x: 580, y: 50 },
  model: { x: 18, y: 218 },
  readme: { x: 204, y: 218 },
  knowledge: { x: 390, y: 218 },
  handover: { x: 576, y: 218 }
};

const STARTER_BUSINESS_README = `# BUSINESS.md — Business Model & AI Context

## 1. Business Overview
- **Business Name:** Untitled
- **What we do:** Describe your core products or services in 1–2 lines.
- **Location & Hours:** City / Online · Mon–Sat, 10 AM – 8 PM

## 2. Products, Services & Pricing
- **Starter Package:** ₹499 — Brief details
- **Pro / Premium Package:** ₹1,499 — Brief details

## 3. Orders, Booking & Delivery Rules
- Delivery / fulfillment time: Same day / 2–4 business days
- Payment modes: UPI / Razorpay / Cash on Delivery
- Minimum order or advance deposit (if any): None

## 4. Refund, Return & Support Policy
- Support SLA: Reply within 15 minutes during business hours
- Refund / exchange window: 7 days

## 5. Brand Tone & Guardrails
- Always reply concisely in 1–3 short WhatsApp lines
- Match the customer's language (English, Malayalam, Manglish, Hindi, Hinglish)
- Never invent prices or discounts not listed above`;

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

function parseSavedModulesFromBlock(block) {
  if (!block) return [];
  const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
  const out = [];
  for (const line of lines) {
    const m = line.match(/^-?\s*\[([^\]]+)\]\s*(.+)$/);
    if (!m) continue;
    const name = m[1].trim();
    const rule = m[2].trim();
    const builtin = BUILTIN_PROMPT_MODULES.find((b) => b.name.toLowerCase() === name.toLowerCase());
    out.push({
      id: builtin ? builtin.id : `pmod_${Math.random().toString(36).slice(2, 8)}`,
      name,
      category: builtin ? builtin.category : 'Prompt',
      rule
    });
  }
  return out;
}

function buildCombinedPrompt(basePrompt, attachedModules) {
  const cleanBase = String(basePrompt || '').trim();
  const valid = (attachedModules || []).filter((m) => m.name?.trim() && m.rule?.trim());
  if (valid.length === 0) return cleanBase;
  const lines = valid.map((m) => `- [${m.name.trim()}] ${m.rule.trim()}`);
  return `${cleanBase}${MODULE_MARKER}${lines.join('\n')}`;
}

export default function AiSettingsView({
  user,
  workspace,
  isPro = false,
  urlSubId = '',
  onOpenUpgrade,
  onNavigate,
  showToast
}) {
  const safeUid = String(user?.id || user?.email || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_');
  const posKey = `wh_wapp_ai_pos_v3_${safeUid}`;
  const modKey = `wh_wapp_ai_attached_v2_${safeUid}`;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Selected canvas node: 'agent' | 'model' | 'readme' | 'knowledge' | 'handover' | 'mod:<id>'
  const [selectedNode, setSelectedNode] = useState(() => (urlSubId === 'readme' ? 'readme' : 'agent'));
  const [businessReadme, setBusinessReadme] = useState(() => String(workspace?.businessReadme || ''));
  const [savingReadme, setSavingReadme] = useState(false);
  const [dailyLearning, setDailyLearning] = useState({ enabled: true, history: [] });
  const [runningLearn, setRunningLearn] = useState(false);

  useEffect(() => {
    if (urlSubId === 'readme') setSelectedNode('readme');
  }, [urlSubId]);
  const [nodePos, setNodePos] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(posKey) || 'null');
      if (saved) return { ...DEFAULT_POS, ...saved };
    } catch { }
    return DEFAULT_POS;
  });

  // Attached system-prompt modules rendered as sub-nodes wired under Wapp AI Agent
  const [attachedModules, setAttachedModules] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(modKey) || 'null');
      if (Array.isArray(saved)) return saved;
    } catch { }
    return BUILTIN_PROMPT_MODULES.slice(0, 3);
  });

  // Add Module / Prompt Block Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [modSearch, setModSearch] = useState('');
  const [customName, setCustomName] = useState('');
  const [customRule, setCustomRule] = useState('');

  // Core AI config
  const [enabled, setEnabled] = useState(true);
  const [voiceNoteAutoReply, setVoiceNoteAutoReply] = useState(true);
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

  // Tiny compact Live Simulator box
  const [simOpen, setSimOpen] = useState(true);
  const [chatHistory, setChatHistory] = useState([]);
  const [testInput, setTestInput] = useState('');
  const [testing, setTesting] = useState(false);
  const [litNodes, setLitNodes] = useState(new Set());

  // Draggable canvas nodes
  const dragRef = useRef(null);
  const [draggingId, setDraggingId] = useState(null);

  useEffect(() => {
    const onMove = (e) => {
      if (!dragRef.current) return;
      const d = dragRef.current;
      const dx = e.clientX - d.startX;
      const dy = e.clientY - d.startY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) d.moved = true;
      const nx = Math.max(12, Math.min(680, Math.round((d.origX + dx) / 8) * 8));
      const ny = Math.max(12, Math.min(310, Math.round((d.origY + dy) / 8) * 8));
      setNodePos((prev) => {
        const next = { ...prev, [d.id]: { x: nx, y: ny } };
        try { localStorage.setItem(posKey, JSON.stringify(next)); } catch { }
        return next;
      });
    };
    const onUp = () => {
      if (!dragRef.current) return;
      const d = dragRef.current;
      if (!d.moved && d.selectId) setSelectedNode(d.selectId);
      dragRef.current = null;
      setDraggingId(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [posKey]);

  const startNodeDrag = (e, id, selectId) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    const cur = nodePos[id] || DEFAULT_POS[id] || { x: 40, y: 40 };
    dragRef.current = { id, selectId, startX: e.clientX, startY: e.clientY, origX: cur.x, origY: cur.y, moved: false };
    setDraggingId(id);
  };

  const persistModules = (next) => {
    setAttachedModules(next);
    try { localStorage.setItem(modKey, JSON.stringify(next)); } catch { }
  };

  const applyServerConfig = (ai) => {
    setEnabled(Boolean(ai.enabled));
    setVoiceNoteAutoReply(ai.voiceNoteAutoReply !== false);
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
    const parsed = parseSavedModulesFromBlock(split.moduleBlock);
    if (parsed.length > 0) {
      persistModules(parsed);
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
    Promise.all([fetchWorkspaceAI(), fetchBusinessReadme(), fetchDailyLearning()]).then(([res, rm, dl]) => {
      if (!active) return;
      if (res.success && res.ai) applyServerConfig(res.ai);
      if (rm.success) setBusinessReadme(rm.content || '');
      if (dl.success && dl.learning) setDailyLearning(dl.learning);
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
    () => buildCombinedPrompt(basePrompt, attachedModules),
    [basePrompt, attachedModules]
  );

  const attachBuiltin = (mod) => {
    if (attachedModules.some((m) => m.id === mod.id || m.name.toLowerCase() === mod.name.toLowerCase())) {
      setSelectedNode(`mod:${mod.id}`);
      setShowAddModal(false);
      return;
    }
    const next = [...attachedModules, { ...mod }];
    persistModules(next);
    setSelectedNode(`mod:${mod.id}`);
    setShowAddModal(false);
    if (showToast) showToast(`Added "${mod.name}" prompt module`);
  };

  const attachCustomPromptModule = (e) => {
    e.preventDefault();
    const name = customName.trim();
    const rule = customRule.trim();
    if (!name || !rule) return;
    const id = `cmod_${Date.now().toString(36)}`;
    const next = [...attachedModules, { id, name, category: 'Prompt', rule }];
    persistModules(next);
    setCustomName('');
    setCustomRule('');
    setShowAddModal(false);
    setSelectedNode(`mod:${id}`);
    if (showToast) showToast(`Added "${name}" system prompt block`);
  };

  const updateAttachedModule = (id, patch) => {
    const next = attachedModules.map((m) => (m.id === id ? { ...m, ...patch } : m));
    persistModules(next);
  };

  const removeAttachedModule = (id) => {
    const next = attachedModules.filter((m) => m.id !== id);
    persistModules(next);
    if (selectedNode === `mod:${id}`) setSelectedNode('agent');
  };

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
      voiceNoteAutoReply,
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
      showToast(res.error || 'Could not save Wapp AI');
    }
  };

  const handleSaveReadme = async () => {
    setSavingReadme(true);
    const res = await saveBusinessReadme(businessReadme);
    setSavingReadme(false);
    if (res.success) {
      if (showToast) showToast('BUSINESS.md saved & synced to Wapp AI');
    } else if (showToast) {
      showToast(res.error || 'Could not save BUSINESS.md');
    }
  };

  const handleToggleDailyLearning = async () => {
    const nextVal = !dailyLearning.enabled;
    const res = await setDailyLearningEnabled(nextVal);
    if (res.success && res.learning) {
      setDailyLearning(res.learning);
      if (showToast) showToast(`Daily Auto-Learning ${nextVal ? 'enabled' : 'paused'}`);
    } else if (showToast) {
      showToast(res.error || 'Pro plan required');
    }
  };

  const handleRunDailyLearning = async () => {
    if (runningLearn) return;
    setRunningLearn(true);
    const res = await runDailyLearningNow();
    setRunningLearn(false);
    if (res.success) {
      if (res.learning) setDailyLearning(res.learning);
      if (typeof res.businessReadme === 'string' && res.businessReadme) {
        setBusinessReadme(res.businessReadme);
      }
      if (showToast) {
        showToast(
          `Learned from ${res.entry?.leadsAnalyzed || 0} lead(s) & updated BUSINESS.md`
        );
      }
    } else if (showToast) {
      showToast(res.error || 'Could not run daily learning');
    }
  };

  const handleDownloadReadme = () => {
    const content = businessReadme.trim() || STARTER_BUSINESS_README;
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'BUSINESS.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  const runSim = async (msgText) => {
    const q = String(msgText || '').trim();
    if (!q || testing) return;
    setTestInput('');
    setTesting(true);
    setChatHistory((prev) => [...prev.slice(-10), { role: 'user', text: q }]);

    setLitNodes(new Set(['trigger', 'agent']));
    setTimeout(() => setLitNodes(new Set(['trigger', 'agent', 'model', 'knowledge'])), 150);

    const res = await testWorkspaceAI(q, combinedPrompt);
    setTesting(false);

    if (res.success && res.result) {
      const done = new Set(['trigger', 'agent', 'model', 'knowledge', 'reply']);
      if (res.result.handover) done.add('handover');
      setLitNodes(done);
      setChatHistory((prev) => [
        ...prev.slice(-10),
        {
          role: 'bot',
          text: res.result.reply,
          meta: `${res.result.model || activeModelObj.name}${res.result.chargeINR > 0 ? ` · ₹${Number(res.result.chargeINR).toFixed(2)}` : ''} · ${res.result.durationMs || 0}ms${res.result.handover ? ' · Handover' : ''}`
        }
      ]);
    } else {
      setLitNodes(new Set(['trigger', 'agent']));
      setChatHistory((prev) => [
        ...prev.slice(-10),
        { role: 'error', text: res.error || 'Could not generate a reply.' }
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

  if (!isPro) {
    return (
      <div className="w-full max-w-4xl mx-auto space-y-5 pb-10">
        <div className="rounded-2xl bg-[#171614] text-white p-6 sm:p-7 space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-[#25D366] text-[11px] font-mono font-semibold">
            <Crown className="w-3.5 h-3.5" />
            <span>PRO PLAN REQUIRED FOR WAPP AI</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
            Wapp AI — Visual 24/7 AI Agent Builder
          </h2>
          <p className="text-xs sm:text-sm text-white/75 leading-relaxed max-w-2xl">
            Upgrade to <strong>Pro (₹299/mo)</strong> to wire System Prompts, AI Models, FAQs, Product Catalog &amp; Human Takeover visually on the Wapp AI Agent canvas.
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

  // Geometry for SVG bezier wires between visual Agent nodes
  const pTrig = nodePos.trigger || DEFAULT_POS.trigger;
  const pAgent = nodePos.agent || DEFAULT_POS.agent;
  const pReply = nodePos.reply || DEFAULT_POS.reply;
  const pModel = nodePos.model || DEFAULT_POS.model;
  const pReadme = nodePos.readme || DEFAULT_POS.readme;
  const pKnow = nodePos.knowledge || DEFAULT_POS.knowledge;
  const pHand = nodePos.handover || DEFAULT_POS.handover;

  const selectedMod = selectedNode.startsWith('mod:')
    ? attachedModules.find((m) => `mod:${m.id}` === selectedNode)
    : null;

  const filteredModalModules = BUILTIN_PROMPT_MODULES.filter((m) => {
    const q = modSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      m.name.toLowerCase().includes(q) ||
      m.category.toLowerCase().includes(q) ||
      m.rule.toLowerCase().includes(q)
    );
  });

  return (
    <div className="w-full space-y-3.5 pb-6">
      {/* CLEAN TOP BAR */}
      <div className="bg-white border border-[#DEDCD4] rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#171614] text-[#25D366] flex items-center justify-center shrink-0">
            <Bot className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-semibold text-[#171614] tracking-tight">Wapp AI</h2>
              <span className="inline-flex items-center gap-1 text-[9.5px] font-mono font-bold px-2 py-0.5 rounded-full bg-[#171614] text-[#25D366]">
                <Crown className="w-2.5 h-2.5" />
                PRO
              </span>
              <span className="text-[10.5px] font-mono text-[#7D7A72] hidden sm:inline">
                {billingMode === 'managed' ? activeModelObj.name : activeByokObj.label} · {usedToday}/{maxDailyReplies} today
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="px-3 py-1.5 rounded-xl bg-[#FAF9F6] hover:bg-[#F0EFEA] border border-[#DEDCD4] text-xs font-medium text-[#171614] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#128C4A]" />
            <span>Add System Prompt</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={(e) => handleSave(e)}
            className="px-4 py-1.5 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
            <span>{saving ? 'Saving...' : 'Save Wapp AI'}</span>
          </button>
        </div>
      </div>

      {/* MAIN STUDIO SPLIT: LEFT VISUAL AI AGENT CANVAS (8 cols) | RIGHT INSPECTOR + TINY CHAT BOX (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT 8 COLS: VISUAL AI AGENT CANVAS */}
        <div className="xl:col-span-8 space-y-3">
          <div className="bg-white border border-[#DEDCD4] rounded-2xl overflow-hidden">
            {/* Canvas Top Strip */}
            <div className="px-4 py-2 bg-[#FCFBF9] border-b border-[#EFECE4] flex items-center justify-between text-[11px] text-[#7D7A72]">
              <span>Drag any node · Click a node to edit its System Prompt, Model, FAQs, or Takeover</span>
              <button
                type="button"
                onClick={() => {
                  setNodePos(DEFAULT_POS);
                  try { localStorage.setItem(posKey, JSON.stringify(DEFAULT_POS)); } catch { }
                }}
                className="text-[11px] font-medium text-[#171614] hover:text-[#128C4A] cursor-pointer"
              >
                Reset layout
              </button>
            </div>

            {/* Interactive Dot-Grid Canvas */}
            <div className="relative w-full h-[365px] n8n-dot-grid overflow-x-auto overflow-y-hidden select-none">
              <div className="relative min-w-[790px] h-full">
                {/* SVG Bezier Wires */}
                <svg className="absolute inset-0 w-full h-full pointer-events-none">
                  {/* Trigger -> Wapp AI Agent */}
                  <path
                    d={buildBezierPath(pTrig.x + 190, pTrig.y + 38, pAgent.x, pAgent.y + 52)}
                    fill="none"
                    stroke={litNodes.has('agent') ? '#128C4A' : '#B9B5AA'}
                    strokeWidth={litNodes.has('agent') ? 2.5 : 2}
                  />
                  {/* Wapp AI Agent -> Reply */}
                  <path
                    d={buildBezierPath(pAgent.x + 250, pAgent.y + 52, pReply.x, pReply.y + 38)}
                    fill="none"
                    stroke={litNodes.has('reply') ? '#128C4A' : '#B9B5AA'}
                    strokeWidth={litNodes.has('reply') ? 2.5 : 2}
                  />
                  {/* Agent bottom ports -> Sub-nodes (Model, BUSINESS.md, Knowledge, Handover) */}
                  {[
                    { ax: pAgent.x + 36, ay: pAgent.y + 106, bx: pModel.x + 86, by: pModel.y, lit: litNodes.has('model') },
                    { ax: pAgent.x + 95, ay: pAgent.y + 106, bx: pReadme.x + 86, by: pReadme.y, lit: litNodes.has('knowledge') },
                    { ax: pAgent.x + 155, ay: pAgent.y + 106, bx: pKnow.x + 86, by: pKnow.y, lit: litNodes.has('knowledge') },
                    { ax: pAgent.x + 214, ay: pAgent.y + 106, bx: pHand.x + 86, by: pHand.y, lit: litNodes.has('handover') }
                  ].map((w, i) => (
                    <path
                      key={i}
                      d={`M ${w.ax} ${w.ay} C ${w.ax} ${(w.ay + w.by) / 2}, ${w.bx} ${(w.ay + w.by) / 2}, ${w.bx} ${w.by}`}
                      fill="none"
                      stroke={w.lit ? '#128C4A' : '#C7C3B8'}
                      strokeWidth={w.lit ? 2.2 : 1.7}
                      strokeDasharray={w.lit ? undefined : '5 4'}
                    />
                  ))}
                </svg>

                {/* NODE 1: WHATSAPP TRIGGER */}
                <div
                  onPointerDown={(e) => startNodeDrag(e, 'trigger', 'agent')}
                  style={{ left: pTrig.x, top: pTrig.y, width: 190 }}
                  className={`absolute rounded-2xl bg-white border-2 p-3 shadow-xs cursor-grab transition-shadow ${
                    litNodes.has('trigger') ? 'border-[#25D366] ring-4 ring-[#25D366]/15' : 'border-[#E3E0D7]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-7 h-7 rounded-lg bg-[#EDF9F2] border border-[#CBEFD9] text-[#128C4A] flex items-center justify-center shrink-0">
                        <MessageSquare className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-[9px] font-mono uppercase text-[#9A968C]">Trigger</div>
                        <div className="text-xs font-semibold text-[#171614] truncate">WA + TG Msg</div>
                      </div>
                    </div>
                    <GripHorizontal className="w-3.5 h-3.5 text-[#D0CCC2]" />
                  </div>
                  <div className="mt-2 text-[10.5px] text-[#7D7A72] truncate">
                    WhatsApp &amp; Telegram chat
                  </div>
                  <span className="absolute -right-2 top-[34px] w-3.5 h-3.5 rounded-full bg-[#128C4A] border-2 border-white shadow-xs" />
                </div>

                {/* NODE 2: HERO WAPP AI AGENT NODE (SYSTEM PROMPT HUB) */}
                <div
                  onPointerDown={(e) => startNodeDrag(e, 'agent', 'agent')}
                  style={{ left: pAgent.x, top: pAgent.y, width: 250 }}
                  className={`absolute rounded-2xl bg-[#171614] text-white border-2 p-3.5 shadow-md cursor-grab transition-all ${
                    draggingId === 'agent' ? 'z-30 shadow-xl' : 'z-20'
                  } ${
                    selectedNode === 'agent'
                      ? 'border-[#25D366] ring-4 ring-[#25D366]/20'
                      : litNodes.has('agent')
                        ? 'border-[#25D366]'
                        : 'border-[#2E2D29]'
                  }`}
                >
                  <span className="absolute -left-2 top-[46px] w-3.5 h-3.5 rounded-full bg-[#25D366] border-2 border-[#171614]" />
                  <span className="absolute -right-2 top-[46px] w-3.5 h-3.5 rounded-full bg-[#25D366] border-2 border-[#171614]" />

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-8 h-8 rounded-xl bg-[#25D366]/15 border border-[#25D366]/35 text-[#25D366] flex items-center justify-center shrink-0">
                        <Bot className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-[9px] font-mono uppercase text-[#25D366] tracking-wider">AI Agent Brain</div>
                        <div className="text-[13px] font-semibold truncate">Wapp AI Agent</div>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9.5px] font-mono font-semibold ${
                        enabled ? 'bg-[#25D366]/20 text-[#25D366]' : 'bg-white/10 text-white/60'
                      }`}
                    >
                      {enabled ? 'LIVE' : 'PAUSED'}
                    </span>
                  </div>

                  <p className="mt-2 text-[11px] text-white/70 line-clamp-2 leading-snug">
                    {basePrompt.trim() || 'Click here to write your core System Prompt instructions...'}
                  </p>

                  {/* Bottom Attachment Port Dots */}
                  <div className="mt-2.5 pt-2 border-t border-white/10 flex items-center justify-between text-[9px] font-mono text-white/55 px-0.5">
                    <span>Model</span>
                    <span>BUSINESS.md</span>
                    <span>FAQs</span>
                    <span>Takeover</span>
                  </div>
                  <span className="absolute left-[30px] -bottom-2 w-3 h-3 rounded-full bg-white border-2 border-[#171614]" />
                  <span className="absolute left-[89px] -bottom-2 w-3 h-3 rounded-full bg-white border-2 border-[#171614]" />
                  <span className="absolute left-[149px] -bottom-2 w-3 h-3 rounded-full bg-white border-2 border-[#171614]" />
                  <span className="absolute left-[208px] -bottom-2 w-3 h-3 rounded-full bg-white border-2 border-[#171614]" />
                </div>

                {/* NODE 3: WHATSAPP REPLY OUTPUT */}
                <div
                  onPointerDown={(e) => startNodeDrag(e, 'reply', 'agent')}
                  style={{ left: pReply.x, top: pReply.y, width: 175 }}
                  className={`absolute rounded-2xl bg-white border-2 p-3 shadow-xs cursor-grab transition-shadow ${
                    litNodes.has('reply') ? 'border-[#25D366] ring-4 ring-[#25D366]/15' : 'border-[#E3E0D7]'
                  }`}
                >
                  <span className="absolute -left-2 top-[34px] w-3.5 h-3.5 rounded-full bg-[#128C4A] border-2 border-white shadow-xs" />
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-[#EDF9F2] border border-[#CBEFD9] text-[#128C4A] flex items-center justify-center shrink-0">
                      <Send className="w-3.5 h-3.5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[9px] font-mono uppercase text-[#9A968C]">Output</div>
                      <div className="text-xs font-semibold text-[#171614] truncate">Send Reply</div>
                    </div>
                  </div>
                  <div className="mt-2 text-[10.5px] text-[#7D7A72] truncate">
                    Auto-reply on WA &amp; TG
                  </div>
                </div>

                {/* SUB-NODE A: MODEL & API KEY */}
                <div
                  onPointerDown={(e) => startNodeDrag(e, 'model', 'model')}
                  style={{ left: pModel.x, top: pModel.y, width: 172 }}
                  className={`absolute rounded-2xl bg-white border-2 p-3 shadow-xs cursor-grab transition-all ${
                    selectedNode === 'model'
                      ? 'border-[#171614] shadow-md ring-4 ring-[#171614]/10'
                      : litNodes.has('model')
                        ? 'border-[#25D366]'
                        : 'border-[#E3E0D7] hover:border-[#C5C1B6]'
                  }`}
                >
                  <span className="absolute left-[80px] -top-2 w-3 h-3 rounded-full bg-[#171614] border-2 border-white" />
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
                      <Key className="w-3.5 h-3.5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[9px] font-mono uppercase text-[#9A968C]">Chat Model</div>
                      <div className="text-xs font-semibold text-[#171614] truncate">
                        {billingMode === 'managed' ? activeModelObj.name : activeByokObj.label}
                      </div>
                    </div>
                  </div>
                  <div className="mt-1.5 text-[10.5px] font-mono text-[#7D7A72] truncate">
                    {billingMode === 'managed' ? `${activeModelObj.rate}${activeModelObj.unit}` : hasCustomKey ? keyMask : 'Set API Key'}
                  </div>
                </div>

                {/* SUB-NODE B: BUSINESS.md MODEL FILE */}
                <div
                  onPointerDown={(e) => startNodeDrag(e, 'readme', 'readme')}
                  style={{ left: pReadme.x, top: pReadme.y, width: 172 }}
                  className={`absolute rounded-2xl bg-white border-2 p-3 shadow-xs cursor-grab transition-all ${
                    selectedNode === 'readme'
                      ? 'border-[#171614] shadow-md ring-4 ring-[#171614]/10'
                      : litNodes.has('knowledge')
                        ? 'border-[#25D366]'
                        : 'border-[#E3E0D7] hover:border-[#C5C1B6]'
                  }`}
                >
                  <span className="absolute left-[80px] -top-2 w-3 h-3 rounded-full bg-[#171614] border-2 border-white" />
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-[#171614] text-[#25D366] flex items-center justify-center shrink-0">
                      <FileText className="w-3.5 h-3.5" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <span className="text-[9px] font-mono uppercase text-[#9A968C]">Model File</span>
                        {dailyLearning.enabled && (
                          <span className="text-[8px] font-mono font-bold px-1 py-0.2 rounded bg-[#EDF9F2] text-[#128C4A]">
                            AUTO
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-semibold text-[#171614] truncate">BUSINESS.md</div>
                    </div>
                  </div>
                  <div className="mt-1.5 text-[10.5px] text-[#7D7A72] truncate">
                    {dailyLearning.lastRunDate
                      ? `Learned ${dailyLearning.lastRunDate}`
                      : businessReadme.trim()
                        ? `${businessReadme.trim().length} chars loaded`
                        : 'Auto-learns daily'}
                  </div>
                </div>

                {/* SUB-NODE C: FAQS & CATALOG KNOWLEDGE */}
                <div
                  onPointerDown={(e) => startNodeDrag(e, 'knowledge', 'knowledge')}
                  style={{ left: pKnow.x, top: pKnow.y, width: 172 }}
                  className={`absolute rounded-2xl bg-white border-2 p-3 shadow-xs cursor-grab transition-all ${
                    selectedNode === 'knowledge'
                      ? 'border-[#171614] shadow-md ring-4 ring-[#171614]/10'
                      : litNodes.has('knowledge')
                        ? 'border-[#25D366]'
                        : 'border-[#E3E0D7] hover:border-[#C5C1B6]'
                  }`}
                >
                  <span className="absolute left-[80px] -top-2 w-3 h-3 rounded-full bg-[#128C4A] border-2 border-white" />
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-[#EDF9F2] border border-[#CBEFD9] text-[#128C4A] flex items-center justify-center shrink-0">
                      <BookOpen className="w-3.5 h-3.5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[9px] font-mono uppercase text-[#9A968C]">Knowledge</div>
                      <div className="text-xs font-semibold text-[#171614] truncate">FAQs &amp; Catalog</div>
                    </div>
                  </div>
                  <div className="mt-1.5 text-[10.5px] text-[#7D7A72] truncate">
                    {includeCatalog ? `${catalogCount} products` : 'Catalog off'} · {faqs.trim() ? 'FAQs set' : 'No FAQs'}
                  </div>
                </div>

                {/* SUB-NODE D: HUMAN TAKEOVER */}
                <div
                  onPointerDown={(e) => startNodeDrag(e, 'handover', 'handover')}
                  style={{ left: pHand.x, top: pHand.y, width: 172 }}
                  className={`absolute rounded-2xl bg-white border-2 p-3 shadow-xs cursor-grab transition-all ${
                    selectedNode === 'handover'
                      ? 'border-[#171614] shadow-md ring-4 ring-[#171614]/10'
                      : litNodes.has('handover')
                        ? 'border-[#25D366]'
                        : 'border-[#E3E0D7] hover:border-[#C5C1B6]'
                  }`}
                >
                  <span className="absolute left-[80px] -top-2 w-3 h-3 rounded-full bg-blue-600 border-2 border-white" />
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0">
                      <ShieldAlert className="w-3.5 h-3.5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[9px] font-mono uppercase text-[#9A968C]">Guardrail</div>
                      <div className="text-xs font-semibold text-[#171614] truncate">Human Takeover</div>
                    </div>
                  </div>
                  <div className="mt-1.5 text-[10.5px] text-[#7D7A72] truncate">
                    {handoverText || 'human, agent, manager'}
                  </div>
                </div>
              </div>
            </div>

            {/* ATTACHED SYSTEM PROMPT MODULES DOCK (wired directly to Wapp AI Agent) */}
            <div className="px-4 py-3 bg-[#FCFBF9] border-t border-[#EFECE4] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#128C4A]" />
                  <span className="text-[11px] font-semibold text-[#171614]">
                    Attached System Prompt Modules ({attachedModules.length})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddModal(true)}
                  className="text-[11px] font-semibold text-[#128C4A] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Prompt / Module</span>
                </button>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {attachedModules.map((mod) => {
                  const active = selectedNode === `mod:${mod.id}`;
                  return (
                    <div
                      key={mod.id}
                      onClick={() => setSelectedNode(`mod:${mod.id}`)}
                      className={`group inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-medium cursor-pointer transition-all ${
                        active
                          ? 'bg-[#171614] text-white border-[#171614]'
                          : 'bg-white text-[#171614] border-[#DEDCD4] hover:border-[#128C4A]'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${active ? 'bg-[#25D366]' : 'bg-[#128C4A]'}`} />
                      <span>{mod.name}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeAttachedModule(mod.id);
                        }}
                        className={`p-0.5 rounded hover:bg-black/10 cursor-pointer ${active ? 'text-white/70 hover:text-white' : 'text-[#9A968C] hover:text-red-600'}`}
                        title="Remove module"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setShowAddModal(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-dashed border-[#C7C3B8] hover:border-[#128C4A] text-xs font-medium text-[#66635B] hover:text-[#128C4A] bg-white cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT 4 COLS: NODE INSPECTOR + TINY COMPACT SIMULATOR BOX */}
        <div className="xl:col-span-4 space-y-3.5">
          {/* NODE INSPECTOR CARD */}
          <form onSubmit={handleSave} className="bg-white border border-[#DEDCD4] rounded-2xl overflow-hidden">
            <div className="px-4 py-3 bg-[#FCFBF9] border-b border-[#EFECE4] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-semibold text-[#171614] truncate">
                  {selectedNode === 'agent' && 'Wapp AI · System Prompt'}
                  {selectedNode === 'model' && 'Chat Model & API Key'}
                  {selectedNode === 'readme' && 'BUSINESS.md · Model File'}
                  {selectedNode === 'knowledge' && 'FAQs & Product Catalog'}
                  {selectedNode === 'handover' && 'Human Takeover Rules'}
                  {selectedMod && `Module · ${selectedMod.name}`}
                </span>
              </div>
              {selectedNode !== 'agent' && (
                <button
                  type="button"
                  onClick={() => setSelectedNode('agent')}
                  className="text-[11px] text-[#7D7A72] hover:text-[#171614] cursor-pointer"
                >
                  Back to Agent
                </button>
              )}
            </div>

            <div className="p-4 space-y-3.5">
              {/* INSPECTOR: WAPP AI AGENT (SYSTEM PROMPT) */}
              {selectedNode === 'agent' && (
                <>
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1]">
                    <span className="text-xs font-medium text-[#171614]">Wapp AI Auto-Reply</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      onClick={() => setEnabled((v) => !v)}
                      className={`w-9 h-5 rounded-full p-0.5 transition-colors cursor-pointer ${
                        enabled ? 'bg-[#128C4A]' : 'bg-[#D5D2C9]'
                      }`}
                    >
                      <span
                        className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                          enabled ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  <label className="flex items-start gap-2 text-xs text-[#55524B]">
                    <input type="checkbox" checked={voiceNoteAutoReply} onChange={(e) => setVoiceNoteAutoReply(e.target.checked)} className="mt-0.5" />
                    <span>Reply to incoming voice notes with an AI voice note.
                      <span className="block mt-1 text-[11px] text-[#7D7A72]">Requires configured speech processing. Text API key connectors remain text only.</span>
                    </span>
                  </label>

                  <div>
                    <label className="block text-xs font-semibold text-[#171614] mb-1">
                      System Prompt
                    </label>
                    <textarea
                      rows={5}
                      value={basePrompt}
                      onChange={(e) => setBasePrompt(e.target.value)}
                      placeholder="Describe how Wapp AI should behave, greet customers, handle orders, and what tone/language to use..."
                      className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#D4D1C8] focus:border-[#171614] focus:bg-white text-xs outline-none resize-none leading-relaxed"
                    />
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {PERSONA_CHIPS.map((c) => (
                      <button
                        key={c.label}
                        type="button"
                        onClick={() => setBasePrompt(c.prompt)}
                        className="px-2 py-1 rounded-lg bg-[#FAF9F6] hover:bg-[#EDF9F2] border border-[#E3E0D7] text-[11px] font-medium text-[#55524B] hover:text-[#128C4A] cursor-pointer"
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <label className="text-xs text-[#66635B]">{billingMode === 'byok' ? 'Text generation: unlimited' : 'Daily reply cap'}</label>
                    <input
                      type="number"
                      min={10}
                      max={5000}
                      disabled={billingMode === 'byok'}
                      value={maxDailyReplies}
                      onChange={(e) => setMaxDailyReplies(e.target.value)}
                      className="w-24 px-2.5 py-1.5 rounded-xl bg-[#FAF9F6] border border-[#D4D1C8] text-xs font-mono text-right outline-none"
                    />
                  </div>
                </>
              )}

              {/* INSPECTOR: MODEL & API KEY */}
              {selectedNode === 'model' && (
                <>
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1]">
                    <button
                      type="button"
                      onClick={() => setBillingMode('managed')}
                      className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        billingMode === 'managed' ? 'bg-[#171614] text-white' : 'text-[#66635B]'
                      }`}
                    >
                      Whape AI
                    </button>
                    <button
                      type="button"
                      onClick={() => setBillingMode('byok')}
                      className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        billingMode === 'byok' ? 'bg-[#171614] text-white' : 'text-[#66635B]'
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
                            className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer ${
                              sel ? 'border-[#128C4A] bg-[#EDF9F2]' : 'border-[#EAE8E1] bg-[#FAF9F6]'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[#171614]">{m.name}</div>
                              <div className="text-[10.5px] text-[#66635B] truncate">{m.desc}</div>
                            </div>
                            <span className="font-mono text-xs font-bold text-[#171614] shrink-0">
                              {m.rate}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <p className="text-[11px] text-[#66635B]">Early Access · Text Only. Unlimited text generation; ₹0.10 per successfully sent message.</p>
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
                          <label className="text-[11px] font-medium text-[#55524B]">API Key</label>
                          {hasCustomKey && (
                            <button
                              type="button"
                              onClick={() => handleSave(null, { clearKey: true })}
                              className="text-[11px] text-red-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" /> Remove
                            </button>
                          )}
                        </div>
                        <input
                          type="password"
                          value={apiKeyInput}
                          onChange={(e) => setApiKeyInput(e.target.value)}
                          placeholder={hasCustomKey ? `Saved (${keyMask})` : activeByokObj.hint}
                          className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#D4D1C8] text-xs font-mono outline-none"
                        />
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* INSPECTOR: BUSINESS.md MODEL FILE + PRO DAILY SELF-LEARNING */}
              {selectedNode === 'readme' && (
                <>
                  {/* Pro Daily Auto-Learning Controls */}
                  <div className="p-3 rounded-xl bg-[#EDF9F2] border border-[#CBEFD9] space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-[#128C4A]" />
                          <span className="text-xs font-semibold text-[#171614]">Daily Auto-Learning</span>
                          <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#171614] text-[#25D366]">
                            PRO
                          </span>
                        </div>
                        <p className="text-[10.5px] text-[#55524B] mt-0.5 leading-snug">
                          Summarizes lead chats daily, fixes weak replies &amp; updates BUSINESS.md for higher closing.
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={Boolean(dailyLearning.enabled)}
                        onClick={handleToggleDailyLearning}
                        className={`w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
                          dailyLearning.enabled ? 'bg-[#128C4A]' : 'bg-[#CFCBC0]'
                        }`}
                      >
                        <span
                          className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                            dailyLearning.enabled ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#CBEFD9]/70">
                      <span className="text-[10.5px] font-mono text-[#0F6E39]">
                        {dailyLearning.lastRunDate
                          ? `Last learned: ${dailyLearning.lastRunDate} (${dailyLearning.totalRuns || 1}x)`
                          : 'Runs automatically on new leads'}
                      </span>
                      <button
                        type="button"
                        disabled={runningLearn}
                        onClick={handleRunDailyLearning}
                        className="px-2.5 py-1 rounded-lg bg-[#171614] hover:bg-[#2B2A27] disabled:opacity-60 text-white text-[10.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        {runningLearn ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3 text-[#25D366]" />}
                        <span>{runningLearn ? 'Learning...' : 'Learn Now'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Latest Daily Learned Insights */}
                  {Array.isArray(dailyLearning.history) && dailyLearning.history.length > 0 && (
                    <div className="p-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] space-y-1.5 max-h-[120px] overflow-y-auto">
                      <div className="text-[10px] font-mono uppercase text-[#8E8B82]">
                        Latest Daily Learning ({dailyLearning.history[0].date})
                      </div>
                      <p className="text-[11px] text-[#171614] leading-snug">
                        {dailyLearning.history[0].summary}
                      </p>
                      {dailyLearning.history[0].closerTips?.[0] && (
                        <p className="text-[10.5px] text-[#128C4A] leading-snug">
                          Closer tip: {dailyLearning.history[0].closerTips[0]}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[#66635B]">
                      Model file (fed into Wapp AI &amp; RAG)
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setBusinessReadme(STARTER_BUSINESS_README)}
                        className="px-2 py-1 rounded-lg bg-[#FAF9F6] hover:bg-[#EDF9F2] border border-[#DEDCD4] text-[10.5px] font-medium text-[#171614] cursor-pointer"
                      >
                        Load Template
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadReadme}
                        className="p-1 rounded-lg bg-[#FAF9F6] hover:bg-[#F0EFEA] border border-[#DEDCD4] text-[#55524B] cursor-pointer"
                        title="Download BUSINESS.md"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={8}
                    value={businessReadme}
                    onChange={(e) => setBusinessReadme(e.target.value)}
                    placeholder="# BUSINESS.md&#10;Write your business overview, services, prices, policies, timings & brand tone..."
                    className="w-full px-3 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#D4D1C8] focus:border-[#171614] focus:bg-white text-[11.5px] font-mono outline-none resize-none leading-relaxed"
                  />

                  <button
                    type="button"
                    disabled={savingReadme}
                    onClick={handleSaveReadme}
                    className="w-full py-2 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {savingReadme ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                    <span>{savingReadme ? 'Saving BUSINESS.md...' : 'Save BUSINESS.md'}</span>
                  </button>
                </>
              )}

              {/* INSPECTOR: FAQS & CATALOG */}
              {selectedNode === 'knowledge' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-[#171614] mb-1">
                      Business FAQs &amp; Rules
                    </label>
                    <textarea
                      rows={5}
                      value={faqs}
                      onChange={(e) => setFaqs(e.target.value)}
                      placeholder="Timings, address, delivery charges, refund rules..."
                      className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#D4D1C8] focus:border-[#171614] focus:bg-white text-xs outline-none resize-none"
                    />
                  </div>
                  <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] cursor-pointer">
                    <span className="text-xs font-medium text-[#171614]">
                      Sync Catalog ({catalogCount} products)
                    </span>
                    <input
                      type="checkbox"
                      checked={includeCatalog}
                      onChange={(e) => setIncludeCatalog(e.target.checked)}
                      className="accent-[#128C4A] w-4 h-4"
                    />
                  </label>
                  {onNavigate && (
                    <button
                      type="button"
                      onClick={() => onNavigate('crm')}
                      className="text-[11px] font-medium text-[#128C4A] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Package className="w-3 h-3" /> Manage Catalog Products <ArrowUpRight className="w-3 h-3" />
                    </button>
                  )}
                </>
              )}

              {/* INSPECTOR: HUMAN TAKEOVER */}
              {selectedNode === 'handover' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-[#171614] mb-1">
                      Takeover keywords (comma separated)
                    </label>
                    <input
                      type="text"
                      value={handoverText}
                      onChange={(e) => setHandoverText(e.target.value)}
                      placeholder="human, agent, call me, manager"
                      className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#D4D1C8] text-xs outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#171614] mb-1">
                      Reply sent when handing over
                    </label>
                    <textarea
                      rows={3}
                      value={handoverMessage}
                      onChange={(e) => setHandoverMessage(e.target.value)}
                      placeholder="Sure! Paused auto-replies and alerted our team."
                      className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#D4D1C8] text-xs outline-none resize-none"
                    />
                  </div>
                </>
              )}

              {/* INSPECTOR: ATTACHED SYSTEM PROMPT MODULE */}
              {selectedMod && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-[#171614] mb-1">
                      Module Name
                    </label>
                    <input
                      type="text"
                      value={selectedMod.name}
                      onChange={(e) => updateAttachedModule(selectedMod.id, { name: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#D4D1C8] text-xs outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#171614] mb-1">
                      System Prompt Instruction
                    </label>
                    <textarea
                      rows={5}
                      value={selectedMod.rule}
                      onChange={(e) => updateAttachedModule(selectedMod.id, { rule: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#D4D1C8] focus:border-[#171614] focus:bg-white text-xs outline-none resize-none leading-relaxed"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => removeAttachedModule(selectedMod.id)}
                    className="text-xs text-red-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove from Wapp AI
                  </button>
                </>
              )}

              {selectedNode !== 'readme' && (
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full py-2 rounded-xl bg-[#171614] hover:bg-[#2B2A27] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>{saving ? 'Saving...' : 'Save Changes'}</span>
                </button>
              )}
            </div>
          </form>

          {/* TINY COMPACT LIVE CHAT BOX */}
          <div className="bg-white border border-[#DEDCD4] rounded-2xl overflow-hidden shadow-xs">
            <div
              onClick={() => setSimOpen((v) => !v)}
              className="px-3.5 py-2 bg-[#171614] text-white flex items-center justify-between cursor-pointer select-none"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-1.5 h-1.5 rounded-full bg-[#25D366]" />
                <span className="text-[11.5px] font-semibold truncate">Test Chat</span>
                <span className="text-[10px] font-mono text-white/55 truncate">
                  · {billingMode === 'managed' ? activeModelObj.name : activeByokObj.label}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {chatHistory.length > 0 && simOpen && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setChatHistory([]);
                      setLitNodes(new Set());
                    }}
                    className="text-[10px] text-white/65 hover:text-white inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    <RotateCcw className="w-2.5 h-2.5" /> Clear
                  </button>
                )}
                {simOpen ? <ChevronDown className="w-3.5 h-3.5 text-white/70" /> : <ChevronUp className="w-3.5 h-3.5 text-white/70" />}
              </div>
            </div>

            {simOpen && (
              <>
                <div className="h-[155px] overflow-y-auto p-2.5 space-y-1.5 bg-[#F6F5F1]">
                  {chatHistory.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center gap-2">
                      <span className="text-[11px] text-[#7D7A72]">Quick test Wapp AI live</span>
                      <div className="flex flex-wrap justify-center gap-1">
                        {['Prices?', 'Book slot', 'Human'].map((p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => runSim(p)}
                            className="px-2 py-0.5 rounded-full bg-white border border-[#DEDCD4] hover:border-[#128C4A] text-[10.5px] text-[#55524B] cursor-pointer"
                          >
                            {p}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    chatHistory.map((m, i) => (
                      <div key={i} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                        <div
                          className={`max-w-[88%] rounded-xl px-2.5 py-1.5 text-[11.5px] leading-snug whitespace-pre-wrap ${
                            m.role === 'user'
                              ? 'bg-[#171614] text-white rounded-br-none'
                              : m.role === 'error'
                                ? 'bg-red-50 border border-red-200 text-red-700 flex items-center gap-1'
                                : 'bg-[#EDF9F2] border border-[#CBEFD9] text-[#171614] rounded-bl-none'
                          }`}
                        >
                          {m.role === 'error' && <AlertCircle className="w-3 h-3 shrink-0" />}
                          <span>{m.text}</span>
                        </div>
                        {m.meta && (
                          <span className="text-[9.5px] font-mono text-[#9A968C] mt-0.5 px-0.5">
                            {m.meta}
                          </span>
                        )}
                      </div>
                    ))
                  )}
                  {testing && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-[#EAE8E1] text-[11px] text-[#66635B]">
                      <Loader2 className="w-3 h-3 animate-spin text-[#128C4A]" />
                      <span>Thinking...</span>
                    </div>
                  )}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    runSim(testInput);
                  }}
                  className="p-2 bg-white border-t border-[#EAE8E1] flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    value={testInput}
                    onChange={(e) => setTestInput(e.target.value)}
                    placeholder="Type a test message..."
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#FAF9F6] border border-[#DEDCD4] focus:border-[#171614] focus:bg-white text-[11.5px] outline-none"
                  />
                  <button
                    type="submit"
                    disabled={testing || !testInput.trim()}
                    className="p-1.5 rounded-lg bg-[#128C4A] hover:bg-[#0F763E] disabled:opacity-50 text-white cursor-pointer"
                    title="Send"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>

      {/* ADD SYSTEM PROMPT / MODULE MODAL */}
      {showAddModal && (
        <div
          onClick={() => setShowAddModal(false)}
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white rounded-2xl border border-[#DEDCD4] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
          >
            <div className="px-5 py-3.5 border-b border-[#EFECE4] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[#171614]">Add System Prompt Module to Wapp AI</h3>
                <p className="text-[11.5px] text-[#7D7A72]">
                  Attach ready-made AI behaviors or write your own custom prompt block
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg hover:bg-[#FAF9F6] text-[#66635B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5">
              {/* Custom System Prompt Block Builder */}
              <form
                onSubmit={attachCustomPromptModule}
                className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] space-y-2.5"
              >
                <div className="text-xs font-semibold text-[#171614] inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#128C4A]" />
                  Write Custom System Prompt Block
                </div>
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="Block title (e.g. Discount Rules, Tone Guide, Booking Policy)"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#D4D1C8] text-xs outline-none focus:border-[#171614]"
                />
                <textarea
                  rows={2}
                  value={customRule}
                  onChange={(e) => setCustomRule(e.target.value)}
                  placeholder="Exact instruction for Wapp AI..."
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#D4D1C8] text-xs outline-none resize-none focus:border-[#171614]"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={!customName.trim() || !customRule.trim()}
                    className="px-3.5 py-1.5 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                  >
                    + Attach Prompt Block
                  </button>
                </div>
              </form>

              {/* Built-in Prompt Modules Library */}
              <div className="space-y-2.5">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#9A968C] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={modSearch}
                    onChange={(e) => setModSearch(e.target.value)}
                    placeholder="Search ready-made prompt modules..."
                    className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none focus:border-[#171614] focus:bg-white"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {filteredModalModules.map((mod) => {
                    const already = attachedModules.some((m) => m.id === mod.id);
                    return (
                      <button
                        key={mod.id}
                        type="button"
                        onClick={() => attachBuiltin(mod)}
                        className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                          already
                            ? 'bg-[#EDF9F2] border-[#CBEFD9]'
                            : 'bg-white border-[#EAE8E1] hover:border-[#128C4A]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#171614]">{mod.name}</span>
                          <span className="text-[9.5px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#FAF9F6] text-[#66635B]">
                            {already ? 'Added' : mod.category}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#66635B] mt-1 line-clamp-2 leading-snug">
                          {mod.rule}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
