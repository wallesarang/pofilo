import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Plus,
  Trash2,
  Search,
  Code2,
  X,
  Check,
  ArrowLeft,
  MessageSquare,
  Send,
  Play,
  SlidersHorizontal,
  ListOrdered,
  Lock,
  Crown,
  RotateCcw,
  ChevronRight,
  Layers
} from 'lucide-react';
import {
  upsertWorkspaceAutomation,
  deleteWorkspaceAutomation
} from '../../lib/workspaceApi';
import {
  loadDraftStorage,
  saveDraftStorage,
  clearDraftStorage
} from '../../lib/workspaceUrl';
import N8nCanvas from './N8nCanvas';
import N8nNodePickerModal from './N8nNodePickerModal';
import TemplatesGalleryModal from './TemplatesGalleryModal';
import RazorpayNodeInspector from './RazorpayNodeInspector';
import ImageUploaderField from './ImageUploaderField';
import { ALL_TEMPLATES, buildTemplateDraft } from './n8nTemplates';
import {
  BLOCK_LIBRARY,
  BLOCK_MAP,
  NODE_CATEGORIES,
  makeStepId,
  makeEdgeId,
  makeOptId,
  cloneConfig,
  createStepFromType,
  findFreeNodePos,
  summarizeStep,
  buildStarterDraft
} from './n8nNodes';

function toDraft(auto) {
  // Recover embedded _graph metadata if top-level fields were not present
  const rawSteps = Array.isArray(auto?.steps) ? auto.steps : [];
  let embeddedGraph = null;
  for (const s of rawSteps) {
    if (s?.config?._graph && typeof s.config._graph === 'object') {
      embeddedGraph = s.config._graph;
      break;
    }
  }

  const triggerPos = auto?.triggerPos && typeof auto.triggerPos.x === 'number'
    ? { x: auto.triggerPos.x, y: auto.triggerPos.y }
    : embeddedGraph?.triggerPos && typeof embeddedGraph.triggerPos.x === 'number'
      ? { x: embeddedGraph.triggerPos.x, y: embeddedGraph.triggerPos.y }
      : { x: 64, y: 144 };

  let steps = [];
  if (rawSteps.length > 0) {
    steps = rawSteps.map((s, idx) => {
      const def = BLOCK_MAP[s.type] || BLOCK_MAP.reply;
      const pos = s.pos && typeof s.pos.x === 'number'
        ? { x: s.pos.x, y: s.pos.y }
        : s.config?._pos && typeof s.config._pos.x === 'number'
          ? { x: s.config._pos.x, y: s.config._pos.y }
          : { x: 432 + idx * 352, y: 144 };
      const cleanedCfg = { ...cloneConfig(def.defaultConfig), ...cloneConfig(s.config) };
      delete cleanedCfg._pos;
      delete cleanedCfg._graph;
      return {
        id: s.id || makeStepId(),
        type: s.type || 'reply',
        title: s.title || def.label,
        pos,
        config: cleanedCfg
      };
    });
  } else {
    const sId = makeStepId();
    steps = [
      {
        id: sId,
        type: 'reply',
        title: 'Send Text Reply',
        pos: { x: 432, y: 144 },
        config: { text: auto?.replyText || 'Hi! Thanks for messaging us.' }
      }
    ];
  }

  const rawEdges = Array.isArray(auto?.edges)
    ? auto.edges
    : Array.isArray(embeddedGraph?.edges)
      ? embeddedGraph.edges
      : null;

  let edges = [];
  if (rawEdges !== null) {
    edges = rawEdges.map((e) => ({
      id: e.id || makeEdgeId(),
      source: e.source,
      sourceHandle: e.sourceHandle || 'out',
      target: e.target
    }));
  } else if (steps.length > 0) {
    // Only auto-wire legacy automations that genuinely never had an edges array
    edges.push({ id: makeEdgeId(), source: 'trigger', sourceHandle: 'out', target: steps[0].id });
    for (let i = 0; i < steps.length - 1; i++) {
      edges.push({ id: makeEdgeId(), source: steps[i].id, sourceHandle: 'out', target: steps[i + 1].id });
    }
  }

  return {
    id: auto?.id || '',
    name: auto?.name || 'New Bot Flow',
    description: auto?.description || embeddedGraph?.description || '',
    channels: auto?.channels || 'both',
    triggerType: auto?.triggerType || embeddedGraph?.triggerType || 'keyword',
    keywords: Array.isArray(auto?.keywords) ? [...auto.keywords] : [],
    matchMode: auto?.matchMode || 'contains',
    triggerPos,
    steps,
    edges,
    enabled: auto?.enabled !== false,
    hitCount: auto?.hitCount || 0,
    createdAt: auto?.createdAt || ''
  };
}

function compileReplySummary(steps, products) {
  for (const s of steps || []) {
    const c = s.config || {};
    if (s.type === 'list_menu') {
      const lines = [c.header || 'Choose an option:'];
      (c.items || []).forEach((it, idx) => {
        if (it.label) lines.push(`${idx + 1}. ${it.label}`);
      });
      return lines.join(' · ');
    }
    if (s.type === 'reply' && c.text?.trim()) return c.text.trim();
    if (s.type === 'create_ticket') return `Ticket #${(c.prefix || 'TKT').toUpperCase()} · ${c.category || 'Support'}`;
    if (s.type === 'ai_reply' || s.type === 'ai_extract') return `AI Reply: ${c.prompt || 'Smart AI response'}`;
    if (s.type === 'question' && c.question?.trim()) return c.question.trim();
    if (s.type === 'link_card' && c.title?.trim()) return `${c.title} · ${c.url || ''}`;
    if (s.type === 'product' && c.productId) {
      const p = (products || []).find((it) => it.id === c.productId);
      if (p) return `${p.name} — ${p.price}`;
    }
  }
  return 'Visual bot workflow';
}

function tidyGraphLayout(draft) {
  const triggerPos = { x: 56, y: 160 };
  const depth = { trigger: 0 };
  const adj = {};
  (draft.edges || []).forEach((e) => {
    if (!adj[e.source]) adj[e.source] = [];
    adj[e.source].push(e.target);
  });
  const q = ['trigger'];
  while (q.length > 0) {
    const cur = q.shift();
    for (const nxt of adj[cur] || []) {
      if (depth[nxt] === undefined) {
        depth[nxt] = depth[cur] + 1;
        q.push(nxt);
      }
    }
  }
  const cols = {};
  (draft.steps || []).forEach((s) => {
    const d = depth[s.id] !== undefined ? depth[s.id] : 1;
    if (!cols[d]) cols[d] = [];
    cols[d].push(s);
  });
  const newPosById = {};
  Object.keys(cols).forEach((dKey) => {
    const d = Number(dKey);
    const list = cols[d];
    const colX = 56 + d * 364;
    const totalH = list.reduce(
      (acc, st) => acc + (st.type === 'list_menu' ? 120 + (st.config?.items?.length || 2) * 36 : 136),
      0
    );
    let curY = Math.max(24, 200 - totalH / 2);
    list.forEach((st) => {
      newPosById[st.id] = { x: colX, y: Math.round(curY / 8) * 8 };
      const h = st.type === 'list_menu' ? 124 + (st.config?.items?.length || 2) * 36 : 140;
      curY += h + 28;
    });
  });

  return {
    ...draft,
    triggerPos,
    steps: (draft.steps || []).map((s) => ({
      ...s,
      pos: newPosById[s.id] || s.pos
    }))
  };
}

export default function AutomationsView({
  user,
  workspace,
  setWorkspace,
  isPro = false,
  urlFlowId = '',
  onSyncFlowUrl,
  onOpenUpgrade,
  onConvertToApi,
  showToast
}) {
  const userId = user?.id || user?.email || 'guest';
  const safeUid = String(userId).replace(/[^a-zA-Z0-9_-]/g, '_');
  const automations = workspace?.automations || [];
  const products = workspace?.crm?.products || [];
  const team = workspace?.team || [];

  const draftKeyFor = useCallback(
    (flowKey) => `wh_n8n_draft_v2_${safeUid}_${flowKey || 'new'}`,
    [safeUid]
  );

  const [activeDraft, setActiveDraft] = useState(null);
  const [viewport, setViewport] = useState({ pan: { x: 48, y: 64 }, zoom: 0.9 });
  const [selectedNodeId, setSelectedNodeId] = useState('trigger');
  const [selectedEdgeId, setSelectedEdgeId] = useState(null);
  const [showNodeDrawer, setShowNodeDrawer] = useState(true);
  const [drawerSearch, setDrawerSearch] = useState('');
  const [drawerCategory, setDrawerCategory] = useState('all');

  // Searchable n8n Node Picker Modal (opens when clicking '+' on ANY node or option 1-2-3-4!)
  const [pickerPort, setPickerPort] = useState(null); // { sourceId, sourceHandle, label }

  const [keywordInput, setKeywordInput] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [saving, setSaving] = useState(false);
  const [hasUnsavedLocal, setHasUnsavedLocal] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [proModalPrompt, setProModalPrompt] = useState(false);

  // Interactive Bot Simulator state
  const [showTester, setShowTester] = useState(false);
  const [testMessages, setTestMessages] = useState([]);
  const [testInput, setTestInput] = useState('');
  const [testWaitingNode, setTestWaitingNode] = useState(null);
  const [activeExecNodes, setActiveExecNodes] = useState(new Set());
  const [activeExecEdges, setActiveExecEdges] = useState(new Set());

  // Sync URL flowId -> open flow automatically on mount / refresh / browser back-forward
  const hydratedFlowRef = useRef('');
  useEffect(() => {
    const targetKey = urlFlowId || '';
    if (!targetKey) {
      if (hydratedFlowRef.current !== '') {
        hydratedFlowRef.current = '';
        setActiveDraft(null);
      }
      return;
    }
    if (hydratedFlowRef.current === targetKey && activeDraft) return;

    const localSaved = loadDraftStorage(draftKeyFor(targetKey));
    if (localSaved?.draft) {
      hydratedFlowRef.current = targetKey;
      setActiveDraft(localSaved.draft);
      if (localSaved.viewport) setViewport(localSaved.viewport);
      setSelectedNodeId('trigger');
      setHasUnsavedLocal(Boolean(localSaved.dirty));
      return;
    }

    if (targetKey === 'new') {
      hydratedFlowRef.current = 'new';
      setActiveDraft(buildStarterDraft('blank'));
      setSelectedNodeId('trigger');
      setHasUnsavedLocal(true);
      return;
    }

    const existing = automations.find((a) => a.id === targetKey);
    if (existing) {
      hydratedFlowRef.current = targetKey;
      setActiveDraft(toDraft(existing));
      setSelectedNodeId('trigger');
      setHasUnsavedLocal(false);
    }
  }, [urlFlowId, automations, draftKeyFor, activeDraft]);

  // Auto-save active draft + viewport to localStorage on every change
  useEffect(() => {
    if (!activeDraft) return;
    const key = draftKeyFor(activeDraft.id || 'new');
    saveDraftStorage(key, {
      draft: activeDraft,
      viewport,
      dirty: hasUnsavedLocal,
      savedAt: Date.now()
    });
  }, [activeDraft, viewport, hasUnsavedLocal, draftKeyFor]);

  const openFlow = (draftObj, flowUrlKey) => {
    const key = flowUrlKey || draftObj.id || 'new';
    hydratedFlowRef.current = key;
    setActiveDraft(draftObj);
    setSelectedNodeId('trigger');
    setSelectedEdgeId(null);
    setPickerPort(null);
    setKeywordInput('');
    setShowTemplates(false);
    setTestMessages([]);
    setTestWaitingNode(null);
    setActiveExecNodes(new Set());
    setActiveExecEdges(new Set());
    if (onSyncFlowUrl) onSyncFlowUrl(key);
  };

  const openNewFlow = (templateId = 'blank') => {
    if (templateId === 'ai_bot' && !isPro) {
      setProModalPrompt(true);
      return;
    }
    const fresh = buildStarterDraft(templateId);
    setHasUnsavedLocal(true);
    saveDraftStorage(draftKeyFor('new'), {
      draft: fresh,
      viewport: { pan: { x: 48, y: 64 }, zoom: 0.9 },
      dirty: true
    });
    openFlow(fresh, 'new');
  };

  const openFromGalleryTemplate = (template) => {
    if (template.plan === 'pro' && !isPro) {
      setShowTemplates(false);
      setProModalPrompt(true);
      return;
    }
    const fresh = buildTemplateDraft(template);
    setHasUnsavedLocal(true);
    setShowTemplates(false);
    saveDraftStorage(draftKeyFor('new'), {
      draft: fresh,
      viewport: { pan: { x: 40, y: 64 }, zoom: 0.78 },
      dirty: true
    });
    setViewport({ pan: { x: 40, y: 64 }, zoom: 0.78 });
    openFlow(fresh, 'new');
    if (showToast) showToast(`Loaded template: ${template.name}`);
  };

  const openExistingFlow = (auto) => {
    const localSaved = loadDraftStorage(draftKeyFor(auto.id));
    if (localSaved?.draft && localSaved.dirty) {
      setHasUnsavedLocal(true);
      if (localSaved.viewport) setViewport(localSaved.viewport);
      openFlow(localSaved.draft, auto.id);
    } else {
      setHasUnsavedLocal(false);
      openFlow(toDraft(auto), auto.id);
    }
  };

  const closeStudio = () => {
    hydratedFlowRef.current = '';
    setActiveDraft(null);
    setShowTester(false);
    setPickerPort(null);
    if (onSyncFlowUrl) onSyncFlowUrl('');
  };

  const updateDraft = useCallback((updater) => {
    setHasUnsavedLocal(true);
    setActiveDraft((prev) => {
      if (!prev) return prev;
      return typeof updater === 'function' ? updater(prev) : updater;
    });
  }, []);

  const addNodeToCanvas = useCallback(
    (type, explicitPos = null, connectFrom = null) => {
      if (!activeDraft) return;
      const def = BLOCK_MAP[type];
      if (!def) return;
      if (def.plan === 'pro' && !isPro) {
        setPickerPort(null);
        setProModalPrompt(true);
        return;
      }
      if ((activeDraft.steps || []).length >= 35) {
        if (showToast) showToast('Maximum 35 nodes per workflow');
        return;
      }

      const sourceInfo = connectFrom || pickerPort;
      let targetPos = explicitPos;

      if (!targetPos) {
        if (sourceInfo) {
          const srcNode =
            sourceInfo.sourceId === 'trigger'
              ? { pos: activeDraft.triggerPos || { x: 64, y: 144 } }
              : (activeDraft.steps || []).find((s) => s.id === sourceInfo.sourceId);
          const base = srcNode?.pos || { x: 64, y: 144 };
          let yOffset = 0;
          if (sourceInfo.sourceHandle?.startsWith('opt-')) {
            const idx = Number(sourceInfo.sourceHandle.replace('opt-', '')) || 0;
            yOffset = idx * 144 - 80;
          } else if (sourceInfo.sourceHandle === 'false') {
            yOffset = 152;
          } else if (sourceInfo.sourceHandle === 'true') {
            yOffset = -40;
          }
          targetPos = findFreeNodePos(
            base.x + 368,
            Math.max(16, base.y + yOffset),
            activeDraft.steps,
            activeDraft.triggerPos
          );
        } else {
          const lastStep = (activeDraft.steps || [])[(activeDraft.steps || []).length - 1];
          const base = lastStep?.pos || activeDraft.triggerPos || { x: 64, y: 144 };
          targetPos = findFreeNodePos(base.x + 360, base.y, activeDraft.steps, activeDraft.triggerPos);
        }
      }

      const newNode = createStepFromType(type, targetPos);
      // If adding from a numbered list menu option (e.g. "1. Information & Pricing"), label the new node clearly!
      if (sourceInfo?.sourceHandle?.startsWith('opt-') && sourceInfo.label) {
        newNode.title = `${sourceInfo.label.split('.')[0]} · ${def.label}`;
      }

      updateDraft((prev) => {
        const nextSteps = [...(prev.steps || []), newNode];
        const nextEdges = [...(prev.edges || [])];

        if (sourceInfo) {
          nextEdges.push({
            id: makeEdgeId(),
            source: sourceInfo.sourceId,
            sourceHandle: sourceInfo.sourceHandle || 'out',
            target: newNode.id
          });
        } else if (!explicitPos) {
          if ((prev.steps || []).length === 0) {
            nextEdges.push({ id: makeEdgeId(), source: 'trigger', sourceHandle: 'out', target: newNode.id });
          } else {
            const last = prev.steps[prev.steps.length - 1];
            if (last.type !== 'list_menu' && last.type !== 'condition' && last.type !== 'hours_check') {
              nextEdges.push({ id: makeEdgeId(), source: last.id, sourceHandle: 'out', target: newNode.id });
            }
          }
        }
        return { ...prev, steps: nextSteps, edges: nextEdges };
      });
      setSelectedNodeId(newNode.id);
      setPickerPort(null);
    },
    [activeDraft, isPro, pickerPort, showToast, updateDraft]
  );

  const handleMoveNode = useCallback((nodeId, x, y) => {
    setHasUnsavedLocal(true);
    setActiveDraft((prev) => {
      if (!prev) return prev;
      if (nodeId === 'trigger') {
        return { ...prev, triggerPos: { x, y } };
      }
      return {
        ...prev,
        steps: (prev.steps || []).map((s) => (s.id === nodeId ? { ...s, pos: { x, y } } : s))
      };
    });
  }, []);

  const handleConnect = useCallback(
    (sourceId, sourceHandle, targetId) => {
      if (!sourceId || !targetId || sourceId === targetId) return;
      updateDraft((prev) => {
        const h = sourceHandle || 'out';
        const exists = (prev.edges || []).some(
          (e) => e.source === sourceId && (e.sourceHandle || 'out') === h && e.target === targetId
        );
        if (exists) return prev;
        return {
          ...prev,
          edges: [...(prev.edges || []), { id: makeEdgeId(), source: sourceId, sourceHandle: h, target: targetId }]
        };
      });
    },
    [updateDraft]
  );

  const handleDeleteEdge = useCallback(
    (edgeId) => {
      updateDraft((prev) => ({
        ...prev,
        edges: (prev.edges || []).filter((e) => e.id !== edgeId)
      }));
      if (selectedEdgeId === edgeId) setSelectedEdgeId(null);
    },
    [selectedEdgeId, updateDraft]
  );

  const handleDeleteNode = useCallback(
    (nodeId) => {
      if (nodeId === 'trigger') return;
      updateDraft((prev) => ({
        ...prev,
        steps: (prev.steps || []).filter((s) => s.id !== nodeId),
        edges: (prev.edges || []).filter((e) => e.source !== nodeId && e.target !== nodeId)
      }));
      if (selectedNodeId === nodeId) setSelectedNodeId('trigger');
    },
    [selectedNodeId, updateDraft]
  );

  const handleDuplicateNode = useCallback(
    (nodeId) => {
      if (!activeDraft || nodeId === 'trigger') return;
      const orig = (activeDraft.steps || []).find((s) => s.id === nodeId);
      if (!orig) return;
      const def = BLOCK_MAP[orig.type];
      if (def?.plan === 'pro' && !isPro) {
        setProModalPrompt(true);
        return;
      }
      const copy = {
        ...orig,
        id: makeStepId(),
        title: `${orig.title} (Copy)`,
        pos: findFreeNodePos(orig.pos.x + 32, orig.pos.y + 148, activeDraft.steps, activeDraft.triggerPos),
        config: cloneConfig(orig.config)
      };
      updateDraft((prev) => ({
        ...prev,
        steps: [...(prev.steps || []), copy]
      }));
      setSelectedNodeId(copy.id);
    },
    [activeDraft, isPro, updateDraft]
  );

  const updateStepConfig = (stepId, patch) => {
    updateDraft((prev) => ({
      ...prev,
      steps: (prev.steps || []).map((s) =>
        s.id === stepId ? { ...s, config: { ...(s.config || {}), ...patch } } : s
      )
    }));
  };

  // Safely delete a numbered option from list_menu AND re-index opt-k wires so no edge ever detaches or shifts wrong!
  const removeListMenuItem = (stepId, removeIdx) => {
    updateDraft((prev) => {
      const nextSteps = (prev.steps || []).map((s) => {
        if (s.id !== stepId) return s;
        const items = (s.config?.items || []).filter((_, i) => i !== removeIdx);
        return { ...s, config: { ...(s.config || {}), items } };
      });
      const nextEdges = [];
      (prev.edges || []).forEach((e) => {
        if (e.source === stepId && e.sourceHandle?.startsWith('opt-')) {
          const k = Number(e.sourceHandle.replace('opt-', ''));
          if (k === removeIdx) return; // drop removed option's edge
          if (k > removeIdx) {
            nextEdges.push({ ...e, sourceHandle: `opt-${k - 1}` });
            return;
          }
        }
        nextEdges.push(e);
      });
      return { ...prev, steps: nextSteps, edges: nextEdges };
    });
  };

  const updateStepTitle = (stepId, title) => {
    updateDraft((prev) => ({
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
    updateDraft((prev) => {
      const seen = new Set((prev.keywords || []).map((k) => k.toLowerCase()));
      const next = [...(prev.keywords || [])];
      parts.forEach((p) => {
        if (!seen.has(p.toLowerCase()) && next.length < 30) {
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
    if (!isPro && (activeDraft.steps || []).some((s) => BLOCK_MAP[s.type]?.plan === 'pro')) {
      setProModalPrompt(true);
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

    const replySummary = compileReplySummary(activeDraft.steps, products);
    const firstProdStep = (activeDraft.steps || []).find((s) => s.type === 'product' && s.config?.productId);

    setSaving(true);
    const prevKey = activeDraft.id || 'new';
    const nextWs = await upsertWorkspaceAutomation(userId, workspace, {
      id: activeDraft.id || undefined,
      name: activeDraft.name.trim(),
      description: (activeDraft.description || '').trim(),
      channels: isPro ? (activeDraft.channels || 'both') : 'both',
      triggerType: activeDraft.triggerType,
      keywords: activeDraft.triggerType === 'keyword' ? finalKeywords : [],
      matchMode: activeDraft.matchMode,
      replyText: replySummary,
      productId: firstProdStep?.config?.productId || '',
      triggerPos: activeDraft.triggerPos,
      steps: activeDraft.steps,
      edges: activeDraft.edges,
      enabled: activeDraft.enabled
    });
    setWorkspace(nextWs);
    const saved = activeDraft.id
      ? nextWs.automations.find((a) => a.id === activeDraft.id)
      : nextWs.automations[0];

    clearDraftStorage(draftKeyFor(prevKey));
    if (saved) {
      hydratedFlowRef.current = saved.id;
      // Preserve our exact current canvas layout (positions, edges, steps) while adopting server ID & metadata!
      setActiveDraft((prev) =>
        prev
          ? {
              ...prev,
              id: saved.id,
              keywords: activeDraft.triggerType === 'keyword' ? finalKeywords : [],
              hitCount: saved.hitCount ?? prev.hitCount,
              createdAt: saved.createdAt || prev.createdAt
            }
          : toDraft(saved)
      );
      clearDraftStorage(draftKeyFor(saved.id));
      if (onSyncFlowUrl && prevKey !== saved.id) {
        onSyncFlowUrl(saved.id, { replace: true });
      }
    }
    setHasUnsavedLocal(false);
    setSaving(false);
    if (showToast) showToast('Bot workflow saved & synced');
  };

  const handleDeleteCurrent = async () => {
    if (!activeDraft) return;
    const key = activeDraft.id || 'new';
    if (!activeDraft.id) {
      clearDraftStorage(draftKeyFor('new'));
      closeStudio();
      return;
    }
    if (!confirm('Delete this bot workflow?')) return;
    clearDraftStorage(draftKeyFor(key));
    const nextWs = await deleteWorkspaceAutomation(userId, workspace, activeDraft.id);
    setWorkspace(nextWs);
    closeStudio();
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
    if (!confirm('Delete this bot workflow?')) return;
    clearDraftStorage(draftKeyFor(id));
    const nextWs = await deleteWorkspaceAutomation(userId, workspace, id);
    setWorkspace(nextWs);
    if (showToast) showToast('Workflow deleted');
  };

  // =========================================================================
  // LIVE INTERACTIVE GRAPH SIMULATOR (Supports ALL 24 universal nodes!)
  // =========================================================================
  const runBotSimulator = (rawMsg) => {
    if (!activeDraft) return;
    const text = String(rawMsg ?? testInput).trim();
    if (!text) return;
    setTestInput('');

    const stepMap = Object.fromEntries((activeDraft.steps || []).map((s) => [s.id, s]));
    const edges = activeDraft.edges || [];
    const newBotBubbles = [];
    const litNodes = new Set();
    const litEdges = new Set();

    const findOutEdges = (srcId, handle = '') => {
      const exact = edges.filter((e) => e.source === srcId && (e.sourceHandle || 'out') === (handle || 'out'));
      if (exact.length > 0) return exact;
      if (!handle || handle === 'true') {
        return edges.filter((e) => e.source === srcId && (!e.sourceHandle || e.sourceHandle === 'out'));
      }
      return [];
    };

    const walkFromEdges = (startEdges, lastAnswer) => {
      const queue = [...startEdges];
      const visited = new Set();
      let waiting = null;
      let hops = 0;

      while (queue.length > 0 && hops < 24) {
        const edge = queue.shift();
        if (edge.id) litEdges.add(edge.id);
        const node = stepMap[edge.target];
        if (!node || visited.has(node.id)) continue;
        visited.add(node.id);
        litNodes.add(node.id);
        hops++;

        const c = node.config || {};
        const fmt = (str) =>
          String(str || '')
            .replace(/\{name\}/g, 'Alex')
            .replace(/\{phone\}/g, '+919876543210')
            .replace(/\{answer\}/g, lastAnswer);

        if (node.type === 'reply' && c.text) {
          newBotBubbles.push({ text: fmt(c.text) });
          queue.push(...findOutEdges(node.id, 'out'));
        } else if (node.type === 'media') {
          newBotBubbles.push({
            text: `${fmt(c.caption)}\n[${(c.mediaType || 'MEDIA').toUpperCase()}] ${c.mediaUrl || '(add file URL)'}`.trim()
          });
          queue.push(...findOutEdges(node.id, 'out'));
        } else if (node.type === 'link_card') {
          newBotBubbles.push({
            text: `*${fmt(c.title || 'Link')}*\n${fmt(c.body)}\n${c.url || ''}`.trim()
          });
          queue.push(...findOutEdges(node.id, 'out'));
        } else if (node.type === 'location') {
          newBotBubbles.push({
            text: `📍 *${c.placeName || 'Location'}*\n${c.address || ''}\n${c.mapsUrl || ''}`.trim()
          });
          queue.push(...findOutEdges(node.id, 'out'));
        } else if (node.type === 'contact_card') {
          newBotBubbles.push({
            text: `👤 *${c.contactName || 'Support'}*\nPhone: ${c.contactPhone || '—'}\nEmail: ${c.contactEmail || '—'}${c.hours ? `\nHours: ${c.hours}` : ''}`
          });
          queue.push(...findOutEdges(node.id, 'out'));
        } else if (node.type === 'create_ticket') {
          const tid = `#${(c.prefix || 'TKT').toUpperCase()}-${String(Math.floor(1000 + Math.random() * 8999))}`;
          const msg = fmt(c.confirmText || 'Ticket *{ticket_id}* created!').replace(/\{ticket_id\}/g, tid);
          newBotBubbles.push({ text: `🎫 ${msg}` });
          queue.push(...findOutEdges(node.id, 'out'));
        } else if (node.type === 'handover') {
          newBotBubbles.push({ text: `🙋 ${fmt(c.message || 'Transferring you to a live team member.')}` });
          newBotBubbles.push({ text: 'Auto-replies paused for this chat · Team notified', meta: true });
        } else if (node.type === 'order_confirm') {
          const oid = `#${(c.prefix || 'ORD').toUpperCase()}-${String(Math.floor(1000 + Math.random() * 8999))}`;
          const msg = fmt(c.summaryText || 'Order *{order_id}* confirmed!').replace(/\{order_id\}/g, oid);
          newBotBubbles.push({ text: `🧾 ${msg}` });
          queue.push(...findOutEdges(node.id, 'out'));
        } else if (node.type === 'coupon') {
          newBotBubbles.push({
            text: `🎟️ *${c.discount || 'Special Offer'}*\nCode: *${c.code || 'SAVE10'}*\n${fmt(c.note)}`
          });
          queue.push(...findOutEdges(node.id, 'out'));
        } else if (node.type === 'list_menu' || node.type === 'meta_buttons') {
          const items = c.items || [];
          const headerLine = node.type === 'meta_buttons' ? fmt(c.text || 'Tap a button:') : fmt(c.header || 'Choose an option:');
          const lines = [headerLine, ''];
          items.forEach((it, idx) => lines.push(`${idx + 1}. ${it.label || `Option ${idx + 1}`}`));
          if (c.footer) lines.push('', fmt(c.footer));
          newBotBubbles.push({
            text: lines.join('\n'),
            quickPicks: items.map((it, idx) => ({ num: String(idx + 1), label: it.label }))
          });
          waiting = { nodeId: node.id, type: 'list_menu', items, invalidReply: c.invalidReply };
          break;
        } else if (node.type === 'meta_cta') {
          newBotBubbles.push({
            text: `${fmt(c.text || 'Open link:')}\n🔗 [${c.buttonLabel || 'Open Link'}] → ${c.url || ''}`
          });
          queue.push(...findOutEdges(node.id, 'out'));
        } else if (node.type === 'meta_template') {
          newBotBubbles.push({
            text: `📨 [Meta Template: ${c.templateName || 'hello_world'} (${c.templateLang || 'en_US'})]`
          });
          queue.push(...findOutEdges(node.id, 'out'));
        } else if (node.type === 'question' || node.type === 'feedback') {
          let qText = fmt(c.question || 'Please reply:');
          if (c.options) qText += `\nOptions: ${c.options}`;
          newBotBubbles.push({
            text: qText,
            quickPicks:
              node.type === 'feedback'
                ? ['1', '2', '3', '4', '5'].map((n) => ({ num: n, label: `${n} ⭐` }))
                : undefined
          });
          waiting = { nodeId: node.id, type: 'question', afterReply: c.afterReply };
          break;
        } else if (node.type === 'ai_reply' || node.type === 'ai_extract') {
          if (!isPro) {
            newBotBubbles.push({ text: '🔒 [AI Reply skipped in Free Plan — Upgrade to Pro to enable AI replies]' });
          } else {
            newBotBubbles.push({
              text: `🤖 [AI Reply] Answering "${lastAnswer}" using: "${(c.prompt || 'AI Assistant').slice(0, 80)}"`
            });
          }
          queue.push(...findOutEdges(node.id, 'out'));
        } else if (node.type === 'condition') {
          const val = (c.value || '').toLowerCase();
          const low = lastAnswer.toLowerCase();
          const ok =
            c.rule === 'equals' ? low === val : c.rule === 'after_hours' ? false : !val || low.includes(val);
          queue.push(...findOutEdges(node.id, ok ? 'true' : 'false'));
        } else if (node.type === 'hours_check') {
          const hr = new Date().getHours();
          const isOpen = hr >= (Number(c.openHour) || 9) && hr < (Number(c.closeHour) || 20);
          newBotBubbles.push({ text: `🕒 Hours check (${hr}:00): ${isOpen ? 'Open' : 'Closed'}`, meta: true });
          queue.push(...findOutEdges(node.id, isOpen ? 'true' : 'false'));
        } else if (node.type === 'pay_razorpay') {
          const amt = fmt(c.amount || '499');
          const desc = fmt(c.description || activeDraft?.name || 'Order Payment');
          newBotBubbles.push({
            text: `${fmt(c.text || 'Complete your payment securely:')}\n\n*Order ID:* WHP-DEMO01\n*Amount:* ₹${amt.replace(/^₹/, '')}\n*Item:* ${desc}\n*Pay Now:* https://whape.5araang.in/rzp/pay/WHP-DEMO01\n\n_No screenshot needed — instant capture when paid._`
          });
          queue.push(...findOutEdges(node.id, 'out'));
        } else if (node.type === 'payment') {
          newBotBubbles.push({ text: `💳 Payment Request: ${c.amount || ''}\nUPI / Link: ${c.upiId || 'shop@upi'}\n${fmt(c.note)}`.trim() });
          queue.push(...findOutEdges(node.id, 'out'));
        } else if (node.type === 'send_catalog') {
          const items = products.filter((p) => c.inStockOnly === 'false' || p.inStock !== false);
          if (items.length === 0) {
            newBotBubbles.push({ text: '[Send Full Catalog — add products in CRM Chats → Products first]' });
            queue.push(...findOutEdges(node.id, 'out'));
          } else {
            const lines = [
              fmt(c.header || '*Our Product Catalog*'),
              '',
              ...items.map((p, i) => `*${i + 1}.* ${p.name}${p.price ? ` — ${p.price}` : ''}${p.description ? `\n   ${p.description}` : ''}${c.includeImages === 'true' && p.imageUrl ? `\n   ${p.imageUrl}` : ''}`),
              ...(c.footer ? ['', fmt(c.footer)] : [])
            ];
            newBotBubbles.push({ text: lines.join('\n') });
            if (c.interactiveSelect !== 'false') {
              paused = true;
              setTestWaitNode({
                id: node.id,
                type: 'list_menu',
                config: {
                  items: items.map((p, i) => ({
                    id: `cat_${i}`,
                    label: p.name,
                    keywords: p.keyword || '',
                    reply: `*${p.name}*${p.price ? ` — ${p.price}` : ''}${p.description ? `\n${p.description}` : ''}${p.imageUrl ? `\n${p.imageUrl}` : ''}`
                  }))
                }
              });
              break;
            }
            queue.push(...findOutEdges(node.id, 'out'));
          }
        } else if (node.type === 'product') {
          if (c.productId === '__ALL__') {
            const items = products.filter((p) => p.inStock !== false);
            const txt = items.length > 0
              ? ['*Our Product Catalog*', '', ...items.map((p, i) => `*${i + 1}.* ${p.name} — ${p.price}`)].join('\n')
              : '[Catalog empty — add products in CRM Chats → Products]';
            newBotBubbles.push({ text: txt });
          } else {
            const prod = products.find((p) => p.id === c.productId);
            newBotBubbles.push({ text: prod ? `*${prod.name}* — ${prod.price}` : '[Catalog Product — pick one in inspector]' });
          }
          queue.push(...findOutEdges(node.id, 'out'));
        } else if (node.type === 'tag') {
          newBotBubbles.push({ text: `🏷️ Tagged contact as "${c.tag || 'Lead'}" in CRM`, meta: true });
          queue.push(...findOutEdges(node.id, 'out'));
        } else if (node.type === 'save_sheet') {
          newBotBubbles.push({ text: `📊 Appended row "${c.field || 'Entry'}" to Google Sheet`, meta: true });
          queue.push(...findOutEdges(node.id, 'out'));
        } else if (node.type === 'webhook') {
          newBotBubbles.push({ text: `🌐 Fired POST webhook → ${c.url || '(no URL)'}`, meta: true });
          queue.push(...findOutEdges(node.id, 'out'));
        } else if (node.type === 'notify_team') {
          newBotBubbles.push({ text: `🔔 Team alerted: ${c.alertText || 'New lead'}`, meta: true });
          queue.push(...findOutEdges(node.id, 'out'));
        } else if (node.type === 'delay') {
          newBotBubbles.push({ text: `⏱️ Waited ${c.amount || 5} ${c.unit || 'seconds'}`, meta: true });
          queue.push(...findOutEdges(node.id, 'out'));
        } else if (node.type === 'jump_menu') {
          const tgt = c.targetNodeId;
          if (tgt && stepMap[tgt]) {
            visited.delete(tgt);
            queue.push({ id: '', target: tgt });
          } else {
            const firstEdges = findOutEdges('trigger', 'out');
            firstEdges.forEach((fe) => {
              visited.delete(fe.target);
              queue.push(fe);
            });
          }
        } else {
          // Universal simulator runner for all 200+ CRM/Store/Marketing/Industry/AI nodes
          const def = BLOCK_MAP[node.type];
          if (def?.plan === 'pro' && !isPro) {
            newBotBubbles.push({ text: `🔒 [${node.title} requires Pro Plan]` });
          } else if (node.type.startsWith('ai_')) {
            newBotBubbles.push({ text: `🤖 [${node.title}] ${(c.prompt || def?.shortDesc || '').slice(0, 90)}` });
          } else if (c.question) {
            newBotBubbles.push({ text: fmt(c.question) });
            waiting = { nodeId: node.id, type: 'question', afterReply: c.afterReply };
            break;
          } else if (c.text || c.message || c.url) {
            newBotBubbles.push({ text: `${fmt(c.text || c.message || '')}${c.url && c.url !== 'https://' ? `\n${c.url}` : ''}`.trim() });
          } else if (c.tag) {
            newBotBubbles.push({ text: `🏷️ CRM updated: ${node.title} (${c.tag})`, meta: true });
          } else {
            newBotBubbles.push({ text: `⚡ Executed: ${node.title}`, meta: true });
          }
          queue.push(...findOutEdges(node.id, 'out'));
        }
      }
      return waiting;
    };

    let nextWaiting = null;
    const low = text.toLowerCase();

    if (testWaitingNode) {
      if (testWaitingNode.type === 'list_menu') {
        const cleanNum = low.replace(/[.)\]: ]+$/g, '');
        const items = testWaitingNode.items || [];
        let matchedIdx = -1;
        items.forEach((it, idx) => {
          if (matchedIdx !== -1) return;
          const kws = String(it.keywords || '')
            .split(',')
            .map((k) => k.trim().toLowerCase())
            .filter(Boolean);
          if (
            cleanNum === String(idx + 1) ||
            low === (it.label || '').toLowerCase() ||
            kws.some((k) => low === k || low.includes(k))
          ) {
            matchedIdx = idx;
          }
        });
        litNodes.add(testWaitingNode.nodeId);
        if (matchedIdx === -1) {
          newBotBubbles.push({
            text: testWaitingNode.invalidReply || 'Please reply with a valid number (1, 2, 3, or 4).'
          });
          nextWaiting = testWaitingNode;
        } else {
          const picked = items[matchedIdx];
          if (picked.reply?.trim()) {
            newBotBubbles.push({ text: picked.reply.replace(/\{name\}/g, 'Alex') });
          }
          const branchEdges = findOutEdges(testWaitingNode.nodeId, `opt-${matchedIdx}`);
          if (branchEdges.length > 0) {
            nextWaiting = walkFromEdges(branchEdges, picked.label);
          } else if (!picked.reply?.trim()) {
            newBotBubbles.push({
              text: `Selected ${matchedIdx + 1}. ${picked.label} — click + next to option ${matchedIdx + 1} on the canvas to choose what happens!`,
              meta: true
            });
          }
        }
      } else if (testWaitingNode.type === 'question') {
        litNodes.add(testWaitingNode.nodeId);
        const nextEdges = findOutEdges(testWaitingNode.nodeId, 'out');
        if (nextEdges.length > 0) {
          nextWaiting = walkFromEdges(nextEdges, text);
        } else if (testWaitingNode.afterReply) {
          newBotBubbles.push({ text: testWaitingNode.afterReply.replace(/\{answer\}/g, text) });
        }
      }
    } else {
      let matched = false;
      if (activeDraft.triggerType === 'welcome' || activeDraft.triggerType === 'any') {
        matched = true;
      } else {
        matched = (activeDraft.keywords || []).some((kw) => {
          const k = kw.toLowerCase().trim();
          if (!k) return false;
          return activeDraft.matchMode === 'exact' ? low === k : low.includes(k);
        });
      }
      if (!matched) {
        newBotBubbles.push({
          text: `Trigger did not match "${text}". Try sending: ${(activeDraft.keywords || []).join(', ') || 'hi'}`,
          meta: true
        });
      } else {
        litNodes.add('trigger');
        const firstEdges = findOutEdges('trigger', 'out');
        if (firstEdges.length === 0) {
          newBotBubbles.push({ text: 'Trigger matched! Click + on the Trigger node to add an action.', meta: true });
        } else {
          nextWaiting = walkFromEdges(firstEdges, text);
        }
      }
    }

    setActiveExecNodes(litNodes);
    setActiveExecEdges(litEdges);
    setTestWaitingNode(nextWaiting);
    setTestMessages((prev) => [...prev, { from: 'user', text }, ...newBotBubbles.map((b) => ({ from: 'bot', ...b }))]);
  };

  // =========================================================================
  // VIEW B: FULL N8N DRAGGABLE WORKFLOW STUDIO
  // =========================================================================
  if (activeDraft) {
    const steps = activeDraft.steps || [];
    const edges = activeDraft.edges || [];
    const triggerNode = {
      id: 'trigger',
      type: 'trigger',
      title: 'WhatsApp Message Trigger',
      pos: activeDraft.triggerPos || { x: 64, y: 144 },
      config: {
        triggerType: activeDraft.triggerType,
        keywords: activeDraft.keywords,
        matchMode: activeDraft.matchMode,
        description: activeDraft.description
      }
    };
    const selectedStep = steps.find((s) => s.id === selectedNodeId) || null;
    const isInspectorOpen = selectedNodeId !== null;

    const drawerFilteredBlocks = BLOCK_LIBRARY.filter((b) => {
      if (drawerCategory !== 'all' && b.group !== drawerCategory) return false;
      const q = drawerSearch.trim().toLowerCase();
      if (!q) return true;
      return (
        b.label.toLowerCase().includes(q) ||
        b.shortDesc.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q)
      );
    });

    return (
      <div className="flex flex-col h-[calc(100vh-2rem)] min-h-[640px] rounded-2xl overflow-hidden border border-[#DEDCD4] bg-white shadow-xs">
        {/* TOP N8N WORKFLOW STUDIO BAR */}
        <div className="px-3.5 py-2.5 bg-white border-b border-[#EAE8E1] flex flex-wrap items-center justify-between gap-2.5 shrink-0 z-30">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={closeStudio}
              className="px-2.5 py-1.5 rounded-xl bg-[#FAF9F6] hover:bg-[#F0EFEA] border border-[#EAE8E1] text-xs font-medium text-[#171614] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Flows</span>
            </button>

            <input
              type="text"
              value={activeDraft.name}
              onChange={(e) => updateDraft({ ...activeDraft, name: e.target.value })}
              placeholder="Bot workflow name..."
              className="text-[14px] font-semibold text-[#171614] bg-transparent hover:bg-[#FAF9F6] focus:bg-[#FAF9F6] px-2.5 py-1 rounded-lg border border-transparent focus:border-[#DEDCD4] outline-none min-w-0 flex-1 max-w-xs"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setShowTemplates(true)}
              className="px-3 py-1.5 rounded-xl bg-[#FAF9F6] hover:bg-[#F0EFEA] border border-[#EAE8E1] text-xs font-medium text-[#171614] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-[#128C4A]" />
              <span>Templates ({ALL_TEMPLATES.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setShowNodeDrawer((v) => !v)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                showNodeDrawer
                  ? 'bg-[#171614] border-[#171614] text-white'
                  : 'bg-[#FAF9F6] hover:bg-[#F0EFEA] border-[#EAE8E1] text-[#171614]'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nodes ({BLOCK_LIBRARY.length})</span>
            </button>

            <button
              type="button"
              onClick={() => updateDraft({ ...activeDraft, enabled: !activeDraft.enabled })}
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
              onClick={() => {
                setShowTester((v) => !v);
                if (!showTester && testMessages.length === 0) {
                  setTestMessages([
                    {
                      from: 'bot',
                      meta: true,
                      text:
                        activeDraft.triggerType === 'keyword'
                          ? `Send a trigger word (${(activeDraft.keywords || []).slice(0, 3).join(', ') || 'hi'}) to test this bot.`
                          : 'Send any message to test this bot.'
                    }
                  ]);
                }
              }}
              className={`px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                showTester
                  ? 'bg-[#EDF9F2] border-[#128C4A] text-[#128C4A]'
                  : 'bg-[#FAF9F6] hover:bg-[#F0EFEA] border-[#EAE8E1] text-[#171614]'
              }`}
            >
              <Play className="w-3.5 h-3.5 text-[#128C4A]" />
              <span>Test Bot</span>
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="px-4 py-1.5 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save'}</span>
            </button>
          </div>
        </div>

        {/* MAIN STUDIO WORKSPACE: LEFT NODE DRAWER | CENTER 2D N8N CANVAS | RIGHT INSPECTOR */}
        <div className="relative flex-1 flex min-h-0 overflow-hidden">
          {/* LEFT: SEARCHABLE DRAGGABLE NODE CATALOG DRAWER (24 Universal Nodes) */}
          {showNodeDrawer && (
            <div className="w-64 shrink-0 bg-white border-r border-[#EAE8E1] flex flex-col overflow-hidden z-20">
              <div className="p-2.5 border-b border-[#F0EFEA] space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#9A968C] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={drawerSearch}
                    onChange={(e) => setDrawerSearch(e.target.value)}
                    placeholder={`Search ${BLOCK_LIBRARY.length} nodes...`}
                    className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-[#FAF9F6] border border-[#E3E0D7] focus:border-[#171614] focus:bg-white text-[11.5px] outline-none"
                  />
                </div>
                <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                  {NODE_CATEGORIES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setDrawerCategory(c.id)}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-medium whitespace-nowrap cursor-pointer ${
                        drawerCategory === c.id
                          ? 'bg-[#171614] text-white'
                          : 'bg-[#FAF9F6] text-[#66635B] hover:text-[#171614]'
                      }`}
                    >
                      {c.id === 'all' ? 'All' : c.label.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
                {drawerFilteredBlocks.map((block) => {
                  const Icon = block.icon;
                  const locked = block.plan === 'pro' && !isPro;
                  return (
                    <div
                      key={block.type}
                      draggable={!locked}
                      onDragStart={(e) => {
                        if (locked) {
                          e.preventDefault();
                          return;
                        }
                        e.dataTransfer.setData('application/whape-node', block.type);
                        e.dataTransfer.setData('text/plain', block.type);
                        e.dataTransfer.effectAllowed = 'copy';
                      }}
                      onClick={() => addNodeToCanvas(block.type)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          addNodeToCanvas(block.type);
                        }
                      }}
                      className={`group flex items-center justify-between gap-2 p-2 rounded-xl border transition-colors select-none ${
                        locked
                          ? 'bg-[#FAF9F6] hover:bg-amber-50/60 border-dashed border-[#D8D5CC] hover:border-amber-300 cursor-pointer'
                          : 'bg-[#FAF9F6] hover:bg-[#EDF9F2] border-[#EAE8E1] hover:border-[#CBEFD9] cursor-grab active:cursor-grabbing'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${block.accent}`}>
                          <Icon className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <span className="text-[11.5px] font-semibold text-[#171614] truncate">{block.label}</span>
                            {block.plan === 'pro' && (
                              <span className="px-1 py-0.2 rounded bg-[#171614] text-white text-[8.5px] font-mono font-bold shrink-0">
                                PRO
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-[#7D7A72] truncate">{block.shortDesc}</div>
                        </div>
                      </div>
                      {locked ? (
                        <Lock className="w-3 h-3 text-[#9A968C] shrink-0" />
                      ) : (
                        <Plus className="w-3.5 h-3.5 text-[#9A968C] group-hover:text-[#128C4A] shrink-0" />
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="p-2.5 border-t border-[#F0EFEA] bg-[#FCFBF9] flex items-center justify-between text-[10.5px] text-[#7D7A72]">
                <span>{steps.length} nodes · {edges.length} wires</span>
                <button
                  type="button"
                  onClick={handleDeleteCurrent}
                  className="text-red-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>{activeDraft.id ? 'Delete' : 'Discard'}</span>
                </button>
              </div>
            </div>
          )}

          {/* CENTER: TRUE INFINITE 2D DRAGGABLE N8N CANVAS */}
          <div className="relative flex-1 min-w-0 h-full">
            <N8nCanvas
              triggerNode={triggerNode}
              steps={steps}
              edges={edges}
              blockMap={BLOCK_MAP}
              products={products}
              isPro={isPro}
              selectedNodeId={selectedNodeId}
              selectedEdgeId={selectedEdgeId}
              activeExecNodes={activeExecNodes}
              activeExecEdges={activeExecEdges}
              viewport={viewport}
              onViewportChange={setViewport}
              onSelectNode={(id) => setSelectedNodeId(id)}
              onSelectEdge={setSelectedEdgeId}
              onMoveNode={handleMoveNode}
              onConnect={handleConnect}
              onDeleteEdge={handleDeleteEdge}
              onDeleteNode={handleDeleteNode}
              onDuplicateNode={handleDuplicateNode}
              onOpenAddFromPort={(sourceId, sourceHandle, label) => {
                setPickerPort({ sourceId, sourceHandle, label: label || '' });
              }}
              onDropPaletteBlock={(type, pos) => addNodeToCanvas(type, pos, null)}
              onTidyLayout={() => updateDraft((prev) => tidyGraphLayout(prev))}
              summarizeStep={summarizeStep}
            />

            {/* FLOATING LIVE WHATSAPP BOT TESTER DRAWER */}
            {showTester && (
              <div className="absolute bottom-16 right-4 z-30 w-[330px] max-w-[calc(100%-2rem)] h-[400px] bg-white border border-[#DEDCD4] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
                <div className="px-3.5 py-2.5 bg-[#171614] text-white flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#25D366]" />
                    <span className="text-xs font-semibold">Live Bot Simulator</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      title="Reset chat"
                      onClick={() => {
                        setTestMessages([]);
                        setTestWaitingNode(null);
                        setActiveExecNodes(new Set());
                        setActiveExecEdges(new Set());
                      }}
                      className="p-1 rounded hover:bg-white/10 text-white/75 hover:text-white cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowTester(false)}
                      className="p-1 rounded hover:bg-white/10 text-white/75 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-3 space-y-2.5 bg-[#F6F5F1]">
                  {testMessages.map((m, idx) => (
                    <div
                      key={idx}
                      className={`flex flex-col ${m.from === 'user' ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[88%] rounded-2xl px-3 py-2 text-[11.5px] whitespace-pre-wrap leading-relaxed ${
                          m.from === 'user'
                            ? 'bg-[#171614] text-white rounded-br-sm'
                            : m.meta
                              ? 'bg-white/80 border border-dashed border-[#D5D1C6] text-[#66635B] text-[11px]'
                              : 'bg-[#EDF9F2] border border-[#CBEFD9] text-[#171614] rounded-bl-sm'
                        }`}
                      >
                        {m.text}
                      </div>
                      {Array.isArray(m.quickPicks) && m.quickPicks.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {m.quickPicks.map((qp) => (
                            <button
                              key={qp.num}
                              type="button"
                              onClick={() => runBotSimulator(qp.num)}
                              className="px-2 py-0.5 rounded-lg bg-white hover:bg-[#171614] hover:text-white border border-[#DEDCD4] text-[10.5px] font-mono font-semibold text-[#171614] transition-colors cursor-pointer"
                            >
                              {qp.num}. {qp.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    runBotSimulator();
                  }}
                  className="p-2.5 bg-white border-t border-[#EAE8E1] flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    value={testInput}
                    onChange={(e) => setTestInput(e.target.value)}
                    placeholder={
                      testWaitingNode?.type === 'list_menu'
                        ? 'Reply 1, 2, 3, or 4...'
                        : 'Type customer message...'
                    }
                    className="flex-1 px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-xs outline-none"
                  />
                  <button
                    type="submit"
                    className="px-3 py-2 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* RIGHT: COLLAPSIBLE NODE INSPECTOR DRAWER (ALL 24 NODES) */}
          {isInspectorOpen && (
            <div className="w-80 sm:w-[344px] shrink-0 bg-white border-l border-[#EAE8E1] flex flex-col overflow-hidden z-20">
              <div className="px-4 py-3 border-b border-[#F0EFEA] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <SlidersHorizontal className="w-4 h-4 text-[#128C4A] shrink-0" />
                  <h4 className="text-[13px] font-semibold text-[#171614] truncate">
                    {selectedNodeId === 'trigger'
                      ? 'Bot Trigger Settings'
                      : selectedStep?.title || 'Node Settings'}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedNodeId(null)}
                  className="p-1 rounded-lg hover:bg-[#FAF9F6] text-[#7D7A72] hover:text-[#171614] cursor-pointer"
                  title="Close inspector"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {/* TRIGGER INSPECTOR */}
                {selectedNodeId === 'trigger' && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-[11.5px] font-medium text-[#55524B] mb-1.5">
                        Describe what this bot should do
                      </label>
                      <textarea
                        rows={2}
                        value={activeDraft.description || ''}
                        onChange={(e) => updateDraft({ ...activeDraft, description: e.target.value })}
                        placeholder="e.g. Support ticket bot, store menu bot, booking assistant..."
                        className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] focus:border-[#171614] focus:bg-white text-xs outline-none resize-none leading-relaxed"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-[11.5px] font-medium text-[#55524B]">
                          Run on Channels
                        </label>
                        {!isPro && (
                          <span className="text-[10px] font-mono text-[#7D7A72]">
                            Separate channels = Pro
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {[
                          { id: 'both', title: 'WA + TG', desc: 'Combined', proOnly: false },
                          { id: 'whatsapp', title: 'WA Only', desc: 'Separate', proOnly: true },
                          { id: 'telegram', title: 'TG Only', desc: 'Separate', proOnly: true }
                        ].map((ch) => {
                          const currentCh = activeDraft.channels || 'both';
                          const selected = currentCh === ch.id;
                          const locked = ch.proOnly && !isPro;
                          return (
                            <button
                              key={ch.id}
                              type="button"
                              onClick={() => {
                                if (locked) {
                                  if (onOpenUpgrade) onOpenUpgrade('pro');
                                  return;
                                }
                                updateDraft({ ...activeDraft, channels: ch.id });
                              }}
                              className={`p-2 rounded-xl border text-left cursor-pointer transition-colors ${
                                selected
                                  ? 'bg-[#EDF9F2] border-[#128C4A]'
                                  : locked
                                    ? 'bg-[#FAF9F6] border-[#EAE8E1] opacity-80 hover:border-[#171614]'
                                    : 'bg-[#FAF9F6] border-[#EAE8E1] hover:border-[#CFCBC0]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[11px] font-semibold text-[#171614]">{ch.title}</span>
                                {ch.proOnly && (
                                  <span className="inline-flex items-center gap-0.5 text-[8.5px] font-mono font-bold px-1 py-0.2 rounded bg-[#171614] text-[#25D366]">
                                    {locked && <Lock className="w-2 h-2" />}
                                    PRO
                                  </span>
                                )}
                              </div>
                              <div className="text-[9.5px] text-[#7D7A72] mt-0.5">{ch.desc}</div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11.5px] font-medium text-[#55524B] mb-1.5">
                        When should this bot start?
                      </label>
                      <div className="grid grid-cols-3 gap-1.5">
                        {[
                          { id: 'keyword', title: 'Words', desc: 'Word match' },
                          { id: 'welcome', title: 'First msg', desc: 'New chat' },
                          { id: 'any', title: 'Any msg', desc: 'Catch-all' }
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateDraft({ ...activeDraft, triggerType: opt.id })}
                            className={`p-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
                              activeDraft.triggerType === opt.id
                                ? 'bg-[#EDF9F2] border-[#128C4A]'
                                : 'bg-[#FAF9F6] border-[#EAE8E1] hover:border-[#CFCBC0]'
                            }`}
                          >
                            <div className="text-[11.5px] font-semibold text-[#171614]">{opt.title}</div>
                            <div className="text-[10px] text-[#7D7A72] mt-0.5">{opt.desc}</div>
                          </button>
                        ))}
                      </div>
                    </div>

                    {activeDraft.triggerType === 'keyword' && (
                      <>
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1.5">
                            Add trigger words
                          </label>
                          <div className="flex items-center gap-1.5">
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
                              placeholder="hi, menu, support, ticket, price..."
                              className="flex-1 px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] focus:border-[#171614] focus:bg-white text-xs outline-none"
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
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FAF9F6] border border-[#E3E0D7] text-xs font-mono text-[#171614]"
                              >
                                {kw}
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateDraft((p) => ({
                                      ...p,
                                      keywords: p.keywords.filter((k) => k !== kw)
                                    }))
                                  }
                                  className="text-[#9A968C] hover:text-red-600 cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1.5">
                            Word match mode
                          </label>
                          <select
                            value={activeDraft.matchMode}
                            onChange={(e) => updateDraft({ ...activeDraft, matchMode: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none"
                          >
                            <option value="contains">Message contains any word</option>
                            <option value="exact">Exact message match</option>
                          </select>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* STEP NODE INSPECTOR */}
                {selectedStep && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">
                        Node label
                      </label>
                      <input
                        type="text"
                        value={selectedStep.title}
                        onChange={(e) => updateStepTitle(selectedStep.id, e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] focus:border-[#171614] focus:bg-white text-xs outline-none"
                      />
                    </div>

                    {/* 1-2-3-4 LIST MENU */}
                    {selectedStep.type === 'list_menu' && (
                      <div className="space-y-3.5">
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">
                            Intro message (sent above list)
                          </label>
                          <textarea
                            rows={2}
                            value={selectedStep.config.header || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { header: e.target.value })}
                            placeholder="Hi {name}! Please reply with a number:"
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] focus:border-[#171614] focus:bg-white text-xs outline-none resize-none"
                          />
                        </div>

                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <label className="text-[11.5px] font-semibold text-[#171614]">
                              Numbered Options (1, 2, 3, 4...)
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                const cur = selectedStep.config.items || [];
                                if (cur.length >= 10) return;
                                updateStepConfig(selectedStep.id, {
                                  items: [
                                    ...cur,
                                    {
                                      id: makeOptId(),
                                      label: `Option ${cur.length + 1}`,
                                      keywords: '',
                                      reply: ''
                                    }
                                  ]
                                });
                              }}
                              className="text-[11px] font-semibold text-[#128C4A] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Add item</span>
                            </button>
                          </div>

                          <div className="space-y-2">
                            {(selectedStep.config.items || []).map((item, idx) => (
                              <div
                                key={item.id || idx}
                                className="p-2.5 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] space-y-2"
                              >
                                <div className="flex items-center gap-1.5">
                                  <span className="w-5 h-5 rounded-md bg-[#171614] text-white font-mono text-[10.5px] font-bold flex items-center justify-center shrink-0">
                                    {idx + 1}
                                  </span>
                                  <input
                                    type="text"
                                    value={item.label || ''}
                                    onChange={(e) => {
                                      const next = [...(selectedStep.config.items || [])];
                                      next[idx] = { ...next[idx], label: e.target.value };
                                      updateStepConfig(selectedStep.id, { items: next });
                                    }}
                                    placeholder={`Option ${idx + 1} title`}
                                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#E3E0D7] text-xs font-medium outline-none focus:border-[#171614]"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPickerPort({
                                        sourceId: selectedStep.id,
                                        sourceHandle: `opt-${idx}`,
                                        label: `${idx + 1}. ${item.label || `Option ${idx + 1}`}`
                                      })
                                    }
                                    title={`Connect an action to option ${idx + 1}`}
                                    className="px-2 py-1 rounded-lg bg-[#EDF9F2] hover:bg-[#128C4A] text-[#128C4A] hover:text-white text-[10px] font-semibold inline-flex items-center gap-0.5 transition-colors cursor-pointer shrink-0"
                                  >
                                    <Plus className="w-3 h-3" />
                                    <span>Action</span>
                                  </button>
                                  {(selectedStep.config.items || []).length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => removeListMenuItem(selectedStep.id, idx)}
                                      className="p-1 text-[#9A968C] hover:text-red-600 cursor-pointer"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>

                                <input
                                  type="text"
                                  value={item.keywords || ''}
                                  onChange={(e) => {
                                    const next = [...(selectedStep.config.items || [])];
                                    next[idx] = { ...next[idx], keywords: e.target.value };
                                    updateStepConfig(selectedStep.id, { items: next });
                                  }}
                                  placeholder="Extra trigger words (e.g. price, ticket, order)"
                                  className="w-full px-2.5 py-1 rounded-lg bg-white border border-[#EAE8E1] text-[11px] font-mono outline-none focus:border-[#171614]"
                                />

                                <textarea
                                  rows={2}
                                  value={item.reply || ''}
                                  onChange={(e) => {
                                    const next = [...(selectedStep.config.items || [])];
                                    next[idx] = { ...next[idx], reply: e.target.value };
                                    updateStepConfig(selectedStep.id, { items: next });
                                  }}
                                  placeholder={`Optional direct reply when picking ${idx + 1} (or click + Action to branch!)`}
                                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#EAE8E1] text-[11.5px] outline-none resize-none focus:border-[#171614]"
                                />
                              </div>
                            ))}
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Footer prompt</label>
                          <input
                            type="text"
                            value={selectedStep.config.footer || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { footer: e.target.value })}
                            placeholder="Reply 1, 2, 3, or 4"
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">
                            If customer sends wrong number
                          </label>
                          <input
                            type="text"
                            value={selectedStep.config.invalidReply || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { invalidReply: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none"
                          />
                        </div>
                      </div>
                    )}

                    {/* SEND REPLY */}
                    {selectedStep.type === 'reply' && (
                      <div className="space-y-2.5">
                        <label className="block text-[11.5px] font-medium text-[#55524B]">WhatsApp reply text</label>
                        <textarea
                          rows={5}
                          value={selectedStep.config.text || ''}
                          onChange={(e) => updateStepConfig(selectedStep.id, { text: e.target.value })}
                          placeholder="Type the automatic reply message..."
                          className="w-full px-3 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] focus:border-[#171614] focus:bg-white text-[12.5px] outline-none resize-none leading-relaxed"
                        />
                        <div className="flex flex-wrap gap-1">
                          {['{name}', '{phone}', '{answer}', '{ticket_id}', '{order_id}'].map((v) => (
                            <button
                              key={v}
                              type="button"
                              onClick={() =>
                                updateStepConfig(selectedStep.id, {
                                  text: `${selectedStep.config.text || ''} ${v}`.trim()
                                })
                              }
                              className="px-2 py-0.5 rounded-md bg-[#FAF9F6] hover:bg-[#EDF9F2] border border-[#E3E0D7] text-[10.5px] font-mono text-[#55524B] hover:text-[#128C4A] cursor-pointer"
                            >
                              + {v}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* MEDIA / IMAGE / VIDEO / PDF */}
                    {selectedStep.type === 'media' && (
                      <div className="space-y-3">
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">File type</label>
                          <select
                            value={selectedStep.config.mediaType || 'image'}
                            onChange={(e) => updateStepConfig(selectedStep.id, { mediaType: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none"
                          >
                            <option value="image">Image (PNG / JPG / WEBP / HEIC → JPEG)</option>
                            <option value="pdf">Document / PDF Link</option>
                            <option value="video">Video Link (URL only)</option>
                          </select>
                        </div>
                        {(selectedStep.config.mediaType || 'image') === 'image' ? (
                          <ImageUploaderField
                            label="Image URL or Upload"
                            value={selectedStep.config.mediaUrl || ''}
                            onChange={(val) => updateStepConfig(selectedStep.id, { mediaUrl: val })}
                            isPro={isPro}
                            onOpenUpgrade={onOpenUpgrade}
                            placeholder="https://example.com/photo.jpg"
                            syncToSheet={true}
                            sheetContext={activeDraft?.name || 'Automation Media'}
                            showToast={showToast}
                          />
                        ) : (
                          <div>
                            <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">
                              {selectedStep.config.mediaType === 'video' ? 'Public Video URL (no video upload)' : 'Public Document / PDF URL'}
                            </label>
                            <input
                              type="url"
                              value={selectedStep.config.mediaUrl || ''}
                              onChange={(e) => updateStepConfig(selectedStep.id, { mediaUrl: e.target.value })}
                              placeholder={selectedStep.config.mediaType === 'video' ? 'https://example.com/video.mp4' : 'https://example.com/brochure.pdf'}
                              className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs font-mono outline-none"
                            />
                          </div>
                        )}
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Caption</label>
                          <textarea
                            rows={3}
                            value={selectedStep.config.caption || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { caption: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none resize-none"
                          />
                        </div>
                      </div>
                    )}

                    {/* LINK / CTA CARD */}
                    {selectedStep.type === 'link_card' && (
                      <div className="space-y-3">
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Title</label>
                          <input
                            type="text"
                            value={selectedStep.config.title || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { title: e.target.value })}
                            placeholder="Open Portal / Pricing Page"
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Message</label>
                          <textarea
                            rows={2}
                            value={selectedStep.config.body || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { body: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none resize-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">URL</label>
                          <input
                            type="url"
                            value={selectedStep.config.url || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { url: e.target.value })}
                            placeholder="https://yoursite.com/pricing"
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs font-mono outline-none"
                          />
                        </div>
                      </div>
                    )}

                    {/* LOCATION / ADDRESS */}
                    {selectedStep.type === 'location' && (
                      <div className="space-y-3">
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Place / Office Name</label>
                          <input
                            type="text"
                            value={selectedStep.config.placeName || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { placeName: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Full address</label>
                          <textarea
                            rows={2}
                            value={selectedStep.config.address || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { address: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none resize-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Google Maps URL</label>
                          <input
                            type="url"
                            value={selectedStep.config.mapsUrl || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { mapsUrl: e.target.value })}
                            placeholder="https://maps.google.com/?q=..."
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs font-mono outline-none"
                          />
                        </div>
                      </div>
                    )}

                    {/* CONTACT CARD */}
                    {selectedStep.type === 'contact_card' && (
                      <div className="space-y-2.5">
                        {[
                          { key: 'contactName', label: 'Contact / Desk Name', placeholder: 'Support Desk' },
                          { key: 'contactPhone', label: 'Phone Number', placeholder: '+91 98765 43210' },
                          { key: 'contactEmail', label: 'Email', placeholder: 'help@company.com' },
                          { key: 'website', label: 'Website URL', placeholder: 'https://company.com' },
                          { key: 'hours', label: 'Working Hours', placeholder: 'Mon–Sat, 10 AM – 7 PM' }
                        ].map((f) => (
                          <div key={f.key}>
                            <label className="block text-[11px] font-medium text-[#55524B] mb-1">{f.label}</label>
                            <input
                              type="text"
                              value={selectedStep.config[f.key] || ''}
                              onChange={(e) => updateStepConfig(selectedStep.id, { [f.key]: e.target.value })}
                              placeholder={f.placeholder}
                              className="w-full px-3 py-1.5 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none"
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    {/* CREATE SUPPORT TICKET */}
                    {selectedStep.type === 'create_ticket' && (
                      <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Ticket Prefix</label>
                            <input
                              type="text"
                              value={selectedStep.config.prefix || 'TKT'}
                              onChange={(e) => updateStepConfig(selectedStep.id, { prefix: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs font-mono uppercase outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Priority</label>
                            <select
                              value={selectedStep.config.priority || 'Normal'}
                              onChange={(e) => updateStepConfig(selectedStep.id, { priority: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none"
                            >
                              <option value="Low">Low</option>
                              <option value="Normal">Normal</option>
                              <option value="High">High</option>
                              <option value="Urgent">Urgent</option>
                            </select>
                          </div>
                        </div>
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Department / Category</label>
                          <input
                            type="text"
                            value={selectedStep.config.category || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { category: e.target.value })}
                            placeholder="Billing / Tech Support / Event / General"
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">
                            Confirmation message <span className="text-[#9A968C]">(use {'{ticket_id}'})</span>
                          </label>
                          <textarea
                            rows={3}
                            value={selectedStep.config.confirmText || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { confirmText: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none resize-none"
                          />
                        </div>
                        <label className="flex items-center gap-2 text-xs text-[#171614] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selectedStep.config.alertTeam !== 'false'}
                            onChange={(e) => updateStepConfig(selectedStep.id, { alertTeam: e.target.checked ? 'true' : 'false' })}
                            className="accent-[#128C4A] w-4 h-4"
                          />
                          <span>Notify team on WhatsApp when ticket is created</span>
                        </label>
                      </div>
                    )}

                    {/* TRANSFER TO HUMAN */}
                    {selectedStep.type === 'handover' && (
                      <div>
                        <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">
                          Handover message to customer
                        </label>
                        <textarea
                          rows={4}
                          value={selectedStep.config.message || ''}
                          onChange={(e) => updateStepConfig(selectedStep.id, { message: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none resize-none"
                        />
                        <p className="text-[11px] text-[#7D7A72] mt-1.5">
                          Automatically pauses AI/bot replies for this contact, tags them as Support, and alerts your team.
                        </p>
                      </div>
                    )}

                    {/* ORDER / BOOKING SUMMARY */}
                    {selectedStep.type === 'order_confirm' && (
                      <div className="space-y-3">
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Reference Prefix</label>
                          <input
                            type="text"
                            value={selectedStep.config.prefix || 'ORD'}
                            onChange={(e) => updateStepConfig(selectedStep.id, { prefix: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs font-mono uppercase outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">
                            Summary message <span className="text-[#9A968C]">(use {'{order_id}'})</span>
                          </label>
                          <textarea
                            rows={3}
                            value={selectedStep.config.summaryText || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { summaryText: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none resize-none"
                          />
                        </div>
                      </div>
                    )}

                    {/* COUPON / OFFER */}
                    {selectedStep.type === 'coupon' && (
                      <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Promo Code</label>
                            <input
                              type="text"
                              value={selectedStep.config.code || ''}
                              onChange={(e) => updateStepConfig(selectedStep.id, { code: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs font-mono uppercase outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Discount</label>
                            <input
                              type="text"
                              value={selectedStep.config.discount || ''}
                              onChange={(e) => updateStepConfig(selectedStep.id, { discount: e.target.value })}
                              placeholder="20% OFF"
                              className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Offer note</label>
                          <textarea
                            rows={2}
                            value={selectedStep.config.note || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { note: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none resize-none"
                          />
                        </div>
                      </div>
                    )}

                    {/* BUSINESS HOURS CHECK */}
                    {selectedStep.type === 'hours_check' && (
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Open Hour (0–23)</label>
                          <input
                            type="number"
                            min={0}
                            max={23}
                            value={selectedStep.config.openHour ?? 9}
                            onChange={(e) => updateStepConfig(selectedStep.id, { openHour: Number(e.target.value) })}
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs font-mono outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Close Hour (0–23)</label>
                          <input
                            type="number"
                            min={0}
                            max={23}
                            value={selectedStep.config.closeHour ?? 20}
                            onChange={(e) => updateStepConfig(selectedStep.id, { closeHour: Number(e.target.value) })}
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs font-mono outline-none"
                          />
                        </div>
                      </div>
                    )}

                    {/* SAVE TO GOOGLE SHEET */}
                    {selectedStep.type === 'save_sheet' && (
                      <div className="space-y-3">
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Column / Field Label</label>
                          <input
                            type="text"
                            value={selectedStep.config.field || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { field: e.target.value })}
                            placeholder="Lead Inquiry / Ticket / Order"
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Status label</label>
                          <input
                            type="text"
                            value={selectedStep.config.status || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { status: e.target.value })}
                            placeholder="New / Logged / Confirmed"
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none"
                          />
                        </div>
                      </div>
                    )}

                    {/* HTTP WEBHOOK */}
                    {selectedStep.type === 'webhook' && (
                      <div className="space-y-2.5">
                        <label className="block text-[11.5px] font-medium text-[#55524B]">
                          POST Webhook URL (your own backend API)
                        </label>
                        <input
                          type="url"
                          value={selectedStep.config.url || ''}
                          onChange={(e) => updateStepConfig(selectedStep.id, { url: e.target.value })}
                          placeholder="https://hooks.example.com/whape"
                          className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs font-mono outline-none"
                        />
                        <p className="text-[11px] text-[#7D7A72]">
                          Sends JSON payload with <code>workflow</code>, <code>phone</code>, <code>name</code>, <code>message</code>, and <code>collected</code> fields.
                        </p>
                      </div>
                    )}

                    {/* FEEDBACK 1-5 */}
                    {selectedStep.type === 'feedback' && (
                      <div className="space-y-3">
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Rating prompt</label>
                          <textarea
                            rows={2}
                            value={selectedStep.config.question || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { question: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none resize-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Thank-you reply</label>
                          <textarea
                            rows={2}
                            value={selectedStep.config.afterReply || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { afterReply: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-[#EDF9F2]/40 border border-[#CBEFD9] text-xs outline-none resize-none"
                          />
                        </div>
                      </div>
                    )}

                    {/* JUMP / LOOP BACK TO MENU */}
                    {selectedStep.type === 'jump_menu' && (
                      <div>
                        <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Jump to node</label>
                        <select
                          value={selectedStep.config.targetNodeId || ''}
                          onChange={(e) => updateStepConfig(selectedStep.id, { targetNodeId: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none"
                        >
                          <option value="">Start of workflow (Main Menu)</option>
                          {steps
                            .filter((s) => s.id !== selectedStep.id)
                            .map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.title}
                              </option>
                            ))}
                        </select>
                      </div>
                    )}

                    {/* AI REPLY & AI EXTRACT (PRO ONLY) */}
                    {(selectedStep.type === 'ai_reply' || selectedStep.type === 'ai_extract') && (
                      isPro ? (
                        <div className="space-y-3">
                          <div className="px-3 py-2 rounded-xl bg-[#EDF9F2] border border-[#CBEFD9] text-[11.5px] text-[#128C4A] font-medium flex items-center gap-2">
                            <Crown className="w-3.5 h-3.5 shrink-0" />
                            <span>Pro AI Node unlocked</span>
                          </div>
                          {selectedStep.type === 'ai_extract' && (
                            <div>
                              <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">
                                Fields to understand / extract
                              </label>
                              <input
                                type="text"
                                value={selectedStep.config.fields || ''}
                                onChange={(e) => updateStepConfig(selectedStep.id, { fields: e.target.value })}
                                placeholder="intent, topic, urgency"
                                className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none"
                              />
                            </div>
                          )}
                          <div>
                            <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">
                              Describe what AI should do / reply here
                            </label>
                            <textarea
                              rows={5}
                              value={selectedStep.config.prompt || ''}
                              onChange={(e) => updateStepConfig(selectedStep.id, { prompt: e.target.value })}
                              placeholder="e.g. Reply politely in 1-2 short lines using our FAQs and catalog."
                              className="w-full px-3 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] focus:border-[#171614] focus:bg-white text-xs outline-none resize-none leading-relaxed"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="p-4 rounded-2xl bg-[#171614] text-white space-y-3">
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 text-[#25D366] text-[10.5px] font-mono font-semibold">
                            <Lock className="w-3 h-3" />
                            <span>PRO PLAN REQUIRED</span>
                          </div>
                          <h5 className="text-sm font-semibold">AI Auto-Reply is a Pro Feature</h5>
                          <p className="text-xs text-white/70 leading-relaxed">
                            Free plan includes visual workflow nodes (Word Triggers, 1-2-3-4 List Menus, Tickets, Media, Catalog, Sheets &amp; Webhooks). Upgrade to Pro to unlock Wapp AI replies.
                          </p>
                          <button
                            type="button"
                            onClick={() => onOpenUpgrade && onOpenUpgrade('pro')}
                            className="w-full py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1FB858] text-[#0A3416] text-xs font-bold transition-colors cursor-pointer"
                          >
                            Upgrade to Pro — ₹299/mo
                          </button>
                        </div>
                      )
                    )}

                    {/* ASK QUESTION */}
                    {selectedStep.type === 'question' && (
                      <div className="space-y-3">
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Question to ask</label>
                          <textarea
                            rows={3}
                            value={selectedStep.config.question || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { question: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none resize-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Save answer as</label>
                          <input
                            type="text"
                            value={selectedStep.config.saveAs || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { saveAs: e.target.value })}
                            placeholder="e.g. Issue, Order ID, Name, Email"
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">
                            Reply after answer <span className="text-[#9A968C]">(if last node)</span>
                          </label>
                          <textarea
                            rows={2}
                            value={selectedStep.config.afterReply || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { afterReply: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-[#EDF9F2]/40 border border-[#CBEFD9] text-xs outline-none resize-none"
                          />
                        </div>
                      </div>
                    )}

                    {/* CONDITION */}
                    {selectedStep.type === 'condition' && (
                      <div className="space-y-3">
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Check rule</label>
                          <select
                            value={selectedStep.config.rule || 'contains'}
                            onChange={(e) => updateStepConfig(selectedStep.id, { rule: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none"
                          >
                            <option value="contains">Message contains word</option>
                            <option value="equals">Message equals word</option>
                            <option value="after_hours">Outside business hours</option>
                          </select>
                        </div>
                        {selectedStep.config.rule !== 'after_hours' && (
                          <div>
                            <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Word / value</label>
                            <input
                              type="text"
                              value={selectedStep.config.value || ''}
                              onChange={(e) => updateStepConfig(selectedStep.id, { value: e.target.value })}
                              placeholder="yes / urgent / confirm"
                              className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none"
                            />
                          </div>
                        )}
                      </div>
                    )}

                    {/* RAZORPAY AUTO-PAY LINK (PER-NODE CREDENTIALS + ZERO-SCREENSHOT WEBHOOK) */}
                    {selectedStep.type === 'pay_razorpay' && (
                      <RazorpayNodeInspector
                        config={selectedStep.config}
                        onChange={(patch) => updateStepConfig(selectedStep.id, patch)}
                        businessName={workspace?.profile?.businessName || ''}
                        showToast={showToast}
                      />
                    )}

                    {/* PAYMENT / UPI */}
                    {selectedStep.type === 'payment' && (
                      <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Amount</label>
                            <input
                              type="text"
                              value={selectedStep.config.amount || ''}
                              onChange={(e) => updateStepConfig(selectedStep.id, { amount: e.target.value })}
                              placeholder="₹499"
                              className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">UPI ID / Pay Link</label>
                            <input
                              type="text"
                              value={selectedStep.config.upiId || ''}
                              onChange={(e) => updateStepConfig(selectedStep.id, { upiId: e.target.value })}
                              placeholder="shop@upi or https://..."
                              className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs font-mono outline-none"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Instructions</label>
                          <textarea
                            rows={3}
                            value={selectedStep.config.note || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { note: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none resize-none"
                          />
                        </div>
                      </div>
                    )}

                    {/* SEND FULL CATALOG (ALL PRODUCTS) */}
                    {selectedStep.type === 'send_catalog' && (
                      <div className="space-y-3">
                        <div className="p-2.5 rounded-xl bg-[#EDF9F2] border border-[#CBEFD9] text-[11.5px] text-[#0F6E39]">
                          <strong>{products.filter((p) => selectedStep.config.inStockOnly === 'false' || p.inStock !== false).length}</strong> catalog product{products.filter((p) => selectedStep.config.inStockOnly === 'false' || p.inStock !== false).length === 1 ? '' : 's'} will be sent automatically from <strong>CRM Chats → Products</strong>.
                        </div>
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Catalog header</label>
                          <input
                            type="text"
                            value={selectedStep.config.header ?? '*Our Product Catalog*'}
                            onChange={(e) => updateStepConfig(selectedStep.id, { header: e.target.value })}
                            placeholder="*Our Product Catalog*"
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Footer instruction</label>
                          <input
                            type="text"
                            value={selectedStep.config.footer ?? 'Reply with a product number (1, 2, 3...) to view full details & photo!'}
                            onChange={(e) => updateStepConfig(selectedStep.id, { footer: e.target.value })}
                            placeholder="Reply 1, 2, 3 to pick a product"
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none"
                          />
                        </div>
                        <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] cursor-pointer">
                          <span className="text-[11.5px] text-[#171614] font-medium">Let customer reply 1, 2, 3 to pick item</span>
                          <input
                            type="checkbox"
                            checked={selectedStep.config.interactiveSelect !== 'false'}
                            onChange={(e) => updateStepConfig(selectedStep.id, { interactiveSelect: e.target.checked ? 'true' : 'false' })}
                            className="accent-[#128C4A] w-4 h-4"
                          />
                        </label>
                        <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] cursor-pointer">
                          <span className="text-[11.5px] text-[#171614] font-medium">In-stock products only</span>
                          <input
                            type="checkbox"
                            checked={selectedStep.config.inStockOnly !== 'false'}
                            onChange={(e) => updateStepConfig(selectedStep.id, { inStockOnly: e.target.checked ? 'true' : 'false' })}
                            className="accent-[#128C4A] w-4 h-4"
                          />
                        </label>
                        <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] cursor-pointer">
                          <span className="text-[11.5px] text-[#171614] font-medium">Show photo links inside list</span>
                          <input
                            type="checkbox"
                            checked={selectedStep.config.includeImages === 'true'}
                            onChange={(e) => updateStepConfig(selectedStep.id, { includeImages: e.target.checked ? 'true' : 'false' })}
                            className="accent-[#128C4A] w-4 h-4"
                          />
                        </label>
                      </div>
                    )}

                    {/* CATALOG PRODUCT */}
                    {selectedStep.type === 'product' && (
                      <div>
                        <label className="block text-[11.5px] font-medium text-[#55524B] mb-1.5">Pick product</label>
                        {products.length > 0 ? (
                          <select
                            value={selectedStep.config.productId || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { productId: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none"
                          >
                            <option value="">Select a product...</option>
                            <option value="__ALL__">★ All In-Stock Products (Full Catalog · {products.filter((p) => p.inStock !== false).length})</option>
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

                    {/* DELAY */}
                    {selectedStep.type === 'delay' && (
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Wait time</label>
                          <input
                            type="number"
                            min={1}
                            value={selectedStep.config.amount || 5}
                            onChange={(e) => updateStepConfig(selectedStep.id, { amount: Number(e.target.value) || 1 })}
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs font-mono outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Unit</label>
                          <select
                            value={selectedStep.config.unit || 'seconds'}
                            onChange={(e) => updateStepConfig(selectedStep.id, { unit: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none"
                          >
                            <option value="seconds">Seconds</option>
                            <option value="minutes">Minutes</option>
                            <option value="hours">Hours</option>
                          </select>
                        </div>
                      </div>
                    )}

                    {/* TAG */}
                    {selectedStep.type === 'tag' && (
                      <div className="space-y-2">
                        <label className="block text-[11.5px] font-medium text-[#55524B]">CRM Tag</label>
                        <input
                          type="text"
                          value={selectedStep.config.tag || 'Lead'}
                          onChange={(e) => updateStepConfig(selectedStep.id, { tag: e.target.value })}
                          placeholder="Lead / Order / Ticket / VIP / Support"
                          className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none"
                        />
                        <div className="flex flex-wrap gap-1">
                          {['Lead', 'Order', 'Ticket', 'VIP', 'Support', 'Paid'].map((t) => (
                            <button
                              key={t}
                              type="button"
                              onClick={() => updateStepConfig(selectedStep.id, { tag: t })}
                              className="px-2 py-0.5 rounded-md bg-[#FAF9F6] hover:bg-[#EDF9F2] border border-[#E3E0D7] text-[10.5px] text-[#55524B] hover:text-[#128C4A] cursor-pointer"
                            >
                              {t}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* NOTIFY TEAM */}
                    {selectedStep.type === 'notify_team' && (
                      <div className="space-y-3">
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Team member</label>
                          <select
                            value={selectedStep.config.memberName || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { memberName: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none"
                          >
                            <option value="">All active staff</option>
                            {team.map((m) => (
                              <option key={m.id} value={m.name}>{m.name} ({m.role})</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Alert note</label>
                          <textarea
                            rows={2}
                            value={selectedStep.config.alertText || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { alertText: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none resize-none"
                          />
                        </div>
                      </div>
                    )}

                    {/* META INTERACTIVE REPLY BUTTONS (1-3 CLICKABLE BUTTONS) */}
                    {selectedStep.type === 'meta_buttons' && (
                      <div className="space-y-3">
                        <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800">
                          Sends native clickable WhatsApp buttons when Meta Verified Cloud API is connected (falls back to 1-2-3 text on QR).
                        </div>
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Header (optional)</label>
                          <input
                            type="text"
                            value={selectedStep.config.header || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { header: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Body message</label>
                          <textarea
                            rows={2}
                            value={selectedStep.config.text || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { text: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none resize-none"
                          />
                        </div>
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <label className="text-[11.5px] font-semibold text-[#171614]">Buttons (max 3)</label>
                            {(selectedStep.config.items || []).length < 3 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const cur = selectedStep.config.items || [];
                                  updateStepConfig(selectedStep.id, {
                                    items: [...cur, { id: makeOptId(), label: `Button ${cur.length + 1}`, keywords: '', reply: '' }]
                                  });
                                }}
                                className="text-[11px] font-semibold text-[#128C4A] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                                <span>Add button</span>
                              </button>
                            )}
                          </div>
                          {(selectedStep.config.items || []).map((item, idx) => (
                            <div key={item.id || idx} className="p-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] flex items-center gap-1.5">
                              <span className="w-5 h-5 rounded-md bg-[#128C4A] text-white font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                                {idx + 1}
                              </span>
                              <input
                                type="text"
                                maxLength={20}
                                value={item.label || ''}
                                onChange={(e) => {
                                  const next = [...(selectedStep.config.items || [])];
                                  next[idx] = { ...next[idx], label: e.target.value };
                                  updateStepConfig(selectedStep.id, { items: next });
                                }}
                                placeholder="Button label (max 20 chars)"
                                className="flex-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#E3E0D7] text-xs outline-none"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setPickerPort({
                                    sourceId: selectedStep.id,
                                    sourceHandle: `opt-${idx}`,
                                    label: `${idx + 1}. ${item.label || `Button ${idx + 1}`}`
                                  })
                                }
                                className="px-2 py-1 rounded-lg bg-[#EDF9F2] text-[#128C4A] text-[10px] font-semibold cursor-pointer"
                              >
                                + Action
                              </button>
                              {(selectedStep.config.items || []).length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => removeListMenuItem(selectedStep.id, idx)}
                                  className="p-1 text-[#9A968C] hover:text-red-600 cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* META CTA URL BUTTON */}
                    {selectedStep.type === 'meta_cta' && (
                      <div className="space-y-3">
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Header</label>
                          <input
                            type="text"
                            value={selectedStep.config.header || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { header: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Message body</label>
                          <textarea
                            rows={2}
                            value={selectedStep.config.text || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { text: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none resize-none"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Button Text</label>
                            <input
                              type="text"
                              maxLength={20}
                              value={selectedStep.config.buttonLabel || ''}
                              onChange={(e) => updateStepConfig(selectedStep.id, { buttonLabel: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Destination URL</label>
                            <input
                              type="url"
                              value={selectedStep.config.url || ''}
                              onChange={(e) => updateStepConfig(selectedStep.id, { url: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs font-mono outline-none"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* META APPROVED TEMPLATE */}
                    {selectedStep.type === 'meta_template' && (
                      <div className="space-y-3">
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Approved Template Name</label>
                          <input
                            type="text"
                            value={selectedStep.config.templateName || ''}
                            onChange={(e) => updateStepConfig(selectedStep.id, { templateName: e.target.value })}
                            placeholder="hello_world / order_update"
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs font-mono outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">Language Code</label>
                          <input
                            type="text"
                            value={selectedStep.config.templateLang || 'en_US'}
                            onChange={(e) => updateStepConfig(selectedStep.id, { templateLang: e.target.value })}
                            placeholder="en_US"
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs font-mono outline-none"
                          />
                        </div>
                      </div>
                    )}

                    {/* UNIVERSAL DYNAMIC INSPECTOR FOR ALL OTHER 200+ CATALOG NODES */}
                    {![
                      'list_menu', 'meta_buttons', 'meta_cta', 'meta_template', 'reply', 'media', 'link_card',
                      'location', 'contact_card', 'create_ticket', 'handover', 'order_confirm', 'coupon',
                      'hours_check', 'save_sheet', 'webhook', 'feedback', 'jump_menu', 'ai_reply', 'ai_extract',
                      'question', 'condition', 'payment', 'pay_razorpay', 'send_catalog', 'product', 'delay', 'tag', 'notify_team'
                    ].includes(selectedStep.type) && (() => {
                      const def = BLOCK_MAP[selectedStep.type];
                      const fields = def?.fields || Object.keys(selectedStep.config || {});
                      if (def?.plan === 'pro' && !isPro) {
                        return (
                          <div className="p-4 rounded-2xl bg-[#171614] text-white space-y-3">
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 text-[#25D366] text-[10.5px] font-mono font-semibold">
                              <Lock className="w-3 h-3" />
                              <span>PRO PLAN NODE</span>
                            </div>
                            <h5 className="text-sm font-semibold">{def.label} requires Pro</h5>
                            <p className="text-xs text-white/70 leading-relaxed">{def.shortDesc}</p>
                            <button
                              type="button"
                              onClick={() => onOpenUpgrade && onOpenUpgrade('pro')}
                              className="w-full py-2.5 rounded-xl bg-[#25D366] text-[#0A3416] text-xs font-bold cursor-pointer"
                            >
                              Upgrade to Pro — ₹299/mo
                            </button>
                          </div>
                        );
                      }
                      const urlLabel = def?.group === 'payments'
                        ? 'Payment Checkout Link URL'
                        : def?.group === 'integrations'
                          ? 'Webhook / Endpoint URL'
                          : 'Destination Link URL';
                      const labelMap = {
                        text: 'Message text',
                        prompt: 'AI instructions',
                        question: 'Question to ask',
                        saveAs: 'Save answer as',
                        afterReply: 'Reply after answer',
                        url: urlLabel,
                        tag: 'CRM Tag',
                        amount: 'Amount / Value',
                        upiId: 'UPI ID / Payment Link',
                        note: 'Additional Note',
                        alertText: 'Team Alert Message',
                        memberName: 'Assign Team Member',
                        field: 'Field / Variable Name',
                        status: 'Value / Status',
                        buttonLabel: 'Button Label',
                        footer: 'Footer Text',
                        templateName: 'Template Name',
                        templateLang: 'Language Code',
                        prefix: 'ID Prefix',
                        category: 'Category',
                        confirmText: 'Confirmation Message',
                        serviceName: 'Service Name',
                        slots: 'Available Time Slots',
                        value: 'Match Word / Pattern',
                        unit: 'Time Unit'
                      };
                      return (
                        <div className="space-y-3">
                          {def?.shortDesc && (
                            <p className="text-[11px] text-[#7D7A72] bg-[#FAF9F6] border border-[#F0EFEA] rounded-xl px-3 py-2">
                              {def.shortDesc}
                            </p>
                          )}
                          {fields.map((fKey) => {
                            const isLong = ['text', 'prompt', 'question', 'afterReply', 'confirmText', 'note', 'alertText'].includes(fKey);
                            return (
                              <div key={fKey}>
                                <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">
                                  {labelMap[fKey] || fKey}
                                </label>
                                {isLong ? (
                                  <textarea
                                    rows={3}
                                    value={selectedStep.config?.[fKey] ?? ''}
                                    onChange={(e) => updateStepConfig(selectedStep.id, { [fKey]: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] focus:border-[#171614] focus:bg-white text-xs outline-none resize-none"
                                  />
                                ) : (
                                  <input
                                    type={fKey === 'url' ? 'url' : 'text'}
                                    value={selectedStep.config?.[fKey] ?? ''}
                                    onChange={(e) => updateStepConfig(selectedStep.id, { [fKey]: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] focus:border-[#171614] focus:bg-white text-xs outline-none"
                                  />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}

                    <div className="pt-2 border-t border-[#F0EFEA] flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => handleDeleteNode(selectedStep.id)}
                        className="text-xs text-red-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove node</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicateNode(selectedStep.id)}
                        className="text-xs text-[#66635B] hover:text-[#171614] cursor-pointer"
                      >
                        Duplicate
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* SEARCHABLE N8N NODE PICKER MODAL (opens cleanly whenever '+' is clicked!) */}
        <N8nNodePickerModal
          isOpen={Boolean(pickerPort)}
          connectLabel={pickerPort?.label || ''}
          isPro={isPro}
          onSelectType={(type) => addNodeToCanvas(type, null, pickerPort)}
          onClose={() => setPickerPort(null)}
        />

        {/* 150 TEMPLATES GALLERY MODAL (also accessible inside studio) */}
        <TemplatesGalleryModal
          isOpen={showTemplates}
          isPro={isPro}
          onUseTemplate={openFromGalleryTemplate}
          onClose={() => setShowTemplates(false)}
        />

        {/* PRO UPGRADE MODAL FOR AI REPLY */}
        {proModalPrompt && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-2xl bg-white border border-[#DEDCD4] shadow-2xl overflow-hidden">
              <div className="p-6 bg-[#171614] text-white space-y-2 relative">
                <button
                  type="button"
                  onClick={() => setProModalPrompt(false)}
                  className="absolute top-4 right-4 p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 text-[#25D366] text-[10.5px] font-mono font-bold">
                  <Crown className="w-3.5 h-3.5" />
                  <span>PRO PLAN FEATURE</span>
                </div>
                <h3 className="text-lg font-semibold">AI Auto-Reply requires Pro Plan</h3>
                <p className="text-xs text-white/70 leading-relaxed">
                  Free plan includes visual workflow nodes (Word Triggers, 1-2-3-4 List Menus, Support Tickets, Media, Catalog, Sheets &amp; Webhooks). Upgrade to Pro for Wapp AI Auto-Reply.
                </p>
              </div>
              <div className="p-5 space-y-3">
                <div className="space-y-2 text-xs text-[#55524B]">
                  <div className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#128C4A] shrink-0" />
                    <span><strong>AI Reply &amp; AI Summary Nodes</strong> in any visual flow</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#128C4A] shrink-0" />
                    <span><strong>Wapp AI</strong> trained on your FAQs, Modules &amp; Catalog</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#128C4A] shrink-0" />
                    <span><strong>Unlimited WhatsApp messages/day</strong> on your own device</span>
                  </div>
                </div>
                <div className="pt-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setProModalPrompt(false)}
                    className="flex-1 py-2.5 rounded-xl bg-[#FAF9F6] hover:bg-[#F0EFEA] border border-[#EAE8E1] text-xs font-medium text-[#171614] cursor-pointer"
                  >
                    Stick to Free Nodes
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProModalPrompt(false);
                      if (onOpenUpgrade) onOpenUpgrade('pro');
                    }}
                    className="flex-1 py-2.5 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] text-white text-xs font-semibold cursor-pointer"
                  >
                    Upgrade to Pro — ₹299/mo
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // VIEW A: WORKFLOWS LIST (CLEAN N8N DASHBOARD)
  // =========================================================================
  const filtered = automations.filter((a) => {
    if (statusFilter === 'active' && !a.enabled) return false;
    if (statusFilter === 'paused' && a.enabled) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (a.name || '').toLowerCase().includes(q) ||
      (a.replyText || '').toLowerCase().includes(q) ||
      (a.keywords || []).some((k) => k.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 flex-1 min-w-[240px]">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-3.5 h-3.5 text-[#9A968C] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search bot flows..."
              className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-white border border-[#EAE8E1] focus:border-[#171614] text-xs outline-none"
            />
          </div>

          <div className="hidden sm:flex items-center p-1 rounded-xl bg-white border border-[#EAE8E1] text-[11.5px]">
            {[
              { id: 'all', label: 'All' },
              { id: 'active', label: 'Active' },
              { id: 'paused', label: 'Paused' }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                  statusFilter === tab.id ? 'bg-[#171614] text-white' : 'text-[#66635B] hover:text-[#171614]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`hidden lg:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-[11px] font-medium ${
              isPro
                ? 'bg-[#EDF9F2] border-[#CBEFD9] text-[#128C4A]'
                : 'bg-white border-[#EAE8E1] text-[#66635B]'
            }`}
          >
            {isPro ? <Crown className="w-3.5 h-3.5" /> : <ListOrdered className="w-3.5 h-3.5 text-[#128C4A]" />}
            <span>{isPro ? `Pro · All ${BLOCK_LIBRARY.length} Nodes Unlocked` : `Free · ${BLOCK_LIBRARY.filter((b) => b.plan === 'free').length}+ Free Nodes`}</span>
          </span>

          <button
            type="button"
            onClick={() => setShowTemplates(true)}
            className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#EDF9F2] border border-[#EAE8E1] hover:border-[#CBEFD9] text-[#171614] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5 text-[#128C4A]" />
            <span>Templates ({ALL_TEMPLATES.length})</span>
          </button>

          <button
            type="button"
            onClick={() => openNewFlow('blank')}
            className="px-4 py-2.5 rounded-xl bg-[#171614] hover:bg-[#2B2A27] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Flow</span>
          </button>
        </div>
      </div>

      {/* 150 TEMPLATES GALLERY MODAL (100 Free + 50 Pro) */}
      <TemplatesGalleryModal
        isOpen={showTemplates}
        isPro={isPro}
        onUseTemplate={openFromGalleryTemplate}
        onClose={() => setShowTemplates(false)}
      />

      {/* Workflows Card Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
        {filtered.map((auto) => {
          const steps = Array.isArray(auto.steps) && auto.steps.length > 0 ? auto.steps : [{ id: 's1', type: 'reply', title: 'Send Text Reply' }];
          const hasAiNode = steps.some((s) => BLOCK_MAP[s.type]?.plan === 'pro');
          return (
            <div
              key={auto.id}
              onClick={() => openExistingFlow(auto)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openExistingFlow(auto);
                }
              }}
              className="group rounded-2xl bg-white border border-[#EAE8E1] hover:border-[#171614]/40 p-4 transition-all cursor-pointer flex flex-col justify-between gap-3.5 shadow-xs hover:shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${auto.enabled ? 'bg-[#25D366]' : 'bg-[#CFCBC0]'}`} />
                    <h4 className="text-[14.5px] font-semibold text-[#171614] truncate group-hover:text-[#128C4A] transition-colors">
                      {auto.name}
                    </h4>
                    {hasAiNode && (
                      <span className="px-1.5 py-0.2 rounded bg-[#171614] text-white text-[9px] font-mono font-bold shrink-0">
                        PRO AI
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#7D7A72] mt-1 line-clamp-1">
                    {auto.description || auto.replyText}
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

              <div className="flex items-center gap-1 flex-wrap px-2.5 py-2 rounded-xl bg-[#FAF9F6] border border-[#F0EFEA]">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-[#EAE8E1] text-[10.5px] font-medium text-[#171614]">
                  <MessageSquare className="w-3 h-3 text-[#128C4A]" />
                  {auto.triggerType === 'welcome'
                    ? 'First msg'
                    : auto.triggerType === 'any'
                      ? 'Any msg'
                      : (auto.keywords || [])[0] || 'Words'}
                </span>

                {steps.slice(0, 3).map((st) => {
                  const def = BLOCK_MAP[st.type] || BLOCK_MAP.reply;
                  const StIcon = def.icon;
                  return (
                    <React.Fragment key={st.id}>
                      <ChevronRight className="w-3 h-3 text-[#B5B1A6] shrink-0" />
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-[#EAE8E1] text-[10.5px] font-medium text-[#55524B]">
                        <StIcon className="w-3 h-3 text-[#128C4A]" />
                        <span className="truncate max-w-[90px]">{st.title || def.label}</span>
                      </span>
                    </React.Fragment>
                  );
                })}
                {steps.length > 3 && (
                  <span className="text-[10px] font-mono text-[#7D7A72] px-1">+{steps.length - 3}</span>
                )}
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#9A968C] pt-0.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="px-1.5 py-0.5 rounded bg-[#EDF9F2] text-[#128C4A] font-mono text-[9.5px] font-semibold">
                    {auto.channels === 'whatsapp' ? 'WA Only' : auto.channels === 'telegram' ? 'TG Only' : 'WA + TG'}
                  </span>
                  <span>
                    {steps.length} node{steps.length === 1 ? '' : 's'} · {auto.hitCount || 0} runs
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[#128C4A] font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                    Open canvas →
                  </span>
                  <button
                    type="button"
                    onClick={(e) => handleDeleteFromList(e, auto.id)}
                    className="p-1 text-[#9A968C] hover:text-red-600 rounded cursor-pointer"
                    title="Delete workflow"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}

        <button
          type="button"
          onClick={() => openNewFlow('blank')}
          className="rounded-2xl border-2 border-dashed border-[#D8D5CC] hover:border-[#128C4A] hover:bg-[#EDF9F2]/40 p-6 flex flex-col items-center justify-center gap-2 text-center transition-colors cursor-pointer min-h-[168px]"
        >
          <div className="w-10 h-10 rounded-xl bg-white border border-[#EAE8E1] flex items-center justify-center text-[#128C4A]">
            <Plus className="w-5 h-5" />
          </div>
          <div className="text-sm font-semibold text-[#171614]">Create New Visual Bot Flow</div>
          <div className="text-xs text-[#7D7A72]">
            {BLOCK_LIBRARY.length} actions for CRM, Meta buttons, stores, tickets, bookings, sheets &amp; AI
          </div>
        </button>
      </div>

      {/* PRO UPGRADE MODAL FROM STARTER TEMPLATES */}
      {proModalPrompt && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-[#DEDCD4] shadow-2xl overflow-hidden">
            <div className="p-6 bg-[#171614] text-white space-y-2 relative">
              <button
                type="button"
                onClick={() => setProModalPrompt(false)}
                className="absolute top-4 right-4 p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 text-[#25D366] text-[10.5px] font-mono font-bold">
                <Crown className="w-3.5 h-3.5" />
                <span>PRO PLAN FEATURE</span>
              </div>
              <h3 className="text-lg font-semibold">AI Auto-Reply requires Pro Plan</h3>
              <p className="text-xs text-white/70 leading-relaxed">
                Free plan includes visual workflow nodes (Word Triggers, 1-2-3-4 List Menus, Tickets, Media, Catalog, Sheets &amp; Webhooks). Upgrade to Pro to unlock Wapp AI Reply nodes.
              </p>
            </div>
            <div className="p-5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setProModalPrompt(false)}
                className="flex-1 py-2.5 rounded-xl bg-[#FAF9F6] hover:bg-[#F0EFEA] border border-[#EAE8E1] text-xs font-medium text-[#171614] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setProModalPrompt(false);
                  if (onOpenUpgrade) onOpenUpgrade('pro');
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] text-white text-xs font-semibold cursor-pointer"
              >
                Upgrade to Pro — ₹299/mo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
