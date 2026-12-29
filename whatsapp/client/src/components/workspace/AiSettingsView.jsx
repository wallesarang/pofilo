import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Check,
  Send,
  Loader2,
  AlertCircle,
  Trash2,
  Plug,
  Bot,
  MessageSquare,
  BookOpen,
  ShieldAlert,
  Sparkles,
  Crown,
  Lock,
  ListOrdered,
  Zap,
  RotateCcw,
  Key,
  GripHorizontal,
  ArrowRight
} from 'lucide-react';
import {
  fetchWorkspaceAI,
  saveWorkspaceAI,
  testWorkspaceAI
} from '../../lib/workspaceApi';
import {
  loadDraftStorage,
  saveDraftStorage,
  clearDraftStorage
} from '../../lib/workspaceUrl';
import { buildBezierPath } from './N8nCanvas';

const MODELS = [
  {
    id: 'whape_lite',
    name: 'Whape Lite',
    rate: '₹0.10',
    unit: '/reply',
    badge: 'Fast & Low-Cost',
    desc: 'Fast replies with strong Malayalam, Hindi, Hinglish & English support.'
  },
  {
    id: 'whape_pro',
    name: 'Whape Pro',
    rate: '₹0.25',
    unit: '/reply',
    badge: 'Polite & Detailed',
    desc: 'Clear, natural answers for detailed FAQs, policies, and customer support.'
  },
  {
    id: 'whape_max',
    name: 'Whape Max',
    rate: '₹0.35',
    unit: '/reply',
    badge: 'Most Powerful',
    flagship: true,
    desc: 'Fastest & smartest AI model for sales, lead qualification, and complex chats.'
  }
];

const BYOK_PROVIDERS = [
  { id: 'openrouter', label: 'OpenRouter API Key', hint: 'sk-or-v1-...' },
  { id: 'gemini', label: 'Google Gemini (Own Credits)', hint: 'AIza...' },
  { id: 'openai', label: 'OpenAI Key', hint: 'sk-...' },
  { id: 'deepseek', label: 'DeepSeek Key', hint: 'sk-...' }
];

const PERSONA_CHIPS = [
  {
    label: 'Sales Assistant',
    prompt:
      'You are our friendly sales assistant on WhatsApp. Reply in 1-2 crisp sentences, share exact prices from our catalog, and guide customers to place an order.'
  },
  {
    label: 'Customer Support',
    prompt:
      'You are a polite customer support bot. Answer questions clearly using our FAQs and timings. If the customer asks for an agent or has a complaint, hand over to our team.'
  },
  {
    label: 'Lead Qualifier',
    prompt:
      'Greet leads warmly, ask what product or service they need and their city/budget in 1 short question, and keep replies concise.'
  },
  {
    label: 'Multilingual Receptionist',
    prompt:
      'Reply warmly in the exact language the customer uses (English, Malayalam, Manglish, Hindi, or Hinglish) in 1-2 short sentences.'
  }
];

const DEFAULT_PIPELINE_POS = {
  trigger: { x: 24, y: 72 },
  brain: { x: 264, y: 72 },
  knowledge: { x: 520, y: 20 },
  handover: { x: 520, y: 128 },
  reply: { x: 776, y: 72 }
};

const PIPELINE_W = 204;

function normalizeTier(raw) {
  const v = String(raw || '').toLowerCase();
  if (v === 'whape_max' || v === 'yc') return 'whape_max';
  if (v === 'whape_pro' || v === 'claude') return 'whape_pro';
  return 'whape_lite';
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
  const draftKey = `wh_ai_studio_draft_v2_${safeUid}`;
  const posKey = `wh_ai_studio_pos_v2_${safeUid}`;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const [selectedNode, setSelectedNode] = useState('brain'); // 'brain' | 'knowledge' | 'handover' | 'model'
  const [nodePositions, setNodePositions] = useState(() => {
    const saved = loadDraftStorage(posKey);
    return saved ? { ...DEFAULT_PIPELINE_POS, ...saved } : DEFAULT_PIPELINE_POS;
  });

  const [enabled, setEnabled] = useState(true);
  const [billingMode, setBillingMode] = useState('managed');
  const [selectedModel, setSelectedModel] = useState('whape_lite');
  const [byokProvider, setByokProvider] = useState('gemini');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [hasCustomKey, setHasCustomKey] = useState(false);
  const [keyMask, setKeyMask] = useState('');

  const [systemPrompt, setSystemPrompt] = useState('');
  const [faqs, setFaqs] = useState('');
  const [includeCatalog, setIncludeCatalog] = useState(true);
  const [handoverText, setHandoverText] = useState('human, agent, call me, manager');
  const [handoverMessage, setHandoverMessage] = useState('');
  const [maxDailyReplies, setMaxDailyReplies] = useState(200);
  const [usedToday, setUsedToday] = useState(0);

  // Live Simulator state
  const [chatHistory, setChatHistory] = useState([
    { role: 'meta', text: 'Test your AI Bot here — watch the n8n pipeline nodes run live.' }
  ]);
  const [testInput, setTestInput] = useState('');
  const [testing, setTesting] = useState(false);
  const [activePipelineNodes, setActivePipelineNodes] = useState(new Set());

  // Dragging pipeline nodes cleanly on the mini n8n dot-grid
  const dragRef = useRef(null);
  const [draggingId, setDraggingId] = useState(null);

  useEffect(() => {
    const onMove = (e) => {
      if (!dragRef.current) return;
      const d = dragRef.current;
      const dx = e.clientX - d.startX;
      const dy = e.clientY - d.startY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) d.moved = true;
      const nx = Math.max(8, Math.min(820, Math.round((d.origX + dx) / 8) * 8));
      const ny = Math.max(8, Math.min(200, Math.round((d.origY + dy) / 8) * 8));
      setNodePositions((prev) => {
        const next = { ...prev, [d.id]: { x: nx, y: ny } };
        saveDraftStorage(posKey, next);
        return next;
      });
    };
    const onUp = () => {
      if (!dragRef.current) return;
      const d = dragRef.current;
      if (!d.moved && d.selectable) {
        setSelectedNode(d.selectable);
      }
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
    setSystemPrompt(ai.systemPrompt || '');
    setFaqs(ai.faqs || '');
    setIncludeCatalog(ai.includeCatalog !== false);
    setHandoverText((ai.handoverKeywords || []).join(', '));
    setHandoverMessage(ai.handoverMessage || '');
    setMaxDailyReplies(ai.maxDailyReplies || 200);
    setUsedToday(ai.usedToday || 0);
  };

  // Load server config + overlay any unsaved localStorage draft so refresh NEVER loses typed text
  useEffect(() => {
    let active = true;
    fetchWorkspaceAI().then((res) => {
      if (!active) return;
      if (res.success && res.ai) applyServerConfig(res.ai);

      const localDraft = loadDraftStorage(draftKey);
      if (localDraft?.dirty) {
        if (typeof localDraft.enabled === 'boolean') setEnabled(localDraft.enabled);
        if (localDraft.billingMode) setBillingMode(localDraft.billingMode);
        if (localDraft.selectedModel) setSelectedModel(localDraft.selectedModel);
        if (localDraft.byokProvider) setByokProvider(localDraft.byokProvider);
        if (typeof localDraft.systemPrompt === 'string') setSystemPrompt(localDraft.systemPrompt);
        if (typeof localDraft.faqs === 'string') setFaqs(localDraft.faqs);
        if (typeof localDraft.includeCatalog === 'boolean') setIncludeCatalog(localDraft.includeCatalog);
        if (typeof localDraft.handoverText === 'string') setHandoverText(localDraft.handoverText);
        if (typeof localDraft.handoverMessage === 'string') setHandoverMessage(localDraft.handoverMessage);
        if (localDraft.maxDailyReplies) setMaxDailyReplies(localDraft.maxDailyReplies);
        setDirty(true);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [draftKey]);

  // Auto-save unsaved edits to localStorage
  useEffect(() => {
    if (loading || !dirty) return;
    saveDraftStorage(draftKey, {
      dirty: true,
      enabled,
      billingMode,
      selectedModel,
      byokProvider,
      systemPrompt,
      faqs,
      includeCatalog,
      handoverText,
      handoverMessage,
      maxDailyReplies
    });
  }, [
    loading,
    dirty,
    draftKey,
    enabled,
    billingMode,
    selectedModel,
    byokProvider,
    systemPrompt,
    faqs,
    includeCatalog,
    handoverText,
    handoverMessage,
    maxDailyReplies
  ]);

  const markDirty = () => setDirty(true);

  const activeModelObj = MODELS.find((m) => m.id === selectedModel) || MODELS[0];
  const activeByokObj = BYOK_PROVIDERS.find((p) => p.id === byokProvider) || BYOK_PROVIDERS[0];
  const catalogCount = workspace?.crm?.products?.length || 0;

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
      systemPrompt,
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
      setDirty(false);
      clearDraftStorage(draftKey);
      if (showToast) showToast(clearKey ? 'API Key removed' : 'AI Bot Studio saved');
    } else if (showToast) {
      showToast(res.error || 'Could not save AI Bot settings');
    }
  };

  const handleTest = async (e) => {
    e.preventDefault();
    const q = testInput.trim();
    if (!q || testing) return;
    setTestInput('');
    setTesting(true);
    setChatHistory((prev) => [...prev, { role: 'user', text: q }]);

    // Animate pipeline nodes step-by-step
    setActivePipelineNodes(new Set(['trigger']));
    setTimeout(() => setActivePipelineNodes(new Set(['trigger', 'brain', 'knowledge'])), 180);

    const res = await testWorkspaceAI(q, systemPrompt);
    setTesting(false);

    if (res.success && res.result) {
      const doneSet = new Set(['trigger', 'brain', 'knowledge', 'reply']);
      if (res.result.handover) doneSet.add('handover');
      setActivePipelineNodes(doneSet);
      setChatHistory((prev) => [
        ...prev,
        {
          role: 'bot',
          text: res.result.reply,
          meta: `${res.result.model || activeModelObj.name} · ${res.result.durationMs || 0}ms${res.result.handover ? ' · Handover triggered' : ''}`
        }
      ]);
    } else {
      setActivePipelineNodes(new Set(['trigger', 'brain']));
      setChatHistory((prev) => [
        ...prev,
        { role: 'error', text: res.error || 'Could not generate an AI reply right now.' }
      ]);
    }
  };

  const pipelineNodes = useMemo(
    () => [
      {
        id: 'trigger',
        selectable: 'brain',
        title: 'WhatsApp Message',
        tag: 'Trigger',
        sub: 'Incoming customer chat',
        icon: MessageSquare,
        accent: 'bg-[#EDF9F2] border-[#CBEFD9] text-[#128C4A]'
      },
      {
        id: 'brain',
        selectable: 'brain',
        title: 'AI Bot Brain',
        tag: 'PRO Engine',
        sub: billingMode === 'managed' ? `${activeModelObj.name} · ${activeModelObj.rate}` : activeByokObj.label,
        icon: Bot,
        accent: 'bg-amber-50 border-amber-200 text-amber-700'
      },
      {
        id: 'knowledge',
        selectable: 'knowledge',
        title: 'FAQs & Catalog',
        tag: 'Context',
        sub: `${includeCatalog ? `${catalogCount} products` : 'Catalog off'} · ${faqs.trim() ? 'FAQs added' : 'No FAQs'}`,
        icon: BookOpen,
        accent: 'bg-[#FAF9F6] border-[#E3E0D7] text-[#171614]'
      },
      {
        id: 'handover',
        selectable: 'handover',
        title: 'Human Handover',
        tag: 'Guard',
        sub: handoverText.split(',').slice(0, 2).join(', ') || 'human, agent',
        icon: ShieldAlert,
        accent: 'bg-[#FAF9F6] border-[#E3E0D7] text-[#171614]'
      },
      {
        id: 'reply',
        selectable: 'model',
        title: 'WhatsApp Reply',
        tag: 'Output',
        sub: `${usedToday}/${maxDailyReplies} replies today`,
        icon: Send,
        accent: 'bg-[#EDF9F2] border-[#CBEFD9] text-[#128C4A]'
      }
    ],
    [billingMode, activeModelObj, activeByokObj, includeCatalog, catalogCount, faqs, handoverText, usedToday, maxDailyReplies]
  );

  const pipelineEdges = useMemo(
    () => [
      { id: 'e1', from: 'trigger', to: 'brain' },
      { id: 'e2', from: 'brain', to: 'knowledge' },
      { id: 'e3', from: 'brain', to: 'handover' },
      { id: 'e4', from: 'knowledge', to: 'reply' },
      { id: 'e5', from: 'handover', to: 'reply' }
    ],
    []
  );

  if (loading) {
    return (
      <div className="w-full py-16 text-center text-xs text-[#66635B]">
        Loading AI Bot Studio...
      </div>
    );
  }

  // Reusable Draggable n8n AI Pipeline Canvas
  const renderPipelineCanvas = () => (
    <div className="relative w-full h-[230px] rounded-2xl border border-[#DEDCD4] n8n-dot-grid overflow-x-auto overflow-y-hidden select-none">
      <div className="relative min-w-[1000px] h-full">
        {/* Top-left badge */}
        <div className="absolute top-2.5 left-3 z-20 flex items-center gap-2 px-2.5 py-1 rounded-lg bg-white/90 border border-[#E6E3DB] text-[10.5px] text-[#66635B]">
          <Sparkles className="w-3 h-3 text-[#128C4A]" />
          <span>Drag nodes to move · Click any node to configure</span>
        </div>

        <button
          type="button"
          onClick={() => {
            setNodePositions(DEFAULT_PIPELINE_POS);
            saveDraftStorage(posKey, DEFAULT_PIPELINE_POS);
          }}
          className="absolute top-2.5 right-3 z-20 px-2.5 py-1 rounded-lg bg-white/90 hover:bg-white border border-[#E6E3DB] text-[10.5px] font-medium text-[#55524B] inline-flex items-center gap-1 cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Tidy</span>
        </button>

        {/* SVG Bezier Wires */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none">
          {pipelineEdges.map((edge) => {
            const p1 = nodePositions[edge.from] || DEFAULT_PIPELINE_POS[edge.from];
            const p2 = nodePositions[edge.to] || DEFAULT_PIPELINE_POS[edge.to];
            const x1 = p1.x + PIPELINE_W;
            const y1 = p1.y + 38;
            const x2 = p2.x;
            const y2 = p2.y + 38;
            const d = buildBezierPath(x1, y1, x2, y2);
            const active = activePipelineNodes.has(edge.from) && activePipelineNodes.has(edge.to);
            return (
              <g key={edge.id}>
                <path
                  d={d}
                  fill="none"
                  stroke={active ? '#128C4A' : '#BCB8AC'}
                  strokeWidth={active ? 2.5 : 1.8}
                />
                {active && (
                  <path
                    d={d}
                    fill="none"
                    stroke="#25D366"
                    strokeWidth={2.5}
                    className="n8n-edge-active"
                  />
                )}
              </g>
            );
          })}
        </svg>

        {/* Draggable Pipeline Nodes */}
        {pipelineNodes.map((n) => {
          const Icon = n.icon;
          const pos = nodePositions[n.id] || DEFAULT_PIPELINE_POS[n.id];
          const isSel = selectedNode === n.selectable && n.id !== 'trigger';
          const isLit = activePipelineNodes.has(n.id);
          return (
            <div
              key={n.id}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.stopPropagation();
                setDraggingId(n.id);
                dragRef.current = {
                  id: n.id,
                  selectable: n.selectable,
                  startX: e.clientX,
                  startY: e.clientY,
                  origX: pos.x,
                  origY: pos.y,
                  moved: false
                };
              }}
              style={{ left: pos.x, top: pos.y, width: PIPELINE_W }}
              className={`absolute rounded-2xl bg-white border-2 p-3 transition-shadow ${
                draggingId === n.id
                  ? 'z-30 shadow-xl cursor-grabbing'
                  : 'z-10 shadow-xs hover:shadow-md cursor-grab'
              } ${
                isSel
                  ? 'border-[#171614]'
                  : isLit
                    ? 'border-[#25D366] ring-4 ring-[#25D366]/15'
                    : 'border-[#E3E0D7] hover:border-[#C7C3B8]'
              }`}
            >
              {/* Left input dot */}
              {n.id !== 'trigger' && (
                <span className={`absolute -left-[7px] top-[32px] w-3.5 h-3.5 rounded-full border-2 border-white ${isLit ? 'bg-[#25D366]' : 'bg-[#9E9A8E]'}`} />
              )}
              {/* Right output dot */}
              {n.id !== 'reply' && (
                <span className={`absolute -right-[7px] top-[32px] w-3.5 h-3.5 rounded-full border-2 border-white ${isLit ? 'bg-[#128C4A]' : 'bg-[#171614]'}`} />
              )}

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${n.accent}`}>
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[9.5px] font-mono uppercase tracking-wider text-[#9A968C]">
                      {n.tag}
                    </div>
                    <div className="text-[12.5px] font-semibold text-[#171614] truncate leading-tight">
                      {n.title}
                    </div>
                  </div>
                </div>
                <GripHorizontal className="w-3.5 h-3.5 text-[#CFCBC0] shrink-0" />
              </div>
              <div className="mt-2 px-2 py-1 rounded-lg bg-[#FAF9F6] border border-[#F0EFEA] text-[10.5px] text-[#66635B] truncate">
                {n.sub}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  // =========================================================================
  // FREE / BASIC PLAN VIEW: PRO LOCK WITH VISUAL N8N PREVIEW + FREE ALTERNATIVE
  // =========================================================================
  if (!isPro) {
    return (
      <div className="w-full space-y-5 pb-8">
        {/* Top Pro Banner */}
        <div className="rounded-2xl bg-[#171614] text-white p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-[#25D366] text-[11px] font-mono font-bold">
              <Crown className="w-3.5 h-3.5" />
              <span>PRO PLAN REQUIRED FOR AI AUTO-REPLY</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
              AI Bot Studio — Describe your bot, let AI reply 24/7
            </h2>
            <p className="text-xs sm:text-sm text-white/70 leading-relaxed">
              On the <strong>Free plan</strong>, you can build unlimited n8n visual bots using <strong>Trigger Words</strong> and <strong>1-2-3-4 Numbered List Menus</strong> that pick up customer choices automatically. Upgrade to <strong>Pro (₹299/mo)</strong> to unlock AI Auto-Reply nodes and the AI Bot Studio.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onOpenUpgrade && onOpenUpgrade('pro')}
              className="px-6 py-3 rounded-xl bg-[#25D366] hover:bg-[#1FB858] text-[#0A3416] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Crown className="w-4 h-4" />
              <span>Upgrade to Pro — ₹299/mo</span>
            </button>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('automations', 'new')}
                className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ListOrdered className="w-3.5 h-3.5 text-[#25D366]" />
                <span>Build Free 1-2-3-4 List Bot</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Interactive Preview of the n8n AI Pipeline */}
        <div className="relative">
          {renderPipelineCanvas()}
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-white border border-[#DEDCD4] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#171614] inline-flex items-center gap-2">
                  <Zap className="w-4 h-4 text-[#128C4A]" />
                  Included in Your Free Plan
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#EDF9F2] text-[#128C4A] font-semibold">
                  ACTIVE NOW
                </span>
              </div>
              <ul className="space-y-2 text-xs text-[#55524B]">
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-[#128C4A] shrink-0" />
                  <span>Full n8n draggable &amp; movable workflow canvas</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-[#128C4A] shrink-0" />
                  <span>Word triggers (add any trigger keywords)</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-[#128C4A] shrink-0" />
                  <span>1-2-3-4 Numbered List Maker that picks up replies &amp; branches</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-[#128C4A] shrink-0" />
                  <span>Ask &amp; Save, Delays, Conditions, CRM Tags &amp; Team Alerts</span>
                </li>
              </ul>
            </div>

            <div className="rounded-2xl bg-white border border-[#DEDCD4] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#171614] inline-flex items-center gap-2">
                  <Lock className="w-4 h-4 text-amber-600" />
                  Unlocked on Pro Plan (₹299/mo)
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#171614] text-white font-semibold">
                  PRO
                </span>
              </div>
              <ul className="space-y-2 text-xs text-[#55524B]">
                <li className="flex items-center gap-2">
                  <Crown className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>AI Reply node inside any n8n workflow canvas</span>
                </li>
                <li className="flex items-center gap-2">
                  <Crown className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>Describe your bot in plain words — AI answers automatically</span>
                </li>
                <li className="flex items-center gap-2">
                  <Crown className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>Trained on your business FAQs, Catalog &amp; Human Handover</span>
                </li>
                <li className="flex items-center gap-2">
                  <Crown className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>Unlimited WhatsApp messages/day on your own device</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // PRO PLAN VIEW: FULL N8N-STYLE AI BOT STUDIO
  // =========================================================================
  return (
    <div className="w-full space-y-4 pb-8">
      {/* Top Studio Header Bar */}
      <div className="bg-white border border-[#DEDCD4] rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#171614] text-[#25D366] flex items-center justify-center shrink-0">
            <Bot className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-[15px] font-semibold text-[#171614] tracking-tight">
                AI Bot Studio
              </h2>
              <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-[#171614] text-[#25D366]">
                <Crown className="w-2.5 h-2.5" />
                PRO
              </span>
              {dirty && (
                <span className="text-[10.5px] font-mono px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800">
                  Draft saved locally
                </span>
              )}
            </div>
            <p className="text-[11.5px] text-[#7D7A72] truncate">
              24/7 AI Chat Brain (separate from Visual Automations) ·{' '}
              {billingMode === 'managed'
                ? `${activeModelObj.name} (${activeModelObj.rate}${activeModelObj.unit}) · ${usedToday}/${maxDailyReplies} today`
                : `Own Key (${activeByokObj.label}) · ${usedToday}/${maxDailyReplies} today`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {onNavigate && (
            <>
              <button
                type="button"
                onClick={() => onNavigate('automations')}
                className="px-3 py-1.5 rounded-xl bg-[#FAF9F6] hover:bg-[#F0EFEA] border border-[#EAE8E1] text-xs font-medium text-[#171614] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5 text-[#128C4A]" />
                <span>Flow Canvas</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('connectors')}
                className="px-3 py-1.5 rounded-xl bg-[#FAF9F6] hover:bg-[#F0EFEA] border border-[#EAE8E1] text-xs font-medium text-[#171614] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plug className="w-3.5 h-3.5 text-[#128C4A]" />
                <span>Sheets</span>
              </button>
            </>
          )}

          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            onClick={() => {
              setEnabled((v) => !v);
              markDirty();
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer ${
              enabled
                ? 'bg-[#EDF9F2] border-[#CBEFD9] text-[#128C4A]'
                : 'bg-[#FAF9F6] border-[#EAE8E1] text-[#66635B]'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${enabled ? 'bg-[#25D366]' : 'bg-[#B0AEA8]'}`} />
            <span>{enabled ? 'Auto-Reply On' : 'Paused'}</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={(e) => handleSave(e)}
            className="px-4 py-1.5 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
            <span>{saving ? 'Saving...' : 'Save AI Bot'}</span>
          </button>
        </div>
      </div>

      {/* DRAGGABLE N8N-STYLE AI AGENT PIPELINE CANVAS */}
      {renderPipelineCanvas()}

      {/* BOTTOM SPLIT: LEFT NODE INSPECTOR & BOT CONFIG | RIGHT LIVE WHATSAPP SIMULATOR */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT 7 COLS: NODE INSPECTOR TABS */}
        <form onSubmit={handleSave} className="xl:col-span-7 bg-white border border-[#DEDCD4] rounded-2xl overflow-hidden">
          {/* Inspector Switcher Tabs */}
          <div className="px-4 pt-3 border-b border-[#EFECE4] flex items-center gap-1 overflow-x-auto">
            {[
              { id: 'brain', label: 'Bot Prompt & Role', icon: Bot },
              { id: 'model', label: 'AI Model / Key', icon: Key },
              { id: 'knowledge', label: 'FAQs & Catalog', icon: BookOpen },
              { id: 'handover', label: 'Human Handover', icon: ShieldAlert }
            ].map((t) => {
              const Icon = t.icon;
              const active = selectedNode === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedNode(t.id)}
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
            {/* TAB 1: BOT PROMPT & ROLE */}
            {selectedNode === 'brain' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#171614] mb-1">
                    Describe what your AI Bot should do
                  </label>
                  <p className="text-[11.5px] text-[#7D7A72] mb-2">
                    Write plain instructions — how the bot should greet, answer questions, handle prices, and what language/tone to use.
                  </p>
                  <textarea
                    rows={5}
                    value={systemPrompt}
                    onChange={(e) => {
                      setSystemPrompt(e.target.value);
                      markDirty();
                    }}
                    placeholder="e.g. You are our shop assistant on WhatsApp. Reply in 1-2 short lines using our product prices and FAQs..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#D4D1C8] focus:border-[#171614] focus:bg-white text-sm outline-none resize-none leading-relaxed"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-[#9A968C]">
                    Quick bot roles
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {PERSONA_CHIPS.map((chip) => (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => {
                          setSystemPrompt(chip.prompt);
                          markDirty();
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#FAF9F6] hover:bg-[#EDF9F2] border border-[#E3E0D7] hover:border-[#CBEFD9] text-xs font-medium text-[#55524B] hover:text-[#128C4A] transition-colors cursor-pointer"
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: AI MODEL / BYOK */}
            {selectedNode === 'model' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setBillingMode('managed');
                      markDirty();
                    }}
                    className={`p-3.5 rounded-xl border-2 text-left cursor-pointer transition-colors ${
                      billingMode === 'managed'
                        ? 'border-[#128C4A] bg-[#EDF9F2]'
                        : 'border-[#E5E3DC] bg-[#FAF9F6]'
                    }`}
                  >
                    <div className="text-xs font-semibold text-[#171614]">Whape Managed AI</div>
                    <div className="text-[11px] text-[#66635B] mt-0.5">No API key needed. Instant setup.</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBillingMode('byok');
                      markDirty();
                    }}
                    className={`p-3.5 rounded-xl border-2 text-left cursor-pointer transition-colors ${
                      billingMode === 'byok'
                        ? 'border-[#171614] bg-[#F4F3EE]'
                        : 'border-[#E5E3DC] bg-[#FAF9F6]'
                    }`}
                  >
                    <div className="text-xs font-semibold text-[#171614]">Own API Key (BYOK)</div>
                    <div className="text-[11px] text-[#66635B] mt-0.5">Use your own Gemini / OpenAI / DeepSeek key.</div>
                  </button>
                </div>

                {billingMode === 'managed' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {MODELS.map((m) => {
                      const sel = selectedModel === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setSelectedModel(m.id);
                            markDirty();
                          }}
                          className={`p-3.5 rounded-xl border-2 text-left flex flex-col justify-between cursor-pointer transition-colors ${
                            sel
                              ? 'border-[#128C4A] bg-[#EDF9F2]'
                              : 'border-[#E5E3DC] bg-[#FAF9F6] hover:border-[#CFCBC0]'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-bold text-[#171614]">{m.name}</span>
                              {sel && <Check className="w-3.5 h-3.5 text-[#128C4A]" />}
                            </div>
                            <p className="text-[11px] text-[#66635B] mt-1.5 leading-snug">{m.desc}</p>
                          </div>
                          <div className="mt-3 pt-2 border-t border-black/5 font-mono text-xs font-bold text-[#171614]">
                            {m.rate} <span className="font-normal text-[10.5px] text-[#7D7A72]">{m.unit}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#171614] mb-1">Provider</label>
                      <select
                        value={byokProvider}
                        onChange={(e) => {
                          setByokProvider(e.target.value);
                          markDirty();
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#D4D1C8] text-xs outline-none"
                      >
                        {BYOK_PROVIDERS.map((p) => (
                          <option key={p.id} value={p.id}>{p.label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-medium text-[#171614]">API Key</label>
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
                        onChange={(e) => {
                          setApiKeyInput(e.target.value);
                          markDirty();
                        }}
                        placeholder={hasCustomKey ? `Saved (${keyMask})` : `Paste key (${activeByokObj.hint})`}
                        className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#D4D1C8] text-xs font-mono outline-none focus:border-[#171614] focus:bg-white"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-[#171614] mb-1">Daily AI reply cap</label>
                  <input
                    type="number"
                    min={10}
                    max={5000}
                    value={maxDailyReplies}
                    onChange={(e) => {
                      setMaxDailyReplies(e.target.value);
                      markDirty();
                    }}
                    className="w-40 px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#D4D1C8] text-xs font-mono outline-none"
                  />
                </div>
              </div>
            )}

            {/* TAB 3: FAQS & CATALOG */}
            {selectedNode === 'knowledge' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#171614] mb-1">
                    Business FAQs, shop timings &amp; rules
                  </label>
                  <textarea
                    rows={5}
                    value={faqs}
                    onChange={(e) => {
                      setFaqs(e.target.value);
                      markDirty();
                    }}
                    placeholder="Open Mon-Sat 10 AM to 8 PM. Free delivery above ₹999. Cash on delivery & UPI accepted."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#D4D1C8] focus:border-[#171614] focus:bg-white text-sm outline-none resize-none leading-relaxed"
                  />
                </div>

                <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] cursor-pointer">
                  <div className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={includeCatalog}
                      onChange={(e) => {
                        setIncludeCatalog(e.target.checked);
                        markDirty();
                      }}
                      className="accent-[#128C4A] w-4 h-4"
                    />
                    <div>
                      <div className="text-xs font-semibold text-[#171614]">Auto-sync CRM Product Catalog</div>
                      <div className="text-[11px] text-[#7D7A72]">
                        AI knows all {catalogCount} product prices &amp; stock automatically
                      </div>
                    </div>
                  </div>
                </label>
              </div>
            )}

            {/* TAB 4: HUMAN HANDOVER */}
            {selectedNode === 'handover' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#171614] mb-1">
                    Pause AI &amp; alert team if customer says
                  </label>
                  <input
                    type="text"
                    value={handoverText}
                    onChange={(e) => {
                      setHandoverText(e.target.value);
                      markDirty();
                    }}
                    placeholder="human, agent, call me, manager"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#D4D1C8] text-xs outline-none focus:border-[#171614] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#171614] mb-1">
                    Handover reply sent to customer
                  </label>
                  <textarea
                    rows={3}
                    value={handoverMessage}
                    onChange={(e) => {
                      setHandoverMessage(e.target.value);
                      markDirty();
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#D4D1C8] text-xs outline-none resize-none focus:border-[#171614] focus:bg-white"
                  />
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-[#EFECE4] flex items-center justify-between gap-2">
              <span className="text-[11px] text-[#7D7A72]">
                {dirty ? 'Unsaved draft stored locally (safe on refresh)' : 'All changes synced'}
              </span>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-[#171614] hover:bg-[#2B2A27] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                <span>{saving ? 'Saving...' : 'Save Settings'}</span>
              </button>
            </div>
          </div>
        </form>

        {/* RIGHT 5 COLS: LIVE WHATSAPP AI SIMULATOR */}
        <div className="xl:col-span-5 bg-white border border-[#DEDCD4] rounded-2xl overflow-hidden flex flex-col h-[420px]">
          <div className="px-4 py-3 bg-[#171614] text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#25D366]" />
              <span className="text-xs font-semibold">Live AI Bot Simulator</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setChatHistory([{ role: 'meta', text: 'Chat cleared. Send a customer message to test your AI Bot.' }]);
                setActivePipelineNodes(new Set());
              }}
              className="text-[11px] text-white/70 hover:text-white inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Clear</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-[#F6F5F1]">
            {chatHistory.map((m, i) => (
              <div key={i} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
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
                <span>AI Bot thinking...</span>
              </div>
            )}
          </div>

          <form onSubmit={handleTest} className="p-3 bg-white border-t border-[#EAE8E1] flex items-center gap-2">
            <input
              type="text"
              value={testInput}
              onChange={(e) => setTestInput(e.target.value)}
              placeholder="Ask like a customer (e.g. What are your prices?)"
              className="flex-1 px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#DEDCD4] focus:border-[#171614] focus:bg-white text-xs outline-none"
            />
            <button
              type="submit"
              disabled={testing || !testInput.trim()}
              className="px-3.5 py-2 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
