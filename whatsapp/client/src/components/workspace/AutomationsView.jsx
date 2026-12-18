import React, { useState } from 'react';
import {
  Zap,
  Plus,
  Trash2,
  Search,
  Code2,
  X,
  Check,
  Package,
  ArrowLeft,
  MessageSquare,
  Send,
  Play,
  Sparkles,
  ChevronRight,
  SlidersHorizontal,
  CheckCircle2,
  Clock,
  Calendar,
  HelpCircle,
  CreditCard,
  Tag,
  Bell,
  GitBranch,
  GripVertical,
  ArrowUp,
  ArrowDown,
  Bot
} from 'lucide-react';
import {
  upsertWorkspaceAutomation,
  deleteWorkspaceAutomation
} from '../../lib/workspaceApi';

const makeStepId = () => `st_${Math.random().toString(36).slice(2, 8)}`;

// Draggable & clickable block library — covers Booking, Questions, Payments, Catalog, Delays, Conditions, CRM Tags, Team Alerts, Replies
const BLOCK_LIBRARY = [
  {
    type: 'ai_reply',
    label: 'AI Reply',
    shortDesc: 'Smart low-cost AI answer',
    icon: Bot,
    accent: 'text-[#128C4A] bg-[#EDF9F2] border-[#CBEFD9]',
    defaultConfig: {
      prompt: 'Answer the customer politely using our catalog prices and FAQs in 1-2 short lines.'
    }
  },
  {
    type: 'booking',
    label: 'Booking / Slot',
    shortDesc: 'Dates, time slots & confirm',
    icon: Calendar,
    accent: 'text-[#128C4A] bg-[#EDF9F2] border-[#CBEFD9]',
    defaultConfig: {
      serviceName: 'Appointment',
      slots: '10:00 AM, 12:30 PM, 4:00 PM, 6:30 PM',
      duration: '30 mins',
      collectName: true,
      confirmText: 'Reply with your preferred time slot to confirm your booking.',
      bookedReply: 'Booked! Your slot ({answer}) is confirmed. We will see you then!'
    }
  },
  {
    type: 'question',
    label: 'Ask Question',
    shortDesc: 'Collect customer details',
    icon: HelpCircle,
    accent: 'text-[#171614] bg-[#FAF9F6] border-[#EAE8E1]',
    defaultConfig: {
      question: 'Could you please share your name and preferred date?',
      saveAs: 'Customer Details',
      options: '',
      afterReply: 'Thanks! We saved your details ({answer}). Our team will follow up shortly.'
    }
  },
  {
    type: 'reply',
    label: 'Send Reply',
    shortDesc: 'WhatsApp text message',
    icon: Send,
    accent: 'text-[#128C4A] bg-[#EDF9F2] border-[#CBEFD9]',
    defaultConfig: {
      text: 'Thanks for reaching out! We have received your message.'
    }
  },
  {
    type: 'payment',
    label: 'Payment / UPI',
    shortDesc: 'Amount & UPI / pay link',
    icon: CreditCard,
    accent: 'text-[#171614] bg-[#FAF9F6] border-[#EAE8E1]',
    defaultConfig: {
      amount: '₹499',
      upiId: '',
      note: 'Share a payment screenshot once done to confirm immediately.'
    }
  },
  {
    type: 'product',
    label: 'Catalog Product',
    shortDesc: 'Send photo & price',
    icon: Package,
    accent: 'text-[#171614] bg-[#FAF9F6] border-[#EAE8E1]',
    defaultConfig: {
      productId: ''
    }
  },
  {
    type: 'delay',
    label: 'Wait / Delay',
    shortDesc: 'Pause before next step',
    icon: Clock,
    accent: 'text-[#66635B] bg-[#FAF9F6] border-[#EAE8E1]',
    defaultConfig: {
      amount: 10,
      unit: 'seconds'
    }
  },
  {
    type: 'condition',
    label: 'Condition',
    shortDesc: 'Filter by word or hours',
    icon: GitBranch,
    accent: 'text-[#66635B] bg-[#FAF9F6] border-[#EAE8E1]',
    defaultConfig: {
      rule: 'contains',
      value: 'confirm'
    }
  },
  {
    type: 'tag',
    label: 'Tag Customer',
    shortDesc: 'Organize in CRM',
    icon: Tag,
    accent: 'text-[#171614] bg-[#FAF9F6] border-[#EAE8E1]',
    defaultConfig: {
      tag: 'Order'
    }
  },
  {
    type: 'notify_team',
    label: 'Notify Team',
    shortDesc: 'Alert staff on WhatsApp',
    icon: Bell,
    accent: 'text-[#171614] bg-[#FAF9F6] border-[#EAE8E1]',
    defaultConfig: {
      memberName: '',
      alertText: 'New customer inquiry received — please check CRM Chats.'
    }
  }
];

const BLOCK_MAP = Object.fromEntries(BLOCK_LIBRARY.map((b) => [b.type, b]));

const STARTER_FLOWS = [
  {
    id: 'tpl_ai_assistant',
    name: 'AI Assistant',
    summary: 'Smart AI reply using your FAQs & catalog',
    triggerType: 'keyword',
    keywords: ['info', 'details', 'help', 'price', 'available'],
    matchMode: 'contains',
    steps: [
      {
        id: makeStepId(),
        type: 'ai_reply',
        title: 'AI Reply',
        config: {
          prompt: 'Answer the customer question concisely using our product catalog and FAQs.'
        }
      }
    ]
  },
  {
    id: 'tpl_booking',
    name: 'Appointment Booking',
    summary: 'Offer time slots, tag booking & alert team',
    triggerType: 'keyword',
    keywords: ['book', 'booking', 'appointment', 'slot'],
    matchMode: 'contains',
    steps: [
      {
        id: makeStepId(),
        type: 'booking',
        title: 'Booking / Slot',
        config: {
          serviceName: 'Consultation',
          slots: '10:00 AM, 12:30 PM, 4:00 PM, 6:00 PM',
          duration: '30 mins',
          collectName: true,
          confirmText: 'Reply with your name and preferred slot to confirm your booking.'
        }
      },
      {
        id: makeStepId(),
        type: 'tag',
        title: 'Tag Customer',
        config: { tag: 'Order' }
      },
      {
        id: makeStepId(),
        type: 'notify_team',
        title: 'Notify Team',
        config: { memberName: '', alertText: 'New WhatsApp booking request arrived.' }
      }
    ]
  },
  {
    id: 'tpl_welcome',
    name: 'Welcome Greeting',
    summary: 'Greets new customers automatically',
    triggerType: 'welcome',
    keywords: [],
    matchMode: 'contains',
    steps: [
      {
        id: makeStepId(),
        type: 'reply',
        title: 'Send Reply',
        config: { text: 'Hi! Welcome to our store. Reply PRICE for catalog or BOOK to schedule an appointment.' }
      }
    ]
  },
  {
    id: 'tpl_order_pay',
    name: 'Order + UPI Payment',
    summary: 'Share catalog price & UPI checkout',
    triggerType: 'keyword',
    keywords: ['order', 'buy', 'price', 'catalog'],
    matchMode: 'contains',
    steps: [
      {
        id: makeStepId(),
        type: 'reply',
        title: 'Send Reply',
        config: { text: 'Great choice! Your item is in stock and ready for dispatch.' }
      },
      {
        id: makeStepId(),
        type: 'payment',
        title: 'Payment / UPI',
        config: {
          amount: '₹999',
          upiId: 'yourbusiness@upi',
          note: 'Send screenshot after payment to get instant tracking.'
        }
      }
    ]
  },
  {
    id: 'tpl_support',
    name: 'Support & Handover',
    summary: 'Ask issue details & notify staff',
    triggerType: 'keyword',
    keywords: ['help', 'support', 'issue', 'human'],
    matchMode: 'contains',
    steps: [
      {
        id: makeStepId(),
        type: 'question',
        title: 'Ask Question',
        config: {
          question: 'Please share your Order ID or question and our team will help right away.',
          saveAs: 'Support Note',
          options: ''
        }
      },
      {
        id: makeStepId(),
        type: 'tag',
        title: 'Tag Customer',
        config: { tag: 'Support' }
      }
    ]
  }
];

function createStepFromType(type) {
  const def = BLOCK_MAP[type] || BLOCK_MAP.reply;
  return {
    id: makeStepId(),
    type: def.type,
    title: def.label,
    config: { ...def.defaultConfig }
  };
}

function hydrateSteps(auto) {
  if (Array.isArray(auto?.steps) && auto.steps.length > 0) {
    return auto.steps.map((s) => ({
      id: s.id || makeStepId(),
      type: s.type || 'reply',
      title: s.title || BLOCK_MAP[s.type]?.label || 'Step',
      config: { ...(BLOCK_MAP[s.type]?.defaultConfig || {}), ...(s.config || {}) }
    }));
  }
  const steps = [];
  if (auto?.productId) {
    steps.push({
      id: makeStepId(),
      type: 'product',
      title: 'Catalog Product',
      config: { productId: auto.productId }
    });
  }
  steps.push({
    id: makeStepId(),
    type: 'reply',
    title: 'Send Reply',
    config: { text: auto?.replyText || 'Hi! Thanks for messaging us.' }
  });
  return steps;
}

function compileReplyFromSteps(steps, products) {
  const chunks = [];
  (steps || []).forEach((s) => {
    const c = s.config || {};
    if (s.type === 'reply' && c.text?.trim()) {
      chunks.push(c.text.trim());
    } else if (s.type === 'booking') {
      const lines = [`*${c.serviceName || 'Booking'}*${c.duration ? ` (${c.duration})` : ''}`];
      if (c.slots?.trim()) lines.push(`Available slots: ${c.slots.trim()}`);
      if (c.confirmText?.trim()) lines.push(c.confirmText.trim());
      chunks.push(lines.join('\n'));
    } else if (s.type === 'question' && c.question?.trim()) {
      let q = c.question.trim();
      if (c.options?.trim()) q += `\nOptions: ${c.options.trim()}`;
      chunks.push(q);
    } else if (s.type === 'payment') {
      const lines = [`*Payment Request*${c.amount ? `: ${c.amount}` : ''}`];
      if (c.upiId?.trim()) lines.push(`UPI / Link: ${c.upiId.trim()}`);
      if (c.note?.trim()) lines.push(c.note.trim());
      chunks.push(lines.join('\n'));
    } else if (s.type === 'product' && c.productId) {
      const p = (products || []).find((item) => item.id === c.productId);
      if (p) {
        chunks.push(`*${p.name}* — ${p.price}${p.description ? `\n${p.description}` : ''}`);
      }
    }
  });
  return chunks.join('\n\n').trim();
}

function summarizeStep(step, products) {
  const c = step.config || {};
  switch (step.type) {
    case 'ai_reply':
      return c.prompt || 'Reply using low-cost AI + FAQs + Catalog';
    case 'booking':
      return `${c.serviceName || 'Booking'} · ${(c.slots || 'Custom slots').split(',').slice(0, 2).join(', ')}`;
    case 'question':
      return c.question || 'Ask customer a question';
    case 'reply':
      return c.text || 'Write WhatsApp reply...';
    case 'payment':
      return `${c.amount || 'Amount'} ${c.upiId ? `· ${c.upiId}` : '· UPI / Link'}`;
    case 'product': {
      const prod = (products || []).find((p) => p.id === c.productId);
      return prod ? `${prod.name} (${prod.price})` : 'Pick a catalog product';
    }
    case 'delay':
      return `Wait ${c.amount || 10} ${c.unit || 'seconds'}`;
    case 'condition':
      return `If message ${c.rule || 'contains'} "${c.value || '...'}"`;
    case 'tag':
      return `Apply CRM tag: ${c.tag || 'Lead'}`;
    case 'notify_team':
      return c.memberName ? `Alert ${c.memberName}` : 'Alert team member on WhatsApp';
    default:
      return step.title;
  }
}

function toDraft(auto) {
  const steps = hydrateSteps(auto);
  return {
    id: auto?.id || '',
    name: auto?.name || 'New Workflow',
    triggerType: auto?.triggerType || 'keyword',
    keywords: Array.isArray(auto?.keywords) ? [...auto.keywords] : [],
    matchMode: auto?.matchMode || 'contains',
    steps,
    enabled: auto?.enabled !== false,
    hitCount: auto?.hitCount || 0,
    createdAt: auto?.createdAt || ''
  };
}

export default function AutomationsView({
  user,
  workspace,
  setWorkspace,
  onConvertToApi,
  showToast
}) {
  const userId = user?.id || user?.email;
  const automations = workspace?.automations || [];
  const products = workspace?.crm?.products || [];
  const team = workspace?.team || [];

  const [activeDraft, setActiveDraft] = useState(null);
  const [selectedId, setSelectedId] = useState('trigger'); // 'trigger' or step.id
  const [keywordInput, setKeywordInput] = useState('');
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);

  // Drag-and-drop states
  const [draggedPaletteType, setDraggedPaletteType] = useState(null);
  const [draggedStepIndex, setDraggedStepIndex] = useState(null);
  const [isOverCanvas, setIsOverCanvas] = useState(false);

  // Test flow simulation
  const [testActiveIndex, setTestActiveIndex] = useState(-2); // -2 idle, -1 trigger, 0..n steps, 999 done
  const [testInput, setTestInput] = useState('');

  const filtered = automations.filter((a) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (a.name || '').toLowerCase().includes(q) ||
      (a.replyText || '').toLowerCase().includes(q) ||
      (a.keywords || []).some((k) => k.toLowerCase().includes(q))
    );
  });

  const openCanvasNew = (preset = null) => {
    const draft = preset
      ? toDraft({ ...preset, id: '', enabled: true })
      : toDraft({
          id: '',
          name: 'New Automation',
          triggerType: 'keyword',
          keywords: ['hi', 'book'],
          matchMode: 'contains',
          steps: [createStepFromType('reply')],
          enabled: true
        });
    setActiveDraft(draft);
    setSelectedId('trigger');
    setTestActiveIndex(-2);
    setKeywordInput('');
    setShowTemplates(false);
  };

  const openCanvasExisting = (auto) => {
    setActiveDraft(toDraft(auto));
    setSelectedId('trigger');
    setTestActiveIndex(-2);
    setKeywordInput('');
  };

  const addBlockToFlow = (type, insertAt = null) => {
    if (!activeDraft) return;
    if ((activeDraft.steps || []).length >= 12) {
      if (showToast) showToast('Maximum 12 steps per workflow');
      return;
    }
    const step = createStepFromType(type);
    setActiveDraft((prev) => {
      const next = [...(prev.steps || [])];
      if (insertAt !== null && insertAt >= 0 && insertAt <= next.length) {
        next.splice(insertAt, 0, step);
      } else {
        next.push(step);
      }
      return { ...prev, steps: next };
    });
    setSelectedId(step.id);
  };

  const removeStep = (id) => {
    setActiveDraft((prev) => ({
      ...prev,
      steps: (prev.steps || []).filter((s) => s.id !== id)
    }));
    if (selectedId === id) setSelectedId('trigger');
  };

  const moveStep = (fromIdx, toIdx) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return;
    setActiveDraft((prev) => {
      const list = [...(prev.steps || [])];
      if (fromIdx >= list.length || toIdx >= list.length) return prev;
      const [item] = list.splice(fromIdx, 1);
      list.splice(toIdx, 0, item);
      return { ...prev, steps: list };
    });
  };

  const updateStepConfig = (stepId, patch) => {
    setActiveDraft((prev) => ({
      ...prev,
      steps: (prev.steps || []).map((s) =>
        s.id === stepId ? { ...s, config: { ...(s.config || {}), ...patch } } : s
      )
    }));
  };

  const updateStepTitle = (stepId, title) => {
    setActiveDraft((prev) => ({
      ...prev,
      steps: (prev.steps || []).map((s) => (s.id === stepId ? { ...s, title } : s))
    }));
  };

  const handleAddKeyword = (rawVal) => {
    const parts = String(rawVal || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    setActiveDraft((prev) => {
      const seen = new Set((prev.keywords || []).map((k) => k.toLowerCase()));
      const next = [...(prev.keywords || [])];
      parts.forEach((p) => {
        if (!seen.has(p.toLowerCase()) && next.length < 20) {
          next.push(p);
          seen.add(p.toLowerCase());
        }
      });
      return { ...prev, keywords: next };
    });
    setKeywordInput('');
  };

  const handleSave = async () => {
    if (!activeDraft) return;
    if (!activeDraft.name.trim()) {
      if (showToast) showToast('Add a workflow name');
      return;
    }
    let finalKeywords = [...(activeDraft.keywords || [])];
    if (keywordInput.trim()) {
      keywordInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((k) => {
          if (!finalKeywords.some((ex) => ex.toLowerCase() === k.toLowerCase())) finalKeywords.push(k);
        });
      setKeywordInput('');
    }
    const compiledReply = compileReplyFromSteps(activeDraft.steps, products);
    const firstProdStep = (activeDraft.steps || []).find((s) => s.type === 'product' && s.config?.productId);

    setSaving(true);
    const nextWs = await upsertWorkspaceAutomation(userId, workspace, {
      id: activeDraft.id || undefined,
      name: activeDraft.name.trim(),
      triggerType: activeDraft.triggerType,
      keywords: activeDraft.triggerType === 'welcome' ? [] : finalKeywords,
      matchMode: activeDraft.matchMode,
      replyText: compiledReply || 'Auto-reply configured.',
      productId: firstProdStep?.config?.productId || '',
      steps: activeDraft.steps,
      enabled: activeDraft.enabled
    });
    setWorkspace(nextWs);
    const saved = activeDraft.id
      ? nextWs.automations.find((a) => a.id === activeDraft.id)
      : nextWs.automations[0];
    if (saved) setActiveDraft(toDraft(saved));
    setSaving(false);
    if (showToast) showToast('Workflow saved');
  };

  const handleDeleteCurrent = async () => {
    if (!activeDraft?.id) {
      setActiveDraft(null);
      return;
    }
    if (!confirm('Delete this workflow?')) return;
    const nextWs = await deleteWorkspaceAutomation(userId, workspace, activeDraft.id);
    setWorkspace(nextWs);
    setActiveDraft(null);
    if (showToast) showToast('Workflow deleted');
  };

  const handleQuickToggle = async (e, auto) => {
    e.stopPropagation();
    const nextWs = await upsertWorkspaceAutomation(userId, workspace, {
      ...auto,
      enabled: !auto.enabled
    });
    setWorkspace(nextWs);
    if (showToast) showToast(`${auto.name} ${!auto.enabled ? 'active' : 'paused'}`);
  };

  const handleDeleteFromList = async (e, id) => {
    e.stopPropagation();
    if (!confirm('Delete this workflow?')) return;
    const nextWs = await deleteWorkspaceAutomation(userId, workspace, id);
    setWorkspace(nextWs);
    if (showToast) showToast('Workflow deleted');
  };

  const runVisualTest = () => {
    if (!activeDraft) return;
    const sample =
      testInput.trim() ||
      (activeDraft.triggerType === 'welcome' ? 'Hi there!' : activeDraft.keywords[0] || 'book');
    setTestInput(sample);
    setTestActiveIndex(-1);
    const total = (activeDraft.steps || []).length;
    for (let i = 0; i < total; i++) {
      setTimeout(() => setTestActiveIndex(i), (i + 1) * 420);
    }
    setTimeout(() => setTestActiveIndex(999), (total + 1) * 420);
  };

  // =========================================================================
  // VIEW B: FULL DRAG-AND-ADD N8N WORKFLOW STUDIO
  // =========================================================================
  if (activeDraft) {
    const steps = activeDraft.steps || [];
    const selectedStep = steps.find((s) => s.id === selectedId) || null;
    const compiledPreview = compileReplyFromSteps(steps, products);

    return (
      <div className="space-y-3.5">
        {/* Compact Workflow Toolbar */}
        <div className="rounded-2xl bg-white border border-[#EAE8E1] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setActiveDraft(null)}
              className="px-2.5 py-1.5 rounded-xl bg-[#FAF9F6] hover:bg-[#F0EFEA] border border-[#EAE8E1] text-xs font-medium text-[#171614] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>

            <input
              type="text"
              value={activeDraft.name}
              onChange={(e) => setActiveDraft({ ...activeDraft, name: e.target.value })}
              placeholder="Workflow name..."
              className="text-[14px] font-semibold text-[#171614] bg-transparent hover:bg-[#FAF9F6] focus:bg-[#FAF9F6] px-2.5 py-1 rounded-lg border border-transparent focus:border-[#EAE8E1] outline-none min-w-0 flex-1 max-w-xs"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveDraft({ ...activeDraft, enabled: !activeDraft.enabled })}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer ${
                activeDraft.enabled
                  ? 'bg-[#EDF9F2] border-[#CBEFD9] text-[#128C4A]'
                  : 'bg-[#FAF9F6] border-[#EAE8E1] text-[#66635B]'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${activeDraft.enabled ? 'bg-[#25D366]' : 'bg-[#B0AEA8]'}`} />
              <span>{activeDraft.enabled ? 'Active' : 'Paused'}</span>
            </button>

            <button
              type="button"
              onClick={runVisualTest}
              className="px-3 py-1.5 rounded-xl bg-[#FAF9F6] hover:bg-[#F0EFEA] border border-[#EAE8E1] text-xs font-medium text-[#171614] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 text-[#128C4A]" />
              <span>Test</span>
            </button>

            <button
              type="button"
              onClick={() => onConvertToApi({ phone: '919876543210', message: compiledPreview || 'Hello!' })}
              className="hidden sm:inline-flex px-2.5 py-1.5 rounded-xl bg-[#FAF9F6] hover:bg-[#F0EFEA] border border-[#EAE8E1] text-xs font-medium text-[#66635B] hover:text-[#171614] items-center gap-1.5 cursor-pointer"
              title="Convert to API"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>API</span>
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="px-4 py-1.5 rounded-xl bg-[#171614] hover:bg-[#2B2A27] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save'}</span>
            </button>
          </div>
        </div>

        {/* 3-Column n8n Studio: Draggable Blocks Palette (Left) | Dot-Grid Canvas (Center) | Inspector (Right) */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 items-stretch">
          {/* LEFT: DRAG-AND-ADD BLOCK PALETTE */}
          <div className="xl:col-span-3 rounded-2xl bg-white border border-[#EAE8E1] p-3.5 flex flex-col justify-between gap-3">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#9A968C]">
                  Drag or click to add
                </span>
                <span className="text-[10.5px] font-mono text-[#128C4A]">{BLOCK_LIBRARY.length} blocks</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-1 gap-1.5">
                {BLOCK_LIBRARY.map((block) => {
                  const Icon = block.icon;
                  return (
                    <div
                      key={block.type}
                      draggable
                      onDragStart={(e) => {
                        setDraggedPaletteType(block.type);
                        setDraggedStepIndex(null);
                        e.dataTransfer.setData('text/plain', block.type);
                        e.dataTransfer.effectAllowed = 'copy';
                      }}
                      onDragEnd={() => {
                        setDraggedPaletteType(null);
                        setIsOverCanvas(false);
                      }}
                      onClick={() => addBlockToFlow(block.type)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          addBlockToFlow(block.type);
                        }
                      }}
                      className="group flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FAF9F6] hover:bg-[#EDF9F2] border border-[#EAE8E1] hover:border-[#CBEFD9] transition-colors cursor-grab active:cursor-grabbing select-none"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${block.accent}`}>
                          <Icon className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#171614] truncate">{block.label}</div>
                          <div className="text-[10.5px] text-[#7D7A72] truncate">{block.shortDesc}</div>
                        </div>
                      </div>
                      <Plus className="w-3.5 h-3.5 text-[#9A968C] group-hover:text-[#128C4A] shrink-0" />
                    </div>
                  );
                })}
              </div>
            </div>

            {!activeDraft.id && (
              <div className="pt-2.5 border-t border-[#F0EFEA] space-y-1.5">
                <div className="text-[10.5px] font-mono uppercase tracking-wider text-[#9A968C] px-1">
                  Quick load preset
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {STARTER_FLOWS.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => openCanvasNew(tpl)}
                      className="px-2 py-1 rounded-lg bg-[#FAF9F6] hover:bg-[#EDF9F2] border border-[#EAE8E1] text-[11px] font-medium text-[#171614] hover:text-[#128C4A] cursor-pointer"
                    >
                      {tpl.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* CENTER: INTERACTIVE DOT-GRID DROP CANVAS */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!isOverCanvas) setIsOverCanvas(true);
            }}
            onDragLeave={() => setIsOverCanvas(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsOverCanvas(false);
              const type = draggedPaletteType || e.dataTransfer.getData('text/plain');
              if (type && BLOCK_MAP[type]) {
                addBlockToFlow(type);
              }
              setDraggedPaletteType(null);
            }}
            className={`xl:col-span-5 rounded-2xl border-2 transition-colors relative overflow-hidden flex flex-col justify-between min-h-[560px] ${
              isOverCanvas ? 'border-[#128C4A] bg-[#F3FCF7]' : 'border-[#EAE8E1] bg-[#FAF9F6]'
            }`}
            style={{
              backgroundImage: 'radial-gradient(#D8D5CC 1.15px, transparent 1.15px)',
              backgroundSize: '20px 20px'
            }}
          >
            {/* Visual Vertical Flow Chain (Clean, scrollable, infinite steps) */}
            <div className="p-5 sm:p-6 flex flex-col items-center flex-1 overflow-y-auto">
              {/* START NODE: TRIGGER */}
              <button
                type="button"
                onClick={() => setSelectedId('trigger')}
                className={`relative w-full max-w-[330px] text-left rounded-2xl bg-white p-4 transition-all cursor-pointer border-2 ${
                  selectedId === 'trigger'
                    ? 'border-[#171614] shadow-sm'
                    : testActiveIndex >= -1
                      ? 'border-[#25D366]'
                      : 'border-[#E6E3DB] hover:border-[#C7C3B8]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-lg bg-[#EDF9F2] border border-[#CBEFD9] text-[#128C4A] flex items-center justify-center">
                      <MessageSquare className="w-3.5 h-3.5" />
                    </span>
                    <div>
                      <div className="text-[10px] font-mono uppercase tracking-wider text-[#9A968C]">
                        Trigger
                      </div>
                      <div className="text-[13px] font-semibold text-[#171614] leading-tight">
                        WhatsApp Message Arrives
                      </div>
                    </div>
                  </div>
                  {testActiveIndex >= -1 && <CheckCircle2 className="w-4 h-4 text-[#128C4A] shrink-0" />}
                </div>

                {activeDraft.triggerType === 'welcome' ? (
                  <div className="text-xs text-[#66635B] px-2.5 py-1.5 rounded-lg bg-[#FAF9F6] border border-[#EAE8E1]">
                    First message from a new customer
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1">
                    {(activeDraft.keywords || []).map((kw) => (
                      <span
                        key={kw}
                        className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-[#FAF9F6] border border-[#EAE8E1] text-[#171614]"
                      >
                        {kw}
                      </span>
                    ))}
                    {(activeDraft.keywords || []).length === 0 && (
                      <span className="text-[11px] text-[#B42318]">Click to set trigger words</span>
                    )}
                  </div>
                )}

                {/* Bottom Output Port Dot */}
                <span className={`absolute left-1/2 -bottom-[7px] -translate-x-1/2 w-3 h-3 rounded-full border-2 border-white ${testActiveIndex >= -1 ? 'bg-[#25D366]' : 'bg-[#171614]'}`} />
              </button>

              {/* DRAGGED STEP NODES */}
              {steps.map((step, idx) => {
                const def = BLOCK_MAP[step.type] || BLOCK_MAP.reply;
                const Icon = def.icon;
                const isSelected = selectedId === step.id;
                const isRan = testActiveIndex >= idx;

                return (
                  <React.Fragment key={step.id}>
                    {/* Connector Wire */}
                    <div className={`w-0.5 h-6 transition-colors ${isRan ? 'bg-[#25D366]' : 'bg-[#CFCBC0]'}`} />

                    {/* Step Node Card (Draggable to reorder!) */}
                    <div
                      draggable
                      onDragStart={(e) => {
                        setDraggedStepIndex(idx);
                        setDraggedPaletteType(null);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setIsOverCanvas(false);
                        if (draggedStepIndex !== null) {
                          moveStep(draggedStepIndex, idx);
                          setDraggedStepIndex(null);
                        } else if (draggedPaletteType) {
                          addBlockToFlow(draggedPaletteType, idx);
                          setDraggedPaletteType(null);
                        }
                      }}
                      onClick={() => setSelectedId(step.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedId(step.id);
                        }
                      }}
                      className={`relative w-full max-w-[330px] text-left rounded-2xl bg-white p-3.5 transition-all cursor-pointer border-2 ${
                        isSelected
                          ? 'border-[#171614] shadow-sm'
                          : isRan
                            ? 'border-[#25D366]'
                            : 'border-[#E6E3DB] hover:border-[#C7C3B8]'
                      }`}
                    >
                      {/* Top Input Port */}
                      <span className={`absolute left-1/2 -top-[7px] -translate-x-1/2 w-3 h-3 rounded-full border-2 border-white ${isRan ? 'bg-[#25D366]' : 'bg-[#9A968C]'}`} />

                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <GripVertical className="w-3.5 h-3.5 text-[#C4C1B8] shrink-0 cursor-grab" />
                          <span className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${def.accent}`}>
                            <Icon className="w-3.5 h-3.5" />
                          </span>
                          <div className="min-w-0">
                            <div className="text-[10px] font-mono uppercase tracking-wider text-[#9A968C]">
                              Step {idx + 1}
                            </div>
                            <div className="text-[13px] font-semibold text-[#171614] truncate leading-tight">
                              {step.title || def.label}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-0.5 shrink-0">
                          {idx > 0 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                moveStep(idx, idx - 1);
                              }}
                              className="p-1 text-[#9A968C] hover:text-[#171614] rounded cursor-pointer"
                              title="Move up"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                          )}
                          {idx < steps.length - 1 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                moveStep(idx, idx + 1);
                              }}
                              className="p-1 text-[#9A968C] hover:text-[#171614] rounded cursor-pointer"
                              title="Move down"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeStep(step.id);
                            }}
                            className="p-1 text-[#9A968C] hover:text-[#B42318] rounded cursor-pointer"
                            title="Remove step"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-2.5 px-2.5 py-2 rounded-xl bg-[#FAF9F6] border border-[#F0EFEA] text-[12px] text-[#66635B] line-clamp-2">
                        {summarizeStep(step, products)}
                      </div>
                      {(step.type === 'booking' || step.type === 'question') && (
                        <div className="mt-1.5 text-[10.5px] text-[#128C4A] font-medium">
                          Waits for reply → saves to CRM → runs next step
                        </div>
                      )}

                      {/* Bottom Output Port */}
                      <span className={`absolute left-1/2 -bottom-[7px] -translate-x-1/2 w-3 h-3 rounded-full border-2 border-white ${isRan ? 'bg-[#25D366]' : 'bg-[#171614]'}`} />
                    </div>
                  </React.Fragment>
                );
              })}

              {/* Drop Target Zone at Bottom */}
              <div className="w-0.5 h-6 bg-[#CFCBC0]" />
              <div
                className={`w-full max-w-[330px] rounded-2xl border-2 border-dashed px-4 py-3.5 text-center transition-colors ${
                  isOverCanvas
                    ? 'border-[#128C4A] bg-[#EDF9F2] text-[#128C4A]'
                    : 'border-[#D5D2C9] bg-white/75 text-[#7D7A72]'
                }`}
              >
                <div className="text-xs font-medium">
                  {isOverCanvas ? 'Drop block here to add step' : 'Drag any block here or click from left'}
                </div>
              </div>
            </div>

            {/* Bottom Test Bar */}
            <div className="px-4 py-2.5 bg-white/95 border-t border-[#EAE8E1] flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[11.5px] text-[#66635B] truncate">
                {testActiveIndex === 999
                  ? `Ran ${steps.length} step(s) for "${testInput}"`
                  : `${steps.length} step${steps.length === 1 ? '' : 's'} connected`}
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={testInput}
                  onChange={(e) => setTestInput(e.target.value)}
                  placeholder="Test message..."
                  className="w-32 px-2.5 py-1 rounded-lg bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none focus:border-[#171614]"
                />
                <button
                  type="button"
                  onClick={runVisualTest}
                  className="px-2.5 py-1 rounded-lg bg-[#EDF9F2] border border-[#CBEFD9] text-[#128C4A] text-xs font-medium cursor-pointer"
                >
                  Run
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT: DYNAMIC SETTINGS INSPECTOR FOR SELECTED BLOCK */}
          <div className="xl:col-span-4 rounded-2xl bg-white border border-[#EAE8E1] p-5 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#F0EFEA] pb-3">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-[#128C4A]" />
                  <h4 className="text-sm font-semibold text-[#171614]">
                    {selectedId === 'trigger' ? 'Trigger Settings' : (selectedStep?.title || 'Block Settings')}
                  </h4>
                </div>
                {selectedStep && (
                  <span className="text-[10.5px] font-mono uppercase px-2 py-0.5 rounded bg-[#FAF9F6] border border-[#EAE8E1] text-[#7D7A72]">
                    {selectedStep.type.replace('_', ' ')}
                  </span>
                )}
              </div>

              {/* TRIGGER SETTINGS */}
              {selectedId === 'trigger' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'keyword', title: 'Keyword match', desc: 'Specific words' },
                      { id: 'welcome', title: 'First message', desc: 'New customer' }
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setActiveDraft({ ...activeDraft, triggerType: opt.id })}
                        className={`p-3 rounded-xl border text-left cursor-pointer ${
                          activeDraft.triggerType === opt.id
                            ? 'bg-[#EDF9F2] border-[#128C4A]'
                            : 'bg-[#FAF9F6] border-[#EAE8E1]'
                        }`}
                      >
                        <div className="text-xs font-semibold text-[#171614]">{opt.title}</div>
                        <div className="text-[11px] text-[#7D7A72] mt-0.5">{opt.desc}</div>
                      </button>
                    ))}
                  </div>

                  {activeDraft.triggerType !== 'welcome' && (
                    <>
                      <div>
                        <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">
                          Trigger keywords
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={keywordInput}
                            onChange={(e) => setKeywordInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ',') {
                                e.preventDefault();
                                handleAddKeyword(keywordInput);
                              }
                            }}
                            placeholder="book, slot, price, order..."
                            className="flex-1 px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-xs outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleAddKeyword(keywordInput)}
                            className="px-3 py-2 rounded-xl bg-[#171614] text-white text-xs font-medium cursor-pointer"
                          >
                            Add
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-1.5 mt-2.5">
                          {(activeDraft.keywords || []).map((kw) => (
                            <span
                              key={kw}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FAF9F6] border border-[#EAE8E1] text-xs font-mono text-[#171614]"
                            >
                              {kw}
                              <button
                                type="button"
                                onClick={() =>
                                  setActiveDraft((p) => ({
                                    ...p,
                                    keywords: p.keywords.filter((k) => k !== kw)
                                  }))
                                }
                                className="text-[#9A968C] hover:text-[#B42318] cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">
                          Match style
                        </label>
                        <select
                          value={activeDraft.matchMode}
                          onChange={(e) => setActiveDraft({ ...activeDraft, matchMode: e.target.value })}
                          className="w-full px-3 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none"
                        >
                          <option value="contains">Contains any keyword</option>
                          <option value="exact">Exact message match</option>
                        </select>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* STEP SETTINGS */}
              {selectedStep && (
                <div className="space-y-3.5">
                  <div>
                    <label className="block text-[11.5px] font-medium text-[#66635B] mb-1">Step label</label>
                    <input
                      type="text"
                      value={selectedStep.title}
                      onChange={(e) => updateStepTitle(selectedStep.id, e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-xs outline-none"
                    />
                  </div>

                  {/* AI REPLY BLOCK */}
                  {selectedStep.type === 'ai_reply' && (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-[11.5px] font-medium text-[#66635B] mb-1">
                          AI instructions for this workflow
                        </label>
                        <textarea
                          rows={4}
                          value={selectedStep.config.prompt || ''}
                          onChange={(e) => updateStepConfig(selectedStep.id, { prompt: e.target.value })}
                          placeholder="e.g. Help the customer choose a size and share the matching product price..."
                          className="w-full px-3 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-xs outline-none resize-none"
                        />
                      </div>
                      <p className="text-[11px] text-[#7D7A72] leading-relaxed">
                        Uses your configured low-cost AI provider (Groq / Gemini Flash-Lite / BYOK), FAQs, catalog, and human handover automatically.
                      </p>
                    </div>
                  )}

                  {/* BOOKING BLOCK */}
                  {selectedStep.type === 'booking' && (
                    <>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#66635B] mb-1">Service name</label>
                          <input
                            type="text"
                            value={selectedStep.config.serviceName || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { serviceName: e.target.value })}
                            placeholder="Haircut / Clinic / Table"
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#66635B] mb-1">Duration</label>
                          <input
                            type="text"
                            value={selectedStep.config.duration || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { duration: e.target.value })}
                            placeholder="30 mins"
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11.5px] font-medium text-[#66635B] mb-1">Available time slots</label>
                        <input
                          type="text"
                          value={selectedStep.config.slots || ''}
                          onChange={(e) => updateStepConfig(selectedStep.id, { slots: e.target.value })}
                          placeholder="10:00 AM, 12:30 PM, 4:00 PM, 6:30 PM"
                          className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11.5px] font-medium text-[#66635B] mb-1">Slot prompt (sent first)</label>
                        <textarea
                          rows={2}
                          value={selectedStep.config.confirmText || ''}
                          onChange={(e) => updateStepConfig(selectedStep.id, { confirmText: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none resize-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11.5px] font-medium text-[#66635B] mb-1">
                          After customer replies <span className="text-[#9A968C] font-normal">(use {'{answer}'})</span>
                        </label>
                        <textarea
                          rows={2}
                          value={selectedStep.config.bookedReply || ''}
                          onChange={(e) => updateStepConfig(selectedStep.id, { bookedReply: e.target.value })}
                          placeholder="Booked! Your slot ({answer}) is confirmed."
                          className="w-full px-3 py-2 rounded-xl bg-[#EDF9F2]/40 border border-[#CBEFD9] text-xs outline-none resize-none"
                        />
                      </div>
                    </>
                  )}

                  {/* ASK QUESTION BLOCK */}
                  {selectedStep.type === 'question' && (
                    <>
                      <div>
                        <label className="block text-[11.5px] font-medium text-[#66635B] mb-1">Question to ask</label>
                        <textarea
                          rows={3}
                          value={selectedStep.config.question || ''}
                          onChange={(e) => updateStepConfig(selectedStep.id, { question: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none resize-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11.5px] font-medium text-[#66635B] mb-1">Save answer as</label>
                        <input
                          type="text"
                          value={selectedStep.config.saveAs || ''}
                          onChange={(e) => updateStepConfig(selectedStep.id, { saveAs: e.target.value })}
                          placeholder="e.g. Booking Date, Address, Order ID"
                          className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11.5px] font-medium text-[#66635B] mb-1">Quick options (optional)</label>
                        <input
                          type="text"
                          value={selectedStep.config.options || ''}
                          onChange={(e) => updateStepConfig(selectedStep.id, { options: e.target.value })}
                          placeholder="Morning, Afternoon, Evening"
                          className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11.5px] font-medium text-[#66635B] mb-1">
                          Reply after answer <span className="text-[#9A968C] font-normal">(if last step)</span>
                        </label>
                        <textarea
                          rows={2}
                          value={selectedStep.config.afterReply || ''}
                          onChange={(e) => updateStepConfig(selectedStep.id, { afterReply: e.target.value })}
                          placeholder="Thanks! We saved your details ({answer})."
                          className="w-full px-3 py-2 rounded-xl bg-[#EDF9F2]/40 border border-[#CBEFD9] text-xs outline-none resize-none"
                        />
                      </div>
                    </>
                  )}

                  {/* REPLY BLOCK */}
                  {selectedStep.type === 'reply' && (
                    <div>
                      <label className="block text-[11.5px] font-medium text-[#66635B] mb-1">WhatsApp message</label>
                      <textarea
                        rows={5}
                        value={selectedStep.config.text || ''}
                        onChange={(e) => updateStepConfig(selectedStep.id, { text: e.target.value })}
                        placeholder="Type the automatic reply..."
                        className="w-full px-3 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-[13px] outline-none resize-none"
                      />
                    </div>
                  )}

                  {/* PAYMENT / UPI BLOCK */}
                  {selectedStep.type === 'payment' && (
                    <>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#66635B] mb-1">Amount</label>
                          <input
                            type="text"
                            value={selectedStep.config.amount || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { amount: e.target.value })}
                            placeholder="₹499"
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#66635B] mb-1">UPI ID / Pay link</label>
                          <input
                            type="text"
                            value={selectedStep.config.upiId || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { upiId: e.target.value })}
                            placeholder="shop@upi"
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs font-mono outline-none"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11.5px] font-medium text-[#66635B] mb-1">Instructions</label>
                        <textarea
                          rows={3}
                          value={selectedStep.config.note || ''}
                          onChange={(e) => updateStepConfig(selectedStep.id, { note: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none resize-none"
                        />
                      </div>
                    </>
                  )}

                  {/* CATALOG PRODUCT BLOCK */}
                  {selectedStep.type === 'product' && (
                    <div>
                      <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">Pick product</label>
                      {products.length > 0 ? (
                        <select
                          value={selectedStep.config.productId || ''}
                          onChange={(e) => updateStepConfig(selectedStep.id, { productId: e.target.value })}
                          className="w-full px-3 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none"
                        >
                          <option value="">Select a product...</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} — {p.price}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <div className="p-3 rounded-xl bg-[#FAF9F6] border border-dashed border-[#D8D5CC] text-xs text-[#7D7A72]">
                          Add products in <strong>CRM Chats → Products</strong> first.
                        </div>
                      )}
                    </div>
                  )}

                  {/* DELAY BLOCK */}
                  {selectedStep.type === 'delay' && (
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11.5px] font-medium text-[#66635B] mb-1">Wait time</label>
                        <input
                          type="number"
                          min={1}
                          value={selectedStep.config.amount || 10}
                          onChange={(e) => updateStepConfig(selectedStep.id, { amount: Number(e.target.value) || 1 })}
                          className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs font-mono outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11.5px] font-medium text-[#66635B] mb-1">Unit</label>
                        <select
                          value={selectedStep.config.unit || 'seconds'}
                          onChange={(e) => updateStepConfig(selectedStep.id, { unit: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none"
                        >
                          <option value="seconds">Seconds</option>
                          <option value="minutes">Minutes</option>
                          <option value="hours">Hours</option>
                          <option value="days">Days</option>
                        </select>
                      </div>
                    </div>
                  )}

                  {/* CONDITION BLOCK */}
                  {selectedStep.type === 'condition' && (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-[11.5px] font-medium text-[#66635B] mb-1">Check rule</label>
                        <select
                          value={selectedStep.config.rule || 'contains'}
                          onChange={(e) => updateStepConfig(selectedStep.id, { rule: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none"
                        >
                          <option value="contains">Message contains</option>
                          <option value="equals">Message equals</option>
                          <option value="after_hours">Outside business hours</option>
                        </select>
                      </div>
                      {selectedStep.config.rule !== 'after_hours' && (
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#66635B] mb-1">Value</label>
                          <input
                            type="text"
                            value={selectedStep.config.value || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { value: e.target.value })}
                            placeholder="yes / confirm / urgent"
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAG BLOCK */}
                  {selectedStep.type === 'tag' && (
                    <div>
                      <label className="block text-[11.5px] font-medium text-[#66635B] mb-1">CRM Tag</label>
                      <select
                        value={selectedStep.config.tag || 'Lead'}
                        onChange={(e) => updateStepConfig(selectedStep.id, { tag: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none"
                      >
                        {['Lead', 'Order', 'VIP', 'Support'].map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* NOTIFY TEAM BLOCK */}
                  {selectedStep.type === 'notify_team' && (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-[11.5px] font-medium text-[#66635B] mb-1">Team member</label>
                        <select
                          value={selectedStep.config.memberName || ''}
                          onChange={(e) => updateStepConfig(selectedStep.id, { memberName: e.target.value })}
                          className="w-full px-3 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none"
                        >
                          <option value="">All active staff</option>
                          {team.map((m) => (
                            <option key={m.id} value={m.name}>{m.name} ({m.role})</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11.5px] font-medium text-[#66635B] mb-1">Alert note</label>
                        <textarea
                          rows={2}
                          value={selectedStep.config.alertText || ''}
                          onChange={(e) => updateStepConfig(selectedStep.id, { alertText: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none resize-none"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Live WhatsApp Combined Preview */}
              {compiledPreview && (
                <div className="pt-3 border-t border-[#F0EFEA] space-y-1.5">
                  <div className="text-[10.5px] font-mono uppercase tracking-wider text-[#9A968C]">
                    Customer sees
                  </div>
                  <div className="rounded-xl rounded-tr-sm bg-[#EDF9F2] border border-[#CBEFD9] p-3 text-[12px] text-[#171614] whitespace-pre-wrap leading-relaxed max-h-36 overflow-y-auto">
                    {compiledPreview}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#F0EFEA] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleDeleteCurrent}
                className="px-3 py-2 rounded-xl text-xs font-medium text-[#7D7A72] hover:text-[#B42318] hover:bg-[#FEF3F2] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{activeDraft.id ? 'Delete' : 'Cancel'}</span>
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="px-4 py-2 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving...' : 'Save flow'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW A: MINIMAL SEARCH-ONLY HEADER + WORKFLOW CARDS GRID
  // =========================================================================
  return (
    <div className="space-y-4">
      {/* Clean Search Bar Row Only (no big heading or subtitle) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative flex-1 min-w-[200px] max-w-md">
          <Search className="w-3.5 h-3.5 text-[#9A968C] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search workflows..."
            className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-white border border-[#EAE8E1] focus:border-[#171614] text-xs outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowTemplates((v) => !v)}
            className="px-3 py-2.5 rounded-xl bg-white hover:bg-[#FAF9F6] border border-[#EAE8E1] text-[#171614] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#128C4A]" />
            <span>Templates</span>
          </button>

          <button
            type="button"
            onClick={() => openCanvasNew()}
            className="px-4 py-2.5 rounded-xl bg-[#171614] hover:bg-[#2B2A27] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
        </div>
      </div>

      {/* On-Demand Templates Strip */}
      {showTemplates && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {STARTER_FLOWS.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => openCanvasNew(tpl)}
              className="text-left p-3.5 rounded-2xl bg-white hover:bg-[#EDF9F2] border border-[#EAE8E1] hover:border-[#CBEFD9] transition-colors cursor-pointer group"
            >
              <div className="text-[13px] font-semibold text-[#171614] group-hover:text-[#128C4A]">
                {tpl.name}
              </div>
              <div className="text-[11.5px] text-[#7D7A72] mt-0.5">{tpl.summary}</div>
            </button>
          ))}
        </div>
      )}

      {/* Workflows Card Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
        {filtered.map((auto) => {
          const steps = hydrateSteps(auto);
          return (
            <div
              key={auto.id}
              onClick={() => openCanvasExisting(auto)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openCanvasExisting(auto);
                }
              }}
              className="group rounded-2xl bg-white border border-[#EAE8E1] hover:border-[#171614]/40 p-4 transition-all cursor-pointer flex flex-col justify-between gap-3.5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${auto.enabled ? 'bg-[#25D366]' : 'bg-[#CFCBC0]'}`} />
                    <h4 className="text-[14.5px] font-semibold text-[#171614] truncate group-hover:text-[#128C4A] transition-colors">
                      {auto.name}
                    </h4>
                  </div>
                  <p className="text-xs text-[#7D7A72] mt-1 line-clamp-1">
                    {auto.replyText}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={(e) => handleQuickToggle(e, auto)}
                  aria-label={`Toggle ${auto.name}`}
                  className={`w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
                    auto.enabled ? 'bg-[#128C4A]' : 'bg-[#DDDAD2]'
                  }`}
                >
                  <span className={`block w-4 h-4 rounded-full bg-white transition-transform ${auto.enabled ? 'translate-x-4' : 'translate-x-0'}`} />
                </button>
              </div>

              {/* Mini Visual Node Flow Chain */}
              <div className="flex items-center gap-1 flex-wrap px-2.5 py-2 rounded-xl bg-[#FAF9F6] border border-[#F0EFEA]">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-[#EAE8E1] text-[10.5px] font-medium text-[#171614]">
                  <MessageSquare className="w-3 h-3 text-[#128C4A]" />
                  {auto.triggerType === 'welcome' ? 'First msg' : (auto.keywords || [])[0] || 'Keyword'}
                </span>

                {steps.slice(0, 3).map((st) => {
                  const def = BLOCK_MAP[st.type] || BLOCK_MAP.reply;
                  const StIcon = def.icon;
                  return (
                    <React.Fragment key={st.id}>
                      <span className="text-[#C7C3B8] text-[10px]">→</span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-[#EAE8E1] text-[10.5px] font-medium text-[#171614]">
                        <StIcon className="w-3 h-3 text-[#128C4A]" />
                        {def.label.split(' / ')[0]}
                      </span>
                    </React.Fragment>
                  );
                })}
                {steps.length > 3 && (
                  <span className="text-[10px] font-mono text-[#7D7A72] px-1">+{steps.length - 3}</span>
                )}
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-[#F3F2EE]">
                <span className="text-[11px] font-mono text-[#7D7A72]">
                  {auto.hitCount || 0} runs
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => handleDeleteFromList(e, auto.id)}
                    className="p-1 rounded-lg text-[#9A968C] hover:text-[#B42318] hover:bg-[#FEF3F2] cursor-pointer"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  <ChevronRight className="w-4 h-4 text-[#9A968C] group-hover:text-[#128C4A]" />
                </div>
              </div>
            </div>
          );
        })}

        {/* Add New Workflow Card */}
        <button
          type="button"
          onClick={() => openCanvasNew()}
          className="rounded-2xl border border-dashed border-[#D8D5CC] hover:border-[#128C4A] bg-[#FAF9F6] hover:bg-[#EDF9F2]/40 p-5 flex flex-col items-center justify-center text-center gap-1.5 min-h-[158px] transition-colors cursor-pointer group"
        >
          <span className="w-9 h-9 rounded-xl bg-white border border-[#EAE8E1] group-hover:border-[#CBEFD9] text-[#171614] group-hover:text-[#128C4A] flex items-center justify-center">
            <Plus className="w-4 h-4" />
          </span>
          <span className="text-xs font-semibold text-[#171614] group-hover:text-[#128C4A]">
            New workflow
          </span>
        </button>
      </div>
    </div>
  );
}
