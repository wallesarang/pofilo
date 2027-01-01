import { api } from '../api';

const makeId = (prefix) => `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;

export function safeHttpUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  try {
    const u = new URL(s);
    if (u.protocol === 'https:' || u.protocol === 'http:') {
      return u.toString();
    }
  } catch { }
  return '';
}

export function getDefaultWorkspace() {
  return {
    synced: false,
    profile: {
      businessName: 'My Business',
      businessType: 'Retail & D2C',
      welcomeEnabled: true,
      welcomeMessage: 'Hi! Thanks for messaging us. Reply with a product name or type PRICE to see our catalog.',
      dailySafeCap: 200,
      updatedAt: new Date().toISOString()
    },
    automations: [
      {
        id: 'auto_welcome_starter',
        name: 'Welcome Greeting',
        triggerType: 'welcome',
        keywords: [],
        matchMode: 'contains',
        replyText: 'Welcome! Thanks for reaching out. Tell us what you are looking for and our team will help right away.',
        enabled: true,
        hitCount: 0,
        createdAt: new Date().toISOString()
      },
      {
        id: 'auto_price_starter',
        name: 'Price & Catalog Reply',
        triggerType: 'keyword',
        keywords: ['price', 'catalog', 'menu', 'rate'],
        matchMode: 'contains',
        replyText: 'Here are our top picks today. Reply with the item name to place an order or ask a question.',
        enabled: true,
        hitCount: 0,
        createdAt: new Date().toISOString()
      }
    ],
    crm: {
      products: [],
      contacts: []
    },
    broadcasts: [],
    team: [],
    communities: []
  };
}

function storageKey(userId) {
  return `wh_workspace_v1_${String(userId || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_')}`;
}

export function loadLocalWorkspace(userId) {
  try {
    const raw = localStorage.getItem(storageKey(userId));
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...getDefaultWorkspace(), ...parsed, synced: false };
    }
  } catch { }
  const fresh = getDefaultWorkspace(userId);
  saveLocalWorkspace(userId, fresh);
  return fresh;
}

export function saveLocalWorkspace(userId, ws) {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(ws));
  } catch { }
}

async function tryApiJson(path, options = {}) {
  try {
    const res = await api(path, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      }
    });
    if (res.status === 404 || res.status === 405) {
      return { unsupported: true };
    }
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  } catch (err) {
    return { networkError: true, error: err?.message || 'Network error' };
  }
}

function graphBackupKey(userId, autoId) {
  const u = String(userId || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_');
  const a = String(autoId || '').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `wh_n8n_graph_backup_v2_${u}_${a}`;
}

function saveGraphBackup(userId, auto) {
  if (!auto?.id) return;
  try {
    const payload = {
      triggerPos: auto.triggerPos || null,
      edges: Array.isArray(auto.edges) ? auto.edges : null,
      description: auto.description || '',
      triggerType: auto.triggerType || 'keyword',
      steps: Array.isArray(auto.steps) ? auto.steps : null,
      savedAt: Date.now()
    };
    localStorage.setItem(graphBackupKey(userId, auto.id), JSON.stringify(payload));
  } catch { }
}

function loadGraphBackup(userId, autoId) {
  if (!autoId) return null;
  try {
    const raw = localStorage.getItem(graphBackupKey(userId, autoId));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function clearGraphBackup(userId, autoId) {
  if (!autoId) return;
  try {
    localStorage.removeItem(graphBackupKey(userId, autoId));
  } catch { }
}

// Mirror n8n graph layout (triggerPos, edges, step.pos, description) inside step.config
// so even servers without top-level graph struct fields persist 100% of positions & wires verbatim.
function embedGraphInPayload(item) {
  const steps = Array.isArray(item.steps)
    ? item.steps.map((s, idx) => {
        const cfg = { ...(s.config || {}) };
        if (s.pos && typeof s.pos.x === 'number' && typeof s.pos.y === 'number') {
          cfg._pos = { x: s.pos.x, y: s.pos.y };
        }
        if (idx === 0) {
          cfg._graph = {
            triggerPos: item.triggerPos || { x: 64, y: 144 },
            edges: Array.isArray(item.edges) ? item.edges : [],
            description: item.description || '',
            triggerType: item.triggerType || 'keyword'
          };
        } else {
          delete cfg._graph;
        }
        return { ...s, config: cfg };
      })
    : [];

  return {
    ...item,
    steps
  };
}

export function hydrateAutomationGraph(userId, serverAuto, fallbackSource = null) {
  if (!serverAuto) return serverAuto;
  const backup = loadGraphBackup(userId, serverAuto.id);

  // Locate embedded _graph metadata from any step's config
  const rawSteps = Array.isArray(serverAuto.steps) ? serverAuto.steps : [];
  let embeddedGraph = null;
  for (const s of rawSteps) {
    if (s?.config?._graph && typeof s.config._graph === 'object') {
      embeddedGraph = s.config._graph;
      break;
    }
  }

  // If an older server truncated steps (e.g. >15), prefer the fuller local/sent steps list
  let mergedSteps = rawSteps;
  if (
    Array.isArray(fallbackSource?.steps) &&
    fallbackSource.steps.length > rawSteps.length
  ) {
    mergedSteps = fallbackSource.steps;
  } else if (
    Array.isArray(backup?.steps) &&
    backup.steps.length > rawSteps.length &&
    rawSteps.length === 15
  ) {
    mergedSteps = backup.steps;
  }

  const backupPosById = {};
  (backup?.steps || []).forEach((s) => {
    if (s?.id && s?.pos && typeof s.pos.x === 'number') {
      backupPosById[s.id] = s.pos;
    }
  });
  const fallbackPosById = {};
  (fallbackSource?.steps || []).forEach((s) => {
    if (s?.id && s?.pos && typeof s.pos.x === 'number') {
      fallbackPosById[s.id] = s.pos;
    }
  });

  const hydratedSteps = mergedSteps.map((s) => {
    const pos =
      (s?.pos && typeof s.pos.x === 'number' ? s.pos : null) ||
      (s?.config?._pos && typeof s.config._pos.x === 'number' ? s.config._pos : null) ||
      fallbackPosById[s?.id] ||
      backupPosById[s?.id] ||
      undefined;
    return pos ? { ...s, pos } : s;
  });

  const triggerPos =
    (serverAuto.triggerPos && typeof serverAuto.triggerPos.x === 'number' ? serverAuto.triggerPos : null) ||
    (embeddedGraph?.triggerPos && typeof embeddedGraph.triggerPos.x === 'number' ? embeddedGraph.triggerPos : null) ||
    (fallbackSource?.triggerPos && typeof fallbackSource.triggerPos.x === 'number' ? fallbackSource.triggerPos : null) ||
    (backup?.triggerPos && typeof backup.triggerPos.x === 'number' ? backup.triggerPos : null) ||
    undefined;

  const edges =
    (Array.isArray(serverAuto.edges) && serverAuto.edges.length > 0 ? serverAuto.edges : null) ||
    (Array.isArray(embeddedGraph?.edges) ? embeddedGraph.edges : null) ||
    (Array.isArray(fallbackSource?.edges) ? fallbackSource.edges : null) ||
    (Array.isArray(backup?.edges) ? backup.edges : null) ||
    undefined;

  const description =
    serverAuto.description ||
    embeddedGraph?.description ||
    fallbackSource?.description ||
    backup?.description ||
    '';

  const triggerType =
    embeddedGraph?.triggerType === 'any' || fallbackSource?.triggerType === 'any'
      ? 'any'
      : serverAuto.triggerType || embeddedGraph?.triggerType || 'keyword';

  const hydrated = {
    ...serverAuto,
    triggerType,
    description,
    steps: hydratedSteps,
    ...(triggerPos ? { triggerPos } : {}),
    ...(edges !== undefined ? { edges } : {})
  };

  if (edges !== undefined || triggerPos) {
    saveGraphBackup(userId, hydrated);
  }
  return hydrated;
}

export async function fetchWorkspaceOverview(userId) {
  const res = await tryApiJson('/api/workspace/overview');
  if (res.ok && res.data?.success && res.data?.workspace) {
    const rawAutos = Array.isArray(res.data.workspace.automations)
      ? res.data.workspace.automations
      : [];
    const hydratedAutos = rawAutos.map((a) => hydrateAutomationGraph(userId, a));
    const merged = {
      ...getDefaultWorkspace(),
      ...res.data.workspace,
      automations: hydratedAutos,
      synced: true
    };
    saveLocalWorkspace(userId, merged);
    return merged;
  }
  return loadLocalWorkspace(userId);
}

export async function sendWorkspaceMessage({ userId, phone, message, name = '' }) {
  const res = await tryApiJson('/api/workspace/send', {
    method: 'POST',
    body: JSON.stringify({ phone, message, name })
  });
  if (res.ok && res.data?.success) {
    return { success: true, data: res.data, via: 'workspace' };
  }
  return {
    success: false,
    code: res.data?.code,
    error: res.data?.error || 'Connect your Personal WhatsApp or WhatsApp Business first.'
  };
}

export async function saveWorkspaceProfile(userId, currentWs, profile) {
  const updated = { ...profile, updatedAt: new Date().toISOString() };
  const res = await tryApiJson('/api/workspace/profile', {
    method: 'PUT',
    body: JSON.stringify(updated)
  });
  const nextProfile = res.ok && res.data?.profile ? res.data.profile : updated;
  const nextWs = { ...currentWs, profile: nextProfile, synced: Boolean(res.ok) };
  saveLocalWorkspace(userId, nextWs);
  return nextWs;
}

export async function upsertWorkspaceAutomation(userId, currentWs, item) {
  const isEdit = Boolean(item.id);
  const path = isEdit ? `/api/workspace/automations/${encodeURIComponent(item.id)}` : '/api/workspace/automations';
  const payload = embedGraphInPayload(item);
  const res = await tryApiJson(path, {
    method: isEdit ? 'PUT' : 'POST',
    body: JSON.stringify(payload)
  });
  const rawSaved = res.ok && res.data?.automation
    ? res.data.automation
    : {
      ...payload,
      id: item.id || makeId('auto'),
      hitCount: item.hitCount || 0,
      createdAt: item.createdAt || new Date().toISOString()
    };
  const saved = hydrateAutomationGraph(userId, rawSaved, item);
  saveGraphBackup(userId, saved);
  const exists = currentWs.automations.some((a) => a.id === saved.id);
  const list = exists
    ? currentWs.automations.map((a) => (a.id === saved.id ? saved : a))
    : [saved, ...currentWs.automations];
  const nextWs = { ...currentWs, automations: list, synced: Boolean(res.ok || currentWs.synced) };
  saveLocalWorkspace(userId, nextWs);
  return nextWs;
}

export async function deleteWorkspaceAutomation(userId, currentWs, id) {
  await tryApiJson(`/api/workspace/automations/${encodeURIComponent(id)}`, { method: 'DELETE' });
  clearGraphBackup(userId, id);
  const nextWs = {
    ...currentWs,
    automations: currentWs.automations.filter((a) => a.id !== id)
  };
  saveLocalWorkspace(userId, nextWs);
  return nextWs;
}

export async function saveWorkspaceProduct(userId, currentWs, prod) {
  const res = await tryApiJson('/api/workspace/crm/products', {
    method: 'POST',
    body: JSON.stringify(prod)
  });
  const saved = res.ok && res.data?.product
    ? res.data.product
    : { ...prod, id: prod.id || makeId('prod'), createdAt: prod.createdAt || new Date().toISOString() };
  const exists = currentWs.crm.products.some((p) => p.id === saved.id);
  const products = exists
    ? currentWs.crm.products.map((p) => (p.id === saved.id ? saved : p))
    : [saved, ...currentWs.crm.products];
  const nextWs = { ...currentWs, crm: { ...currentWs.crm, products } };
  saveLocalWorkspace(userId, nextWs);
  return nextWs;
}

export async function deleteWorkspaceProduct(userId, currentWs, id) {
  await tryApiJson(`/api/workspace/crm/products/${encodeURIComponent(id)}`, { method: 'DELETE' });
  const nextWs = {
    ...currentWs,
    crm: {
      ...currentWs.crm,
      products: currentWs.crm.products.filter((p) => p.id !== id)
    }
  };
  saveLocalWorkspace(userId, nextWs);
  return nextWs;
}

export async function upsertWorkspaceContact(userId, currentWs, contact) {
  const res = await tryApiJson('/api/workspace/crm/contacts', {
    method: 'POST',
    body: JSON.stringify(contact)
  });
  const saved = res.ok && res.data?.contact
    ? res.data.contact
    : {
      ...contact,
      id: contact.id || makeId('ct'),
      tag: contact.tag || 'Lead',
      optedIn: contact.optedIn !== false,
      unsubscribed: Boolean(contact.unsubscribed),
      lastAt: contact.lastAt || new Date().toISOString(),
      messages: contact.messages || []
    };
  const exists = currentWs.crm.contacts.some((c) => c.id === saved.id || c.phone === saved.phone);
  const contacts = exists
    ? currentWs.crm.contacts.map((c) => (c.id === saved.id || c.phone === saved.phone ? { ...c, ...saved } : c))
    : [saved, ...currentWs.crm.contacts];
  const nextWs = { ...currentWs, crm: { ...currentWs.crm, contacts } };
  saveLocalWorkspace(userId, nextWs);
  return { workspace: nextWs, contact: saved };
}

export async function deleteWorkspaceContact(userId, currentWs, id) {
  await tryApiJson(`/api/workspace/crm/contacts/${encodeURIComponent(id)}`, { method: 'DELETE' });
  const nextWs = {
    ...currentWs,
    crm: {
      ...currentWs.crm,
      contacts: currentWs.crm.contacts.filter((c) => c.id !== id)
    }
  };
  saveLocalWorkspace(userId, nextWs);
  return nextWs;
}

export async function sendCrmReply(userId, currentWs, contact, message) {
  const res = await tryApiJson('/api/workspace/crm/reply', {
    method: 'POST',
    body: JSON.stringify({
      phone: contact.phone,
      chatJid: contact.chatJid || '',
      name: contact.name,
      message
    })
  });
  const delivered = Boolean(res.ok && res.data?.success);
  if (!delivered) {
    return {
      success: false,
      code: res.data?.code,
      error: res.data?.error || 'Connect your Personal WhatsApp or WhatsApp Business to send CRM replies.',
      workspace: currentWs
    };
  }

  const now = new Date().toISOString();
  const updatedContact = res.data?.contact || {
    ...contact,
    lastMessage: message,
    lastAt: now,
    messages: [
      ...(contact.messages || []),
      { id: makeId('msg'), direction: 'out', text: message, timestamp: now }
    ]
  };
  const contacts = [
    updatedContact,
    ...currentWs.crm.contacts.filter((c) => c.id !== updatedContact.id && c.phone !== updatedContact.phone)
  ];
  const nextWs = { ...currentWs, crm: { ...currentWs.crm, contacts } };
  saveLocalWorkspace(userId, nextWs);
  return { success: true, workspace: nextWs, contact: updatedContact };
}

export async function createWorkspaceBroadcast(userId, currentWs, payload) {
  const res = await tryApiJson('/api/workspace/broadcasts', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  if ((payload.sendNow && !res.data?.broadcast) || (!res.ok && !res.unsupported && !res.networkError)) {
    return {
      ok: false,
      error: res.data?.error || 'Connect your Personal WhatsApp or WhatsApp Business to send broadcasts.',
      workspace: currentWs
    };
  }
  const eligible = currentWs.crm.contacts.filter((c) => {
    if (!c.optedIn || c.unsubscribed) return false;
    if (payload.audienceTag && payload.audienceTag !== 'all') {
      return (c.tag || '').toLowerCase() === payload.audienceTag.toLowerCase();
    }
    return true;
  });
  const capped = eligible.slice(0, payload.dailyLimit || 100);
  const textWithStop = payload.includeStopFooter && !/stop/i.test(payload.message)
    ? `${payload.message.trim()}\n\nReply STOP to unsubscribe.`
    : payload.message.trim();

  const saved = res.ok && res.data?.broadcast
    ? res.data.broadcast
    : {
      id: makeId('bc'),
      name: payload.name || `Broadcast ${new Date().toLocaleDateString()}`,
      message: textWithStop,
      audienceTag: payload.audienceTag || 'all',
      includeStopFooter: Boolean(payload.includeStopFooter),
      dailyLimit: payload.dailyLimit || 100,
      totalRecipients: capped.length,
      sentCount: payload.sendNow ? capped.length : 0,
      failedCount: 0,
      status: payload.sendNow ? (capped.length > 0 ? 'queued' : 'draft') : 'draft',
      createdAt: new Date().toISOString(),
      sentAt: payload.sendNow ? new Date().toISOString() : ''
    };

  const nextWs = { ...currentWs, broadcasts: [saved, ...currentWs.broadcasts] };
  saveLocalWorkspace(userId, nextWs);
  return { workspace: nextWs, broadcast: saved, synced: Boolean(res.ok) };
}

export async function deleteWorkspaceBroadcast(userId, currentWs, id) {
  await tryApiJson(`/api/workspace/broadcasts/${encodeURIComponent(id)}`, { method: 'DELETE' });
  const nextWs = { ...currentWs, broadcasts: currentWs.broadcasts.filter((b) => b.id !== id) };
  saveLocalWorkspace(userId, nextWs);
  return nextWs;
}

export async function saveWorkspaceTeamMember(userId, currentWs, member) {
  const res = await tryApiJson('/api/workspace/team', {
    method: 'POST',
    body: JSON.stringify(member)
  });
  if (!res.ok && !res.unsupported && !res.networkError) {
    return { ok: false, error: res.data?.error || 'Could not save team member.', workspace: currentWs };
  }
  const saved = res.ok && res.data?.member
    ? res.data.member
    : {
      ...member,
      id: member.id || makeId('tm'),
      active: member.active !== false,
      addedAt: member.addedAt || new Date().toISOString()
    };
  const exists = currentWs.team.some((t) => t.id === saved.id);
  const team = exists
    ? currentWs.team.map((t) => (t.id === saved.id ? saved : t))
    : [saved, ...currentWs.team];
  const nextWs = { ...currentWs, team };
  saveLocalWorkspace(userId, nextWs);
  return { ok: true, workspace: nextWs, member: saved };
}

export async function deleteWorkspaceTeamMember(userId, currentWs, id) {
  await tryApiJson(`/api/workspace/team/${encodeURIComponent(id)}`, { method: 'DELETE' });
  const nextWs = { ...currentWs, team: currentWs.team.filter((t) => t.id !== id) };
  saveLocalWorkspace(userId, nextWs);
  return nextWs;
}

export async function saveWorkspaceCommunity(userId, currentWs, comm) {
  const res = await tryApiJson('/api/workspace/community', {
    method: 'POST',
    body: JSON.stringify(comm)
  });
  if (!res.ok && !res.unsupported && !res.networkError) {
    return { ok: false, error: res.data?.error || 'Could not create community.', workspace: currentWs };
  }
  const genId = comm.id || makeId('com');
  const saved = res.ok && res.data?.community
    ? res.data.community
    : {
      ...comm,
      id: genId,
      inviteLink: comm.inviteLink?.trim() || '',
      memberCount: Number(comm.memberCount) || 1,
      updates: comm.updates || [],
      createdAt: comm.createdAt || new Date().toISOString()
    };
  const exists = currentWs.communities.some((c) => c.id === saved.id);
  const communities = exists
    ? currentWs.communities.map((c) => (c.id === saved.id ? saved : c))
    : [saved, ...currentWs.communities];
  const nextWs = { ...currentWs, communities };
  saveLocalWorkspace(userId, nextWs);
  return { ok: true, workspace: nextWs, community: saved, warning: res.data?.warning || '' };
}

export async function fetchWhatsAppGroups() {
  const res = await tryApiJson('/api/workspace/whatsapp/groups');
  if (res.ok && res.data?.success) {
    return { success: true, groups: res.data.groups || [] };
  }
  return { success: false, groups: [], error: res.data?.error || '' };
}

export async function postCommunityUpdate(userId, currentWs, community, text) {
  const res = await tryApiJson(`/api/workspace/community/${encodeURIComponent(community.id)}/announce`, {
    method: 'POST',
    body: JSON.stringify({ text, groupJid: community.groupJid || '' })
  });
  if (!res.ok || !res.data?.community) {
    throw new Error(res.data?.error || 'Could not confirm the community update.');
  }
  const updated = res.data.community;
  const nextWs = {
    ...currentWs,
    communities: currentWs.communities.map((c) => (c.id === updated.id ? updated : c))
  };
  saveLocalWorkspace(userId, nextWs);
  return nextWs;
}

export async function deleteWorkspaceCommunity(userId, currentWs, id) {
  await tryApiJson(`/api/workspace/community/${encodeURIComponent(id)}`, { method: 'DELETE' });
  const nextWs = { ...currentWs, communities: currentWs.communities.filter((c) => c.id !== id) };
  saveLocalWorkspace(userId, nextWs);
  return nextWs;
}

export async function fetchWorkspaceAI() {
  const res = await tryApiJson('/api/workspace/ai');
  if (res.ok && res.data?.success && res.data?.ai) {
    return { success: true, ai: res.data.ai };
  }
  return { success: false, error: res.data?.error || 'Could not load AI settings.' };
}

export async function saveWorkspaceAI(payload) {
  const res = await tryApiJson('/api/workspace/ai', {
    method: 'PUT',
    body: JSON.stringify(payload)
  });
  if (res.ok && res.data?.success && res.data?.ai) {
    return { success: true, ai: res.data.ai };
  }
  return { success: false, error: res.data?.error || 'Could not save AI settings.' };
}

export async function testWorkspaceAI(message, extraPrompt = '') {
  const res = await tryApiJson('/api/workspace/ai/test', {
    method: 'POST',
    body: JSON.stringify({ message, extraPrompt })
  });
  if (res.ok && res.data?.success && res.data?.result) {
    return { success: true, result: res.data.result };
  }
  return { success: false, error: res.data?.error || 'AI test failed.' };
}

export async function fetchWorkspaceConnectors() {
  const res = await tryApiJson('/api/workspace/connectors');
  if (res.ok && res.data?.success && res.data?.connectors) {
    return {
      success: true,
      connectors: res.data.connectors,
      googleOAuthConfigured: Boolean(res.data.googleOAuthConfigured),
      googleRedirectUri: res.data.googleRedirectUri || ''
    };
  }
  return { success: false, error: res.data?.error || 'Could not load connectors.' };
}

export async function getGoogleSheetsAuthUrl() {
  const q = encodeURIComponent(window.location.origin);
  const res = await tryApiJson(`/api/workspace/connectors/google/auth-url?returnOrigin=${q}`);
  if (res.ok && res.data?.success && res.data?.authUrl) {
    return { success: true, authUrl: res.data.authUrl };
  }
  return {
    success: false,
    configured: res.data?.configured,
    redirectUri: res.data?.redirectUri || '',
    error: res.data?.error || 'Could not start Google sign-in.'
  };
}

export async function createOrganizedGoogleSheet(title = '') {
  const res = await tryApiJson('/api/workspace/connectors/google/create-sheet', {
    method: 'POST',
    body: JSON.stringify({ title })
  });
  if (res.ok && res.data?.success && res.data?.connectors) {
    return {
      success: true,
      connectors: res.data.connectors,
      spreadsheetUrl: res.data.spreadsheetUrl || ''
    };
  }
  return { success: false, error: res.data?.error || 'Could not create Google Sheet.' };
}

export async function disconnectGoogleSheets() {
  const res = await tryApiJson('/api/workspace/connectors/google/disconnect', {
    method: 'POST',
    body: JSON.stringify({})
  });
  if (res.ok && res.data?.success && res.data?.connectors) {
    return { success: true, connectors: res.data.connectors };
  }
  return { success: false, error: res.data?.error || 'Could not disconnect Google account.' };
}

export async function saveWorkspaceConnectors(payload) {
  const res = await tryApiJson('/api/workspace/connectors', {
    method: 'PUT',
    body: JSON.stringify(payload)
  });
  if (res.ok && res.data?.success && res.data?.connectors) {
    return { success: true, connectors: res.data.connectors };
  }
  return { success: false, error: res.data?.error || 'Could not save connectors.' };
}

export async function testGoogleSheetConnector() {
  const res = await tryApiJson('/api/workspace/connectors/sheet/test', {
    method: 'POST',
    body: JSON.stringify({})
  });
  if (res.ok && res.data?.success) {
    return { success: true, connectors: res.data.connectors };
  }
  return { success: false, error: res.data?.error || 'Google Sheet test failed.' };
}

export async function fetchWorkspaceInstagram() {
  const res = await tryApiJson('/api/workspace/instagram');
  if (res.ok && res.data?.success && res.data?.instagram) {
    return {
      success: true,
      instagram: res.data.instagram,
      metaConfigured: Boolean(res.data.metaConfigured),
      metaAppId: res.data.metaAppId || '',
      metaConfigId: res.data.metaConfigId || '',
      metaRedirectUri: res.data.metaRedirectUri || '',
      webhookCallbackUrl: res.data.webhookCallbackUrl || '',
      dataDeletionUrl: res.data.dataDeletionUrl || '',
      webhookVerifyConfigured: Boolean(res.data.webhookVerifyConfigured)
    };
  }
  return { success: false, error: res.data?.error || 'Could not load Instagram settings.' };
}

export async function getInstagramAuthUrl() {
  const q = encodeURIComponent(window.location.origin);
  const res = await tryApiJson(`/api/workspace/instagram/auth-url?returnOrigin=${q}`);
  if (res.ok && res.data?.success && res.data?.authUrl) {
    return { success: true, authUrl: res.data.authUrl };
  }
  return { success: false, error: res.data?.error || 'Could not start Instagram login.' };
}

export async function connectInstagramToken(accessToken, igAccountId = '') {
  const res = await tryApiJson('/api/workspace/instagram/connect-token', {
    method: 'POST',
    body: JSON.stringify({ accessToken, igAccountId })
  });
  if (res.ok && res.data?.success && res.data?.instagram) {
    return { success: true, instagram: res.data.instagram };
  }
  return { success: false, error: res.data?.error || 'Could not verify Instagram token.' };
}

export async function disconnectInstagramAccount(deleteAllData = true) {
  const res = await tryApiJson('/api/workspace/instagram/disconnect', {
    method: 'POST',
    body: JSON.stringify({ deleteAllData })
  });
  if (res.ok && res.data?.success && res.data?.instagram) {
    return { success: true, instagram: res.data.instagram };
  }
  return { success: false, error: res.data?.error || 'Could not disconnect Instagram.' };
}

export async function fetchInstagramMediaList() {
  const res = await tryApiJson('/api/workspace/instagram/media');
  if (res.ok && res.data?.success) {
    return { success: true, media: res.data.media || [] };
  }
  return { success: false, error: res.data?.error || 'Could not load Instagram posts & reels.' };
}

export async function saveInstagramRule(rule) {
  const isEdit = Boolean(rule.id);
  const path = isEdit
    ? `/api/workspace/instagram/rules/${encodeURIComponent(rule.id)}`
    : '/api/workspace/instagram/rules';
  const res = await tryApiJson(path, {
    method: isEdit ? 'PUT' : 'POST',
    body: JSON.stringify(rule)
  });
  if (res.ok && res.data?.success && res.data?.instagram) {
    return { success: true, rule: res.data.rule, instagram: res.data.instagram };
  }
  return { success: false, error: res.data?.error || 'Could not save Instagram rule.' };
}

export async function deleteInstagramRule(id) {
  const res = await tryApiJson(`/api/workspace/instagram/rules/${encodeURIComponent(id)}`, {
    method: 'DELETE'
  });
  if (res.ok && res.data?.success && res.data?.instagram) {
    return { success: true, instagram: res.data.instagram };
  }
  return { success: false, error: res.data?.error || 'Could not delete rule.' };
}

export async function fetchWorkspaceTelegram() {
  const res = await tryApiJson('/api/workspace/telegram');
  if (res.ok && res.data?.success && res.data?.telegram) {
    return { success: true, telegram: res.data.telegram };
  }
  return { success: false, error: res.data?.error || 'Could not load Telegram settings.' };
}

export async function connectTelegramBot(botToken) {
  const res = await tryApiJson('/api/workspace/telegram/bot/connect', {
    method: 'POST',
    body: JSON.stringify({ botToken })
  });
  if (res.ok && res.data?.success && res.data?.telegram) {
    return { success: true, telegram: res.data.telegram };
  }
  return { success: false, error: res.data?.error || 'Could not connect Telegram bot.' };
}

export async function disconnectTelegramBot() {
  const res = await tryApiJson('/api/workspace/telegram/bot/disconnect', {
    method: 'POST',
    body: JSON.stringify({})
  });
  if (res.ok && res.data?.success && res.data?.telegram) {
    return { success: true, telegram: res.data.telegram };
  }
  return { success: false, error: res.data?.error || 'Could not disconnect Telegram bot.' };
}

export async function saveTelegramSettings(payload) {
  const res = await tryApiJson('/api/workspace/telegram/settings', {
    method: 'PUT',
    body: JSON.stringify(payload)
  });
  if (res.ok && res.data?.success && res.data?.telegram) {
    return { success: true, telegram: res.data.telegram };
  }
  return { success: false, error: res.data?.error || 'Could not save Telegram settings.' };
}

export async function saveTelegramRule(rule) {
  const isEdit = Boolean(rule.id);
  const path = isEdit
    ? `/api/workspace/telegram/rules/${encodeURIComponent(rule.id)}`
    : '/api/workspace/telegram/rules';
  const res = await tryApiJson(path, {
    method: isEdit ? 'PUT' : 'POST',
    body: JSON.stringify(rule)
  });
  if (res.ok && res.data?.success && res.data?.telegram) {
    return { success: true, rule: res.data.rule, telegram: res.data.telegram };
  }
  return { success: false, error: res.data?.error || 'Could not save Telegram rule.' };
}

export async function deleteTelegramRule(id) {
  const res = await tryApiJson(`/api/workspace/telegram/rules/${encodeURIComponent(id)}`, {
    method: 'DELETE'
  });
  if (res.ok && res.data?.success && res.data?.telegram) {
    return { success: true, telegram: res.data.telegram };
  }
  return { success: false, error: res.data?.error || 'Could not delete rule.' };
}

export async function sendTelegramBroadcast(payload) {
  const res = await tryApiJson('/api/workspace/telegram/broadcast', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  if (res.ok && res.data?.success) {
    return {
      success: true,
      sent: res.data.sent || 0,
      failed: res.data.failed || 0,
      telegram: res.data.telegram
    };
  }
  return { success: false, error: res.data?.error || 'Could not send Telegram broadcast.' };
}

export async function runWorkspaceCopilot(message, history = []) {
  const res = await tryApiJson('/api/workspace/ai/copilot', {
    method: 'POST',
    body: JSON.stringify({ message, history })
  });
  if (res.ok && res.data?.success && res.data?.copilot) {
    return { success: true, copilot: res.data.copilot };
  }
  return { success: false, error: res.data?.error || 'Could not reach Whape AI Builder.' };
}

export async function fetchWorkspaceRecords() {
  const res = await tryApiJson('/api/workspace/records');
  if (res.ok && res.data?.success) {
    return { success: true, collections: res.data.collections || {} };
  }
  return { success: false, collections: {}, error: res.data?.error || 'Could not load records.' };
}

export async function deleteWorkspaceRecord(collection, id) {
  const res = await tryApiJson(`/api/workspace/records/${encodeURIComponent(collection)}/${encodeURIComponent(id)}`, {
    method: 'DELETE'
  });
  return { success: Boolean(res.ok && res.data?.success) };
}

export async function fetchWorkspaceAIBilling() {
  const res = await tryApiJson('/api/workspace/billing/ai');
  if (res.ok && res.data?.success && res.data?.billing) {
    return { success: true, billing: res.data.billing };
  }
  return { success: false, billing: null };
}

export async function fetchWorkspaceAIMemory() {
  const res = await tryApiJson('/api/workspace/ai/memory');
  if (res.ok && res.data?.success && res.data?.memory) {
    return { success: true, memory: res.data.memory };
  }
  return { success: false, memory: null };
}

export async function clearWorkspaceAIMemory() {
  const res = await tryApiJson('/api/workspace/ai/memory', { method: 'DELETE' });
  if (res.ok && res.data?.success && res.data?.memory) {
    return { success: true, memory: res.data.memory };
  }
  return { success: false, memory: null };
}

// ---------------- META VERIFIED WHATSAPP CLOUD API ----------------

export async function fetchMetaCloudConfig() {
  const res = await tryApiJson('/api/workspace/meta-cloud');
  if (res.ok && res.data?.success && res.data?.metaCloud) {
    return { success: true, metaCloud: res.data.metaCloud, logs: res.data.logs || [] };
  }
  return { success: false, logs: [], error: res.data?.error || 'Could not load Meta Cloud API settings.' };
}

export async function clearMetaCloudLogs() {
  const res = await tryApiJson('/api/workspace/meta-cloud/logs', { method: 'DELETE' });
  return { success: Boolean(res.ok && res.data?.success) };
}

export async function connectMetaCloud(payload) {
  const res = await tryApiJson('/api/workspace/meta-cloud/connect', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  if (res.ok && res.data?.success && res.data?.metaCloud) {
    return { success: true, metaCloud: res.data.metaCloud };
  }
  return { success: false, error: res.data?.error || 'Could not verify Meta Cloud API credentials.' };
}

export async function disconnectMetaCloud() {
  const res = await tryApiJson('/api/workspace/meta-cloud/disconnect', {
    method: 'POST',
    body: JSON.stringify({})
  });
  if (res.ok && res.data?.success && res.data?.metaCloud) {
    return { success: true, metaCloud: res.data.metaCloud };
  }
  return { success: false, error: res.data?.error || 'Could not disconnect Meta Cloud API.' };
}

export async function sendMetaCloudTest(payload) {
  const res = await tryApiJson('/api/workspace/meta-cloud/test', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  if (res.ok && res.data?.success) {
    return { success: true, messageId: res.data.messageId, recipient: res.data.recipient };
  }
  return { success: false, error: res.data?.error || 'Meta Cloud test send failed.' };
}

// ---------------- MERCHANT RAZORPAY AUTOMATION PAYMENTS ----------------

export async function fetchMerchantRazorpay() {
  const res = await tryApiJson('/api/workspace/payments/razorpay');
  if (res.ok && res.data?.success) {
    return { success: true, razorpay: res.data.razorpay, orders: res.data.orders || [] };
  }
  return { success: false, razorpay: null, orders: [], error: res.data?.error || 'Could not load Razorpay credentials.' };
}

export async function connectMerchantRazorpay(payload) {
  const res = await tryApiJson('/api/workspace/payments/razorpay/connect', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  if (res.ok && res.data?.success) {
    return { success: true, razorpay: res.data.razorpay };
  }
  return { success: false, error: res.data?.error || 'Could not verify Razorpay credentials.' };
}

export async function disconnectMerchantRazorpay() {
  const res = await tryApiJson('/api/workspace/payments/razorpay/disconnect', {
    method: 'POST',
    body: JSON.stringify({})
  });
  if (res.ok && res.data?.success) {
    return { success: true, razorpay: res.data.razorpay };
  }
  return { success: false, error: res.data?.error || 'Could not disconnect Razorpay.' };
}

// ---------------- PRO-ONLY CLIENT MEDIA UPLOAD (JPEG <= 1 MB ON VPS) ----------------

export async function uploadWorkspaceImage({ dataUrl, fileName = 'image.jpg', syncToSheet = true, context = '' }) {
  const res = await tryApiJson('/api/workspace/media/upload', {
    method: 'POST',
    body: JSON.stringify({ dataUrl, fileName, syncToSheet, context })
  });
  if (res.ok && res.data?.success && res.data?.url) {
    return {
      success: true,
      url: res.data.url,
      sizeBytes: res.data.media?.sizeBytes || 0,
      width: res.data.media?.width || 0,
      height: res.data.media?.height || 0
    };
  }
  return {
    success: false,
    code: res.data?.code || '',
    error: res.data?.error || 'Could not upload image.'
  };
}

// ---------------- BUSINESS README (MODEL FILE: BUSINESS.md) ----------------

export async function fetchBusinessReadme() {
  const res = await tryApiJson('/api/workspace/business-readme', { method: 'GET' });
  if (res.ok && res.data?.success) {
    return {
      success: true,
      content: res.data.content || '',
      updatedAt: res.data.updatedAt || ''
    };
  }
  return { success: false, content: '', updatedAt: '' };
}

export async function saveBusinessReadme(content) {
  const res = await tryApiJson('/api/workspace/business-readme', {
    method: 'PUT',
    body: JSON.stringify({ content: String(content || '') })
  });
  if (res.ok && res.data?.success) {
    return { success: true, updatedAt: res.data.updatedAt || '' };
  }
  return { success: false, error: res.data?.error || 'Could not save BUSINESS.md.' };
}

// ---------------- PRO-ONLY DAILY AI SELF-LEARNING ----------------

export async function fetchDailyLearning() {
  const res = await tryApiJson('/api/workspace/ai/learning', { method: 'GET' });
  if (res.ok && res.data?.success) {
    return { success: true, isPro: Boolean(res.data.isPro), learning: res.data.learning };
  }
  return { success: false, learning: null };
}

export async function setDailyLearningEnabled(enabled) {
  const res = await tryApiJson('/api/workspace/ai/learning', {
    method: 'PUT',
    body: JSON.stringify({ enabled: Boolean(enabled) })
  });
  if (res.ok && res.data?.success) {
    return { success: true, learning: res.data.learning };
  }
  return { success: false, error: res.data?.error || 'Pro plan required.' };
}

export async function runDailyLearningNow() {
  const res = await tryApiJson('/api/workspace/ai/learning/run', {
    method: 'POST',
    body: JSON.stringify({})
  });
  if (res.ok && res.data?.success) {
    return {
      success: true,
      entry: res.data.entry,
      learning: res.data.learning,
      businessReadme: res.data.businessReadme || ''
    };
  }
  return { success: false, error: res.data?.error || 'Could not run daily AI learning.' };
}

// ---------------- CRM WAPP AI SMART REPLY ----------------

export async function requestCrmAiReply(userId, currentWs, contact, { autoSend = false } = {}) {
  const res = await tryApiJson('/api/workspace/crm/ai-reply', {
    method: 'POST',
    body: JSON.stringify({
      phone: contact.phone,
      chatJid: contact.chatJid || '',
      name: contact.name,
      autoSend: Boolean(autoSend)
    })
  });
  if (res.ok && res.data?.success) {
    let nextWs = currentWs;
    if (res.data.contact) {
      const updated = res.data.contact;
      const contacts = [
        updated,
        ...(currentWs?.crm?.contacts || []).filter((c) => c.id !== updated.id && c.phone !== updated.phone)
      ];
      nextWs = { ...currentWs, crm: { ...(currentWs?.crm || {}), contacts } };
      saveLocalWorkspace(userId, nextWs);
    }
    return {
      success: true,
      reply: res.data.reply || '',
      model: res.data.model || '',
      sent: Boolean(res.data.sent),
      workspace: nextWs
    };
  }
  return { success: false, error: res.data?.error || 'Could not generate Wapp AI reply.' };
}

// ---------------- WHATSAPP CHANNELS (NEWSLETTERS) ----------------

export async function fetchWhatsAppChannels() {
  const res = await tryApiJson('/api/workspace/channels', { method: 'GET' });
  if (res.ok && res.data?.success) {
    return { success: true, channels: res.data.channels || [], warning: res.data.warning || '' };
  }
  return { success: false, channels: [], warning: res.data?.error || '' };
}

export async function createWhatsAppChannel({ name, description = '' }) {
  const res = await tryApiJson('/api/workspace/channels', {
    method: 'POST',
    body: JSON.stringify({ name, description })
  });
  if (res.ok && res.data?.success && res.data?.channel) {
    return { success: true, channel: res.data.channel };
  }
  return { success: false, error: res.data?.error || 'Could not create WhatsApp channel.' };
}

export async function postWhatsAppChannel({ channelJid, message }) {
  const res = await tryApiJson('/api/workspace/channels/post', {
    method: 'POST',
    body: JSON.stringify({ channelJid, message })
  });
  if (res.ok && res.data?.success) {
    return { success: true, messageId: res.data.messageId || '' };
  }
  return { success: false, error: res.data?.error || 'Could not post to channel.' };
}

export async function saveCrmItem({ contactName = '', phone = '', text = '' }) {
  const res = await tryApiJson('/api/workspace/crm/save-item', {
    method: 'POST',
    body: JSON.stringify({ contactName, phone, text })
  });
  return { success: Boolean(res.ok && res.data?.success) };
}

// ---------------- EARLY ACCESS DATABASE CONNECTORS (SUPABASE, CLOUDFLARE, NEON) ----------------

export async function fetchDatabaseConnectors() {
  const res = await tryApiJson('/api/workspace/connectors/databases', { method: 'GET' });
  if (res.ok && res.data?.success && res.data?.databases) {
    return { success: true, databases: res.data.databases };
  }
  return { success: false, error: res.data?.error || 'Could not load database connectors.' };
}

export async function saveDatabaseConnector(provider, payload) {
  const res = await tryApiJson(`/api/workspace/connectors/databases/${encodeURIComponent(provider)}`, {
    method: 'PUT',
    body: JSON.stringify(payload || {})
  });
  if (res.ok && res.data?.success) {
    return { success: true, database: res.data.database, databases: res.data.databases };
  }
  return { success: false, error: res.data?.error || 'Could not save database connector.' };
}

export async function testDatabaseConnector(provider) {
  const res = await tryApiJson(`/api/workspace/connectors/databases/${encodeURIComponent(provider)}/test`, {
    method: 'POST',
    body: JSON.stringify({})
  });
  if (res.data?.database) {
    return {
      success: Boolean(res.ok && res.data?.success),
      database: res.data.database,
      databases: res.data.databases,
      error: res.data?.error || ''
    };
  }
  return { success: false, error: res.data?.error || 'Connection test failed.' };
}

export async function checkDatabaseConnectorStatus(provider, live = false) {
  const res = await tryApiJson(
    `/api/workspace/connectors/databases/${encodeURIComponent(provider)}/status${live ? '?live=1' : ''}`,
    { method: 'GET' }
  );
  if (res.ok && res.data?.success && res.data?.database) {
    return { success: true, database: res.data.database };
  }
  return { success: false, error: res.data?.error || 'Could not check database status.' };
}

export async function disconnectDatabaseConnector(provider) {
  const res = await tryApiJson(`/api/workspace/connectors/databases/${encodeURIComponent(provider)}`, {
    method: 'DELETE'
  });
  if (res.ok && res.data?.success) {
    return { success: true, database: res.data.database, databases: res.data.databases };
  }
  return { success: false, error: res.data?.error || 'Could not disconnect database.' };
}

// ---------------- EARLY ACCESS AI MODEL CONNECTORS (TEXT ONLY) ----------------

export async function saveAiModelConnector(provider, payload) {
  const res = await tryApiJson(`/api/workspace/connectors/ai-models/${encodeURIComponent(provider)}`, {
    method: 'PUT',
    body: JSON.stringify(payload || {})
  });
  if (res.ok && res.data?.success) {
    return { success: true, model: res.data.model, aiModels: res.data.aiModels };
  }
  return { success: false, error: res.data?.error || 'Could not save AI model API key.' };
}

export async function testAiModelConnector(provider) {
  const res = await tryApiJson(`/api/workspace/connectors/ai-models/${encodeURIComponent(provider)}/test`, {
    method: 'POST',
    body: JSON.stringify({})
  });
  if (res.ok && res.data?.success) {
    return { success: true, model: res.data.model, aiModels: res.data.aiModels };
  }
  return {
    success: false,
    model: res.data?.model,
    aiModels: res.data?.aiModels,
    error: res.data?.error || 'AI API key test failed.'
  };
}

export async function disconnectAiModelConnector(provider) {
  const res = await tryApiJson(`/api/workspace/connectors/ai-models/${encodeURIComponent(provider)}`, {
    method: 'DELETE'
  });
  if (res.ok && res.data?.success) {
    return { success: true, model: res.data.model, aiModels: res.data.aiModels };
  }
  return { success: false, error: res.data?.error || 'Could not remove AI model key.' };
}
