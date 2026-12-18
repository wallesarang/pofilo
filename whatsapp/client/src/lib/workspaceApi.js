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

export async function fetchWorkspaceOverview(userId) {
  const res = await tryApiJson('/api/workspace/overview');
  if (res.ok && res.data?.success && res.data?.workspace) {
    const merged = {
      ...getDefaultWorkspace(),
      ...res.data.workspace,
      synced: true
    };
    saveLocalWorkspace(userId, merged);
    return merged;
  }
  return loadLocalWorkspace(userId);
}

export async function sendWorkspaceMessage({ userId, phone, message, name = '', fallbackApiKey = '' }) {
  const res = await tryApiJson('/api/workspace/send', {
    method: 'POST',
    body: JSON.stringify({ phone, message, name })
  });
  if (res.ok && res.data?.success) {
    return { success: true, data: res.data, via: 'workspace' };
  }
  if (!res.unsupported && !res.networkError) {
    return { success: false, error: res.data?.error || 'Could not send message.' };
  }
  // Seamless fallback to /api/v1/send if workspace send endpoint is unavailable
  if (fallbackApiKey) {
    const v1 = await tryApiJson('/api/v1/send', {
      method: 'POST',
      headers: { 'X-API-Key': fallbackApiKey },
      body: JSON.stringify({ phone, message })
    });
    if (v1.ok && v1.data?.success) {
      return { success: true, data: v1.data, via: 'v1_key' };
    }
    return { success: false, error: v1.data?.error || 'Failed to dispatch message via gateway.' };
  }
  return {
    success: false,
    error: 'Connect your WhatsApp or create an API key in API & Dev mode to send live messages.'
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
  const res = await tryApiJson(path, {
    method: isEdit ? 'PUT' : 'POST',
    body: JSON.stringify(item)
  });
  const saved = res.ok && res.data?.automation
    ? res.data.automation
    : {
      ...item,
      id: item.id || makeId('auto'),
      hitCount: item.hitCount || 0,
      createdAt: item.createdAt || new Date().toISOString()
    };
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

export async function sendCrmReply(userId, currentWs, contact, message, fallbackApiKey = '') {
  const res = await tryApiJson('/api/workspace/crm/reply', {
    method: 'POST',
    body: JSON.stringify({ phone: contact.phone, name: contact.name, message })
  });
  let delivered = Boolean(res.ok && res.data?.success);
  let error = null;

  if (!delivered) {
    if (res.unsupported || res.networkError) {
      const fb = await sendWorkspaceMessage({
        userId,
        phone: contact.phone,
        message,
        name: contact.name,
        fallbackApiKey
      });
      delivered = fb.success;
      error = fb.error || null;
    } else {
      error = res.data?.error || 'Could not send WhatsApp reply.';
    }
  }

  if (!delivered) {
    return { success: false, error, workspace: currentWs };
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
  return nextWs;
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
  const genId = comm.id || makeId('com');
  const saved = res.ok && res.data?.community
    ? res.data.community
    : {
      ...comm,
      id: genId,
      inviteLink: comm.inviteLink?.trim() || `https://chat.whatsapp.com/${genId.slice(4).toUpperCase()}`,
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
  return nextWs;
}

export async function postCommunityUpdate(userId, currentWs, community, text) {
  const res = await tryApiJson(`/api/workspace/community/${encodeURIComponent(community.id)}/announce`, {
    method: 'POST',
    body: JSON.stringify({ text, groupJid: community.groupJid || '' })
  });
  const updated = res.ok && res.data?.community
    ? res.data.community
    : {
      ...community,
      updates: [
        {
          id: makeId('upd'),
          text: text.trim(),
          sentAt: new Date().toISOString(),
          reached: community.memberCount || 1
        },
        ...(community.updates || [])
      ]
    };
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
