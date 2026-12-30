import React, { useState, useMemo } from 'react';
import {
  Zap,
  Smartphone,
  Users,
  MessageSquare,
  ArrowUpRight,
  Plus,
  Radio,
  Bot,
  Package,
  FileSpreadsheet,
  TrendingUp,
  BarChart3,
  PieChart,
  CheckCircle2,
  Check,
  FileText,
  Target,
  Activity
} from 'lucide-react';
import { upsertWorkspaceAutomation } from '../../lib/workspaceApi';

const TIME_RANGES = [
  { id: '7d', label: '7 Days', days: 7 },
  { id: '10d', label: '10 Days', days: 10 },
  { id: '1m', label: '1 Month', days: 30 },
  { id: 'all', label: 'All Time', days: null }
];

const TAG_COLORS = [
  '#128C4A',
  '#171614',
  '#2563EB',
  '#D97706',
  '#7C3AED',
  '#E11D48',
  '#0D9488'
];

function startOfDay(d) {
  const copy = new Date(d);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function dayKey(d) {
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '';
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function shortDateLabel(key) {
  const [y, m, d] = key.split('-').map(Number);
  if (!y || !m || !d) return key;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatRelTime(iso) {
  if (!iso) return '—';
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return '—';
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function WorkspaceHome({
  user,
  workspace,
  setWorkspace,
  logs = [],
  hasOwnDevice,
  connectedPhone,
  msgsToday,
  dailyLimit,
  isUnlimited,
  onNavigate,
  showToast
}) {
  const userId = user?.id || user?.email;
  const [rangeId, setRangeId] = useState('7d');
  const [hoverIdx, setHoverIdx] = useState(null);
  const [leadHoverIdx, setLeadHoverIdx] = useState(null);

  const automations = workspace?.automations || [];
  const activeAutomations = automations.filter((a) => a.enabled);
  const contacts = workspace?.crm?.contacts || [];
  const products = workspace?.crm?.products || [];
  const inStockProducts = products.filter((p) => p.inStock !== false);
  const team = workspace?.team || [];
  const gs = workspace?.connectors?.googleSheet || {};

  const activeRange = TIME_RANGES.find((r) => r.id === rangeId) || TIME_RANGES[0];

  // Build real time-series buckets for 7d, 10d, 1m, or all time
  const analytics = useMemo(() => {
    const now = new Date();
    const today = startOfDay(now);

    // Gather all message events from CRM contacts + API logs
    const allMsgs = [];
    for (const c of contacts) {
      const msgs = Array.isArray(c.messages) ? c.messages : [];
      for (const m of msgs) {
        const ts = m.timestamp || m.at || c.lastSeen;
        if (!ts) continue;
        const d = new Date(ts);
        if (!Number.isNaN(d.getTime())) {
          allMsgs.push({
            date: d,
            key: dayKey(d),
            isOutbound: m.direction === 'out' || m.direction === 'auto'
          });
        }
      }
    }
    for (const l of logs || []) {
      const ts = l.created_at || l.createdAt || l.timestamp;
      if (!ts) continue;
      const d = new Date(ts);
      if (!Number.isNaN(d.getTime())) {
        allMsgs.push({ date: d, key: dayKey(d), isOutbound: true });
      }
    }

    // Gather contact/lead timestamps
    const leadRecords = contacts.map((c) => {
      const firstMsgTs =
        Array.isArray(c.messages) && c.messages.length > 0
          ? c.messages[0]?.timestamp || c.messages[0]?.at
          : null;
      const rawTs = firstMsgTs || c.createdAt || c.lastSeen || now.toISOString();
      const d = new Date(rawTs);
      const valid = !Number.isNaN(d.getTime()) ? d : now;
      return {
        ...c,
        leadDate: valid,
        leadKey: dayKey(valid),
        lastActiveDate: new Date(c.lastSeen || rawTs)
      };
    });

    // Determine bucket dates
    let bucketKeys = [];
    let cutoffTs = 0;

    if (activeRange.days) {
      const start = new Date(today);
      start.setDate(start.getDate() - (activeRange.days - 1));
      cutoffTs = start.getTime();
      for (let i = 0; i < activeRange.days; i++) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        bucketKeys.push(dayKey(d));
      }
    } else {
      // All time: build from earliest event (or last 14 days minimum) up to today
      let earliest = new Date(today);
      earliest.setDate(earliest.getDate() - 13);
      for (const m of allMsgs) {
        if (m.date < earliest) earliest = startOfDay(m.date);
      }
      for (const lr of leadRecords) {
        if (lr.leadDate < earliest) earliest = startOfDay(lr.leadDate);
      }
      const totalDays = Math.min(90, Math.max(14, Math.ceil((today - earliest) / 86400000) + 1));
      const start = new Date(today);
      start.setDate(start.getDate() - (totalDays - 1));
      for (let i = 0; i < totalDays; i++) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        bucketKeys.push(dayKey(d));
      }
    }

    const msgMap = Object.fromEntries(bucketKeys.map((k) => [k, { incoming: 0, outbound: 0, total: 0 }]));
    const leadMap = Object.fromEntries(bucketKeys.map((k) => [k, 0]));

    let totalMsgsInRange = 0;
    let inboundInRange = 0;
    let outboundInRange = 0;
    for (const m of allMsgs) {
      if (cutoffTs && m.date.getTime() < cutoffTs) continue;
      totalMsgsInRange++;
      if (m.isOutbound) outboundInRange++;
      else inboundInRange++;
      if (msgMap[m.key]) {
        if (m.isOutbound) msgMap[m.key].outbound++;
        else msgMap[m.key].incoming++;
        msgMap[m.key].total++;
      }
    }

    const filteredLeads = leadRecords
      .filter((lr) => !cutoffTs || lr.leadDate.getTime() >= cutoffTs || lr.lastActiveDate.getTime() >= cutoffTs)
      .sort((a, b) => (b.lastActiveDate?.getTime() || 0) - (a.lastActiveDate?.getTime() || 0));

    for (const lr of filteredLeads) {
      if (leadMap[lr.leadKey] !== undefined) {
        leadMap[lr.leadKey]++;
      }
    }

    // Tag breakdown across filtered leads
    const tagCounts = {};
    for (const lr of filteredLeads) {
      const t = (lr.tag || 'Lead').trim() || 'Lead';
      tagCounts[t] = (tagCounts[t] || 0) + 1;
    }
    const tagBreakdown = Object.entries(tagCounts)
      .map(([label, count], idx) => ({
        label,
        count,
        color: TAG_COLORS[idx % TAG_COLORS.length]
      }))
      .sort((a, b) => b.count - a.count);

    const series = bucketKeys.map((k) => ({
      key: k,
      label: shortDateLabel(k),
      incoming: msgMap[k]?.incoming || 0,
      outbound: msgMap[k]?.outbound || 0,
      messages: msgMap[k]?.total || 0,
      leads: leadMap[k] || 0
    }));

    const totalAutoHits = automations.reduce((sum, a) => sum + (Number(a.hitCount) || 0), 0);
    const optedInCount = filteredLeads.filter((c) => c.optedIn && !c.unsubscribed).length;
    const tgLeadsCount = filteredLeads.filter((c) => String(c.chatJid || '').startsWith('tg:')).length;
    const waLeadsCount = filteredLeads.length - tgLeadsCount;

    // Message Reply Conversion Rate (% of inbound conversations that received an auto/agent reply)
    let chatsWithInbound = 0;
    let chatsReplied = 0;
    let convertedLeads = 0;
    const convertedTags = new Set(['order', 'paid', 'booked', 'confirmed', 'vip', 'customer', 'closed']);
    for (const c of filteredLeads) {
      const msgs = Array.isArray(c.messages) ? c.messages : [];
      const hasIn = msgs.some((m) => m.direction === 'in');
      const hasOut = msgs.some((m) => m.direction === 'out' || m.direction === 'auto');
      if (hasIn) {
        chatsWithInbound++;
        if (hasOut) chatsReplied++;
      }
      if (convertedTags.has(String(c.tag || '').trim().toLowerCase())) {
        convertedLeads++;
      }
    }

    // Delivery Success Rate across outbound logs + CRM replies
    let deliveredOut = 0;
    let failedOut = 0;
    for (const l of logs || []) {
      const ts = l.created_at || l.createdAt || l.timestamp;
      if (cutoffTs && ts) {
        const d = new Date(ts);
        if (!Number.isNaN(d.getTime()) && d.getTime() < cutoffTs) continue;
      }
      const st = String(l.status || 'sent').toLowerCase();
      if (st.includes('fail') || st.includes('err')) failedOut++;
      else deliveredOut++;
    }
    deliveredOut += Math.max(0, outboundInRange - (deliveredOut + failedOut));
    const totalAttempts = deliveredOut + failedOut;
    const deliverySuccessRate = totalAttempts > 0 ? Math.round((deliveredOut / totalAttempts) * 100) : 100;
    const replyConversionRate =
      chatsWithInbound > 0
        ? Math.round((chatsReplied / chatsWithInbound) * 100)
        : inboundInRange > 0
          ? Math.min(100, Math.round((outboundInRange / inboundInRange) * 100))
          : 0;
    const leadConversionRate =
      filteredLeads.length > 0 ? Math.round((convertedLeads / filteredLeads.length) * 100) : 0;

    return {
      series,
      totalMsgsInRange,
      inboundInRange,
      outboundInRange,
      filteredLeads,
      newLeadsCount: filteredLeads.length,
      waLeadsCount,
      tgLeadsCount,
      optedInCount,
      tagBreakdown,
      totalAutoHits,
      chatsWithInbound,
      chatsReplied,
      convertedLeads,
      deliveredOut,
      failedOut,
      totalAttempts,
      deliverySuccessRate,
      replyConversionRate,
      leadConversionRate
    };
  }, [contacts, logs, automations, activeRange]);

  const handleToggleAutomation = async (auto) => {
    const nextWs = await upsertWorkspaceAutomation(userId, workspace, {
      ...auto,
      enabled: !auto.enabled
    });
    setWorkspace(nextWs);
    if (showToast) showToast(`${auto.name} ${!auto.enabled ? 'turned on' : 'paused'}`);
  };

  // Build SVG path for Messages Area Chart
  const chartGeom = useMemo(() => {
    const W = 640;
    const H = 190;
    const padX = 16;
    const padTop = 18;
    const padBottom = 24;
    const plotW = W - padX * 2;
    const plotH = H - padTop - padBottom;
    const pts = analytics.series;
    const maxVal = Math.max(4, ...pts.map((p) => p.messages));

    const coords = pts.map((p, i) => {
      const x = pts.length <= 1 ? padX + plotW / 2 : padX + (i / (pts.length - 1)) * plotW;
      const y = padTop + plotH - (p.messages / maxVal) * plotH;
      const yOut = padTop + plotH - (p.outbound / maxVal) * plotH;
      return { ...p, x, y, yOut };
    });

    const linePath = coords
      .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');
    const areaPath =
      coords.length > 0
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
        : '';

    const outLinePath = coords
      .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.yOut.toFixed(1)}`)
      .join(' ');

    return { W, H, padTop, plotH, maxVal, coords, linePath, areaPath, outLinePath };
  }, [analytics.series]);

  const maxLeadsBar = Math.max(3, ...analytics.series.map((s) => s.leads));
  const totalTags = analytics.tagBreakdown.reduce((s, t) => s + t.count, 0);

  // Donut segments for Lead Breakdown
  const donutSegments = useMemo(() => {
    if (totalTags === 0) return [];
    const radius = 42;
    const circ = 2 * Math.PI * radius;
    let offset = 0;
    return analytics.tagBreakdown.map((item) => {
      const frac = item.count / totalTags;
      const dash = frac * circ;
      const seg = { ...item, dash, gap: circ - dash, offset };
      offset += dash;
      return seg;
    });
  }, [analytics.tagBreakdown, totalTags]);

  const businessTitle =
    workspace?.profile?.businessName && workspace.profile.businessName !== 'My Business'
      ? workspace.profile.businessName
      : 'Untitled';

  const businessReadme = String(workspace?.businessReadme || '').trim();
  const hasCatalogData = products.length > 0 && Boolean(gs.connected);

  const setupSteps = [
    {
      done: hasOwnDevice,
      label: 'Connect WhatsApp number',
      action: () => onNavigate('device'),
      cta: hasOwnDevice ? 'Connected' : 'Scan QR'
    },
    {
      done: Boolean(businessReadme),
      label: 'Create BUSINESS.md model file',
      action: () => onNavigate('ai', 'readme'),
      cta: businessReadme ? 'Ready' : 'Write'
    },
    {
      done: activeAutomations.length > 0,
      label: 'Activate a visual automation',
      action: () => onNavigate('automations'),
      cta: activeAutomations.length > 0 ? `${activeAutomations.length} live` : 'Create'
    },
    {
      done: Boolean(gs.connected),
      label: 'Connect Google Sheets database',
      action: () => onNavigate('connectors'),
      cta: gs.connected ? 'Connected' : 'Connect'
    }
  ];
  const completedSteps = setupSteps.filter((s) => s.done).length;

  return (
    <div className="space-y-5 pb-6">
      {/* Top Workspace Header + Time Range Selector */}
      <div className="rounded-2xl bg-white border border-[#EAE8E1] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
              hasOwnDevice
                ? 'bg-[#EDF9F2] border-[#CBEFD9] text-[#128C4A]'
                : 'bg-[#FAF9F6] border-[#EAE8E1] text-[#66635B]'
            }`}
          >
            <Smartphone className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-[16px] font-semibold tracking-tight text-[#171614] truncate">
                {businessTitle}
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${
                  hasOwnDevice
                    ? 'bg-[#EDF9F2] text-[#128C4A] border-[#CBEFD9]'
                    : 'bg-[#FAF9F6] text-[#66635B] border-[#EAE8E1]'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${hasOwnDevice ? 'bg-[#25D366]' : 'bg-[#B0AEA8]'}`} />
                {hasOwnDevice ? (connectedPhone || 'WhatsApp Connected') : 'Not Connected'}
              </span>
            </div>
            <p className="text-[12px] text-[#7D7A72] mt-0.5">
              Workspace analytics, leads performance, and live automation metrics
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Timeframe Switcher: 7d | 10d | 1m | All Time */}
          <div className="inline-flex items-center p-1 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1]">
            {TIME_RANGES.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setRangeId(r.id);
                  setHoverIdx(null);
                  setLeadHoverIdx(null);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11.5px] font-medium transition-colors cursor-pointer ${
                  rangeId === r.id
                    ? 'bg-[#171614] text-white shadow-xs'
                    : 'text-[#66635B] hover:text-[#171614]'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('automations', 'new')}
            className="px-3.5 py-2 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Flow</span>
          </button>
        </div>
      </div>

      {/* 6 Rich KPI Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('crm')}
          className="text-left rounded-2xl bg-white border border-[#EAE8E1] hover:border-[#CFCBC0] p-4 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-[11.5px] text-[#7D7A72]">
            <span>Leads ({activeRange.label})</span>
            <Users className="w-3.5 h-3.5 text-[#128C4A]" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-semibold tracking-tight text-[#171614] tabular-nums">
              {analytics.newLeadsCount}
            </span>
            <span className="text-[11px] text-[#128C4A] font-medium">
              / {contacts.length} total
            </span>
          </div>
          <p className="text-[10.5px] text-[#9A968C] mt-1">
            {analytics.waLeadsCount} WA · {analytics.tgLeadsCount} TG · {analytics.optedInCount} opted-in
          </p>
        </button>

        <div className="rounded-2xl bg-white border border-[#EAE8E1] p-4">
          <div className="flex items-center justify-between text-[11.5px] text-[#7D7A72]">
            <span>Messages ({activeRange.label})</span>
            <MessageSquare className="w-3.5 h-3.5 text-[#2563EB]" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-semibold tracking-tight text-[#171614] tabular-nums">
              {analytics.totalMsgsInRange}
            </span>
            <span className="text-[11px] font-mono text-[#7D7A72]">
              ({msgsToday} today)
            </span>
          </div>
          <p className="text-[10.5px] text-[#9A968C] mt-1">
            {analytics.inboundInRange} in · {analytics.outboundInRange} out
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('automations')}
          className="text-left rounded-2xl bg-white border border-[#EAE8E1] hover:border-[#CFCBC0] p-4 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-[11.5px] text-[#7D7A72]">
            <span>Automations</span>
            <Zap className="w-3.5 h-3.5 text-[#128C4A]" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-semibold tracking-tight text-[#171614] tabular-nums">
              {activeAutomations.length}
            </span>
            <span className="text-[11px] text-[#7D7A72]">
              / {automations.length} flows
            </span>
          </div>
          <p className="text-[10.5px] text-[#128C4A] mt-1">
            {analytics.totalAutoHits} total runs
          </p>
        </button>

        <div className="rounded-2xl bg-white border border-[#EAE8E1] p-4">
          <div className="flex items-center justify-between text-[11.5px] text-[#7D7A72]">
            <span>Reply Conversion</span>
            <Target className="w-3.5 h-3.5 text-[#128C4A]" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-semibold tracking-tight text-[#171614] tabular-nums">
              {analytics.replyConversionRate}%
            </span>
            <span className="text-[11px] text-[#128C4A] font-medium">
              replied
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#F0EFEA] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#128C4A] transition-all"
              style={{ width: `${Math.max(4, analytics.replyConversionRate)}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#EAE8E1] p-4">
          <div className="flex items-center justify-between text-[11.5px] text-[#7D7A72]">
            <span>Delivery Success</span>
            <Activity className="w-3.5 h-3.5 text-[#128C4A]" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-semibold tracking-tight text-[#171614] tabular-nums">
              {analytics.totalAttempts > 0 ? `${analytics.deliverySuccessRate}%` : '—'}
            </span>
            <span className="text-[11px] text-[#7D7A72]">
              {analytics.failedOut > 0 ? `${analytics.failedOut} failed` : 'healthy'}
            </span>
          </div>
          <p className="text-[10.5px] text-[#9A968C] mt-1">
            {analytics.deliveredOut} delivered · {analytics.leadConversionRate}% lead conv.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('connectors')}
          className="text-left rounded-2xl bg-white border border-[#EAE8E1] hover:border-[#CFCBC0] p-4 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-[11.5px] text-[#7D7A72]">
            <span>Google Sheets</span>
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#128C4A]" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-semibold tracking-tight text-[#171614] tabular-nums">
              {gs.rowsSynced || 0}
            </span>
            <span className="text-[11px] text-[#7D7A72]">rows</span>
          </div>
          <p className={`text-[10.5px] mt-1 ${gs.connected ? 'text-[#128C4A]' : 'text-[#9A968C]'}`}>
            {gs.connected
              ? hasCatalogData
                ? `Synced · ${inStockProducts.length} catalog`
                : 'Auto-sync active'
              : 'Click to link sheet'}
          </p>
        </button>
      </div>

      {/* CHARTS ROW 1: Messages Activity Area Graph (7 cols) + Lead Breakdown Donut (5 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* MESSAGES & ACTIVITY GRAPH */}
        <div className="xl:col-span-7 rounded-2xl bg-white border border-[#EAE8E1] p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-3 mb-3 flex-wrap">
            <div>
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#128C4A]" />
                <h3 className="text-[14.5px] font-semibold tracking-tight text-[#171614]">
                  Messages &amp; Reply Activity
                </h3>
              </div>
              <p className="text-[11.5px] text-[#7D7A72] mt-0.5">
                Daily WhatsApp conversation volume · {activeRange.label}
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[#66635B]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#128C4A]" />
                Total ({analytics.totalMsgsInRange})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#171614]" />
                Replies ({analytics.outboundInRange})
              </span>
            </div>
          </div>

          <div className="relative w-full">
            <svg viewBox={`0 0 ${chartGeom.W} ${chartGeom.H}`} className="w-full h-[195px] overflow-visible">
              <defs>
                <linearGradient id="whapeMsgFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#128C4A" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#128C4A" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Horizontal Grid Lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((t, idx) => {
                const y = chartGeom.padTop + chartGeom.plotH * t;
                const val = Math.round(chartGeom.maxVal * (1 - t));
                return (
                  <g key={idx}>
                    <line
                      x1={12}
                      x2={chartGeom.W - 12}
                      y1={y}
                      y2={y}
                      stroke="#F0EFEA"
                      strokeDasharray={idx === 4 ? undefined : '3 3'}
                    />
                    <text x={0} y={y + 3} fontSize="9.5" fill="#A8A59C" fontFamily="monospace">
                      {val}
                    </text>
                  </g>
                );
              })}

              {/* Area + Lines */}
              {chartGeom.areaPath && <path d={chartGeom.areaPath} fill="url(#whapeMsgFill)" />}
              {chartGeom.linePath && (
                <path d={chartGeom.linePath} fill="none" stroke="#128C4A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              )}
              {chartGeom.outLinePath && (
                <path d={chartGeom.outLinePath} fill="none" stroke="#171614" strokeWidth="1.6" strokeDasharray="4 3" strokeLinecap="round" />
              )}

              {/* Interactive Points */}
              {chartGeom.coords.map((pt, i) => {
                const showLabel =
                  chartGeom.coords.length <= 10 ||
                  i === 0 ||
                  i === chartGeom.coords.length - 1 ||
                  i % Math.ceil(chartGeom.coords.length / 6) === 0;
                const active = hoverIdx === i;
                return (
                  <g
                    key={pt.key}
                    onMouseEnter={() => setHoverIdx(i)}
                    onMouseLeave={() => setHoverIdx(null)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={pt.x - 12}
                      y={chartGeom.padTop}
                      width={24}
                      height={chartGeom.plotH}
                      fill="transparent"
                    />
                    {active && (
                      <line
                        x1={pt.x}
                        x2={pt.x}
                        y1={chartGeom.padTop}
                        y2={chartGeom.padTop + chartGeom.plotH}
                        stroke="#128C4A"
                        strokeOpacity="0.35"
                        strokeDasharray="3 2"
                      />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={active ? 5 : pt.messages > 0 ? 3.2 : 2}
                      fill={active ? '#128C4A' : '#FFFFFF'}
                      stroke="#128C4A"
                      strokeWidth="2"
                    />
                    {showLabel && (
                      <text
                        x={pt.x}
                        y={chartGeom.H - 4}
                        textAnchor="middle"
                        fontSize="9.5"
                        fill="#8E8B82"
                        fontFamily="monospace"
                      >
                        {pt.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>

            {hoverIdx !== null && chartGeom.coords[hoverIdx] && (
              <div className="mt-2 px-3 py-1.5 rounded-xl bg-[#171614] text-white text-[11px] inline-flex items-center gap-3 font-mono">
                <span className="text-[#25D366] font-semibold">{chartGeom.coords[hoverIdx].label}</span>
                <span>Total: {chartGeom.coords[hoverIdx].messages}</span>
                <span>In: {chartGeom.coords[hoverIdx].incoming}</span>
                <span>Out: {chartGeom.coords[hoverIdx].outbound}</span>
              </div>
            )}
          </div>
        </div>

        {/* LEADS CAPTURE BAR CHART */}
        <div className="xl:col-span-5 rounded-2xl bg-white border border-[#EAE8E1] p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#171614]" />
                <h3 className="text-[14.5px] font-semibold tracking-tight text-[#171614]">
                  New Leads Captured
                </h3>
              </div>
              <p className="text-[11.5px] text-[#7D7A72] mt-0.5">
                Contacts acquired over {activeRange.label.toLowerCase()}
              </p>
            </div>
            <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded-lg bg-[#EDF9F2] text-[#128C4A]">
              +{analytics.newLeadsCount} leads
            </span>
          </div>

          <div className="h-[170px] flex items-end gap-1.5 pt-4 pb-1 px-1">
            {analytics.series.map((s, idx) => {
              const pct = Math.max(6, Math.round((s.leads / maxLeadsBar) * 100));
              const hovered = leadHoverIdx === idx;
              return (
                <div
                  key={s.key}
                  onMouseEnter={() => setLeadHoverIdx(idx)}
                  onMouseLeave={() => setLeadHoverIdx(null)}
                  className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 group cursor-pointer"
                >
                  <span
                    className={`text-[9.5px] font-mono transition-opacity ${
                      hovered || s.leads > 0 ? 'opacity-100 text-[#171614] font-semibold' : 'opacity-0'
                    }`}
                  >
                    {s.leads}
                  </span>
                  <div className="w-full flex-1 flex items-end">
                    <div
                      style={{ height: `${s.leads === 0 ? 5 : pct}%` }}
                      className={`w-full rounded-t-md transition-all ${
                        s.leads > 0
                          ? hovered
                            ? 'bg-[#171614]'
                            : 'bg-[#128C4A]'
                          : 'bg-[#F0EFEA]'
                      }`}
                    />
                  </div>
                  {(analytics.series.length <= 10 ||
                    idx === 0 ||
                    idx === analytics.series.length - 1 ||
                    idx % Math.ceil(analytics.series.length / 5) === 0) && (
                    <span className="text-[9px] font-mono text-[#8E8B82] truncate max-w-full">
                      {s.label.split(' ')[1] || s.label}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="pt-2.5 mt-2 border-t border-[#F2F0EA] flex items-center justify-between text-[11px] text-[#7D7A72]">
            <span>
              {leadHoverIdx !== null && analytics.series[leadHoverIdx]
                ? `${analytics.series[leadHoverIdx].label}: ${analytics.series[leadHoverIdx].leads} new lead(s)`
                : 'Hover any bar for daily breakdown'}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('crm')}
              className="text-[#128C4A] font-medium hover:underline inline-flex items-center gap-0.5 cursor-pointer"
            >
              Open CRM <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* ROW 2: RECENT LEADS TABLE (7 cols) + LEAD PIPELINE DONUT & AUTOMATIONS (5 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEADS INFORMATION TABLE */}
        <div className="xl:col-span-7 rounded-2xl bg-white border border-[#EAE8E1] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#F0EFEA] flex items-center justify-between gap-3">
            <div>
              <h3 className="text-[14.5px] font-semibold tracking-tight text-[#171614]">
                Leads Information ({activeRange.label})
              </h3>
              <p className="text-[11.5px] text-[#7D7A72] mt-0.5">
                Incoming WhatsApp contacts, tags, and latest customer messages
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('crm')}
              className="text-xs font-medium text-[#128C4A] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>View all ({contacts.length})</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {analytics.filteredLeads.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FAF9F6] border-b border-[#F0EFEA] text-[10.5px] font-mono uppercase tracking-wider text-[#8E8B82]">
                    <th className="py-2.5 px-4 font-medium">Lead</th>
                    <th className="py-2.5 px-3 font-medium">Tag</th>
                    <th className="py-2.5 px-3 font-medium">Last Message</th>
                    <th className="py-2.5 px-4 font-medium text-right">Seen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F2EE] text-xs">
                  {analytics.filteredLeads.slice(0, 8).map((c) => {
                    const lastMsg =
                      Array.isArray(c.messages) && c.messages.length > 0
                        ? c.messages[c.messages.length - 1]?.text
                        : c.notes || '—';
                    return (
                      <tr
                        key={c.id || c.phone}
                        onClick={() => onNavigate('crm')}
                        className="hover:bg-[#FAF9F6] transition-colors cursor-pointer"
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5">
                            <span className={`px-1.5 py-0.2 rounded text-[9px] font-mono font-bold ${
                              String(c.chatJid || '').startsWith('tg:')
                                ? 'bg-sky-50 text-sky-700 border border-sky-200'
                                : 'bg-[#EDF9F2] text-[#128C4A] border border-[#CBEFD9]'
                            }`}>
                              {String(c.chatJid || '').startsWith('tg:') ? 'TG' : 'WA'}
                            </span>
                            <span className="font-semibold text-[#171614] truncate max-w-[140px]">
                              {c.name || c.phone}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-[#8E8B82]">{c.phone}</div>
                        </td>
                        <td className="py-3 px-3">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-medium bg-[#EDF9F2] text-[#128C4A] border border-[#CBEFD9]">
                            {c.tag || 'Lead'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-[#55524B] max-w-[220px] truncate">
                          {lastMsg}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-[11px] text-[#8E8B82] whitespace-nowrap">
                          {formatRelTime(c.lastSeen)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-8 text-center space-y-2">
              <div className="w-10 h-10 mx-auto rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] flex items-center justify-center text-[#9A968C]">
                <Users className="w-5 h-5" />
              </div>
              <p className="text-xs font-medium text-[#171614]">
                No leads recorded in {activeRange.label.toLowerCase()} yet
              </p>
              <p className="text-[11.5px] text-[#7D7A72]">
                When customers message your connected WhatsApp number, leads and charts update live here.
              </p>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: CONVERSION FUNNEL + BUSINESS.md MODEL FILE + DONUT + AUTOMATIONS */}
        <div className="xl:col-span-5 space-y-5">
          {/* Message Reply Conversion Funnel */}
          <div className="rounded-2xl bg-white border border-[#EAE8E1] p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-[#128C4A]" />
                <h3 className="text-[14.5px] font-semibold tracking-tight text-[#171614]">
                  Reply &amp; Conversion Funnel
                </h3>
              </div>
              <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-[#EDF9F2] text-[#128C4A]">
                {analytics.replyConversionRate}% reply rate
              </span>
            </div>

            <div className="space-y-2.5">
              {[
                {
                  label: 'Incoming Messages',
                  value: analytics.inboundInRange,
                  pct: analytics.inboundInRange > 0 ? 100 : 0,
                  color: '#171614'
                },
                {
                  label: 'Replies & Automations Sent',
                  value: analytics.outboundInRange,
                  pct: analytics.inboundInRange > 0 ? Math.min(100, Math.round((analytics.outboundInRange / analytics.inboundInRange) * 100)) : analytics.outboundInRange > 0 ? 100 : 0,
                  color: '#128C4A'
                },
                {
                  label: 'Opted-in Active Leads',
                  value: analytics.optedInCount,
                  pct: analytics.newLeadsCount > 0 ? Math.round((analytics.optedInCount / analytics.newLeadsCount) * 100) : 0,
                  color: '#2563EB'
                },
                {
                  label: 'Converted (Order / Paid / Booked)',
                  value: analytics.convertedLeads,
                  pct: analytics.leadConversionRate,
                  color: '#7C3AED'
                }
              ].map((step) => (
                <div key={step.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#55524B] font-medium">{step.label}</span>
                    <span className="font-mono text-[11px] text-[#171614] font-semibold">
                      {step.value} <span className="text-[#8E8B82] font-normal">({step.pct}%)</span>
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#F3F2EE] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${Math.max(step.value > 0 ? 6 : 0, step.pct)}%`, backgroundColor: step.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* BUSINESS.md Model File Quick Card */}
          <div className="rounded-2xl bg-white border border-[#EAE8E1] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-[#171614] text-[#25D366] flex items-center justify-center shrink-0">
                  <FileText className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-[13.5px] font-semibold text-[#171614] truncate">
                    BUSINESS.md <span className="font-normal text-[#7D7A72]">· Model File</span>
                  </h3>
                  <p className="text-[11px] text-[#7D7A72] truncate">
                    Feeds your business model into Wapp AI &amp; automations
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('ai', 'readme')}
                className="px-3 py-1.5 rounded-xl bg-[#FAF9F6] hover:bg-[#EDF9F2] border border-[#EAE8E1] hover:border-[#CBEFD9] text-xs font-semibold text-[#171614] hover:text-[#128C4A] shrink-0 cursor-pointer"
              >
                {businessReadme ? 'Edit' : 'Create'}
              </button>
            </div>
            {businessReadme ? (
              <pre className="p-3 rounded-xl bg-[#FAF9F6] border border-[#F0EFEA] text-[11px] font-mono text-[#55524B] whitespace-pre-wrap line-clamp-4 leading-relaxed">
                {businessReadme}
              </pre>
            ) : (
              <p className="text-[11.5px] text-[#7D7A72] bg-[#FAF9F6] border border-dashed border-[#DEDCD4] rounded-xl p-3">
                Write your services, pricing, delivery rules &amp; policies in <code>BUSINESS.md</code> so Wapp AI knows your entire business model automatically.
              </p>
            )}
          </div>

          {/* Lead Pipeline Donut Breakdown */}
          <div className="rounded-2xl bg-white border border-[#EAE8E1] p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <PieChart className="w-4 h-4 text-[#128C4A]" />
                <h3 className="text-[14.5px] font-semibold tracking-tight text-[#171614]">
                  Lead Stages Breakdown
                </h3>
              </div>
              <span className="text-[11px] font-mono text-[#7D7A72]">{activeRange.label}</span>
            </div>

            {donutSegments.length > 0 ? (
              <div className="flex items-center gap-5">
                <div className="relative w-28 h-28 shrink-0">
                  <svg viewBox="0 0 110 110" className="w-full h-full -rotate-90">
                    <circle cx="55" cy="55" r="42" fill="none" stroke="#F0EFEA" strokeWidth="14" />
                    {donutSegments.map((seg) => (
                      <circle
                        key={seg.label}
                        cx="55"
                        cy="55"
                        r="42"
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="14"
                        strokeDasharray={`${seg.dash} ${seg.gap}`}
                        strokeDashoffset={-seg.offset}
                      />
                    ))}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-lg font-bold text-[#171614] tabular-nums">{totalTags}</span>
                    <span className="text-[9.5px] font-mono uppercase text-[#8E8B82]">Leads</span>
                  </div>
                </div>

                <div className="flex-1 space-y-2 min-w-0">
                  {analytics.tagBreakdown.slice(0, 5).map((item) => {
                    const pct = Math.round((item.count / totalTags) * 100);
                    return (
                      <div key={item.label} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-1.5 text-[#171614] font-medium truncate">
                            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                            {item.label}
                          </span>
                          <span className="font-mono text-[11px] text-[#66635B]">
                            {item.count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[#F3F2EE] overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${pct}%`, backgroundColor: item.color }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="py-5 text-center text-xs text-[#7D7A72]">
                Lead stage distribution appears automatically as chats come in.
              </div>
            )}
          </div>

          {/* Active Automations Quick Control */}
          <div className="rounded-2xl bg-white border border-[#EAE8E1] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#F0EFEA] flex items-center justify-between">
              <h3 className="text-[14px] font-semibold tracking-tight text-[#171614]">
                Automations ({automations.length})
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('automations')}
                className="text-xs font-medium text-[#128C4A] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Open studio</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="divide-y divide-[#F3F2EE]">
              {automations.slice(0, 4).map((auto) => (
                <div key={auto.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] font-medium text-[#171614] truncate">
                        {auto.name}
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#FAF9F6] border border-[#EAE8E1] text-[#7D7A72]">
                        {auto.hitCount || 0} hits
                      </span>
                    </div>
                    <p className="text-[11.5px] text-[#7D7A72] truncate mt-0.5">
                      {auto.triggerType === 'welcome'
                        ? 'Runs on first customer message'
                        : `Triggers: ${(auto.keywords || []).join(', ') || 'any'}`}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleAutomation(auto)}
                    aria-label={`Toggle ${auto.name}`}
                    className={`w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
                      auto.enabled ? 'bg-[#128C4A]' : 'bg-[#DDDAD2]'
                    }`}
                  >
                    <span
                      className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                        auto.enabled ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              ))}

              {automations.length === 0 && (
                <div className="p-5 text-center space-y-1.5">
                  <p className="text-xs text-[#7D7A72]">No visual automations yet.</p>
                  <button
                    type="button"
                    onClick={() => onNavigate('automations', 'new')}
                    className="text-xs font-semibold text-[#128C4A] hover:underline cursor-pointer"
                  >
                    + Build your first flow
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Quick Setup & Shortcuts */}
          <div className="rounded-2xl bg-white border border-[#EAE8E1] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-semibold tracking-tight text-[#171614]">
                Workspace Checklist
              </h3>
              <span className="text-[11px] font-mono text-[#7D7A72]">
                {completedSteps}/{setupSteps.length} done
              </span>
            </div>

            <div className="space-y-1.5">
              {setupSteps.map((step) => (
                <button
                  key={step.label}
                  type="button"
                  onClick={step.action}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-[#FAF9F6] hover:bg-[#F3F1EB] border border-[#F0EFEA] transition-colors text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                        step.done
                          ? 'bg-[#128C4A] text-white'
                          : 'bg-white border border-[#D9D6CE] text-transparent'
                      }`}
                    >
                      <Check className="w-2.5 h-2.5" />
                    </span>
                    <span
                      className={`text-[12px] truncate ${
                        step.done ? 'text-[#7D7A72] line-through' : 'text-[#171614] font-medium'
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>
                  <span className="text-[11px] font-medium text-[#128C4A] shrink-0">
                    {step.cta}
                  </span>
                </button>
              ))}
            </div>

            <div className="pt-2 border-t border-[#F0EFEA] grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => onNavigate('ai')}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-[#FAF9F6] hover:bg-[#F2F0EA] text-[11.5px] font-medium text-[#171614] transition-colors cursor-pointer"
              >
                <Bot className="w-3.5 h-3.5 text-[#128C4A]" />
                <span>Wapp AI</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('broadcast')}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-[#FAF9F6] hover:bg-[#F2F0EA] text-[11.5px] font-medium text-[#171614] transition-colors cursor-pointer"
              >
                <Radio className="w-3.5 h-3.5 text-[#128C4A]" />
                <span>Broadcast</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('team')}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-[#FAF9F6] hover:bg-[#F2F0EA] text-[11.5px] font-medium text-[#171614] transition-colors cursor-pointer"
              >
                <Users className="w-3.5 h-3.5 text-[#128C4A]" />
                <span>Team</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
