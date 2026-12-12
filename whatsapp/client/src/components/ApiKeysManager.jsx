import React, { useState } from 'react';
import {
  Plus,
  Copy,
  Check,
  Trash2,
  Edit3,
  X,
  Eye,
  EyeOff,
  Key,
  ShieldCheck,
  CheckCircle2,
  Terminal,
  Smartphone,
  Server
} from 'lucide-react';
import { SkeletonCard } from './SkeletonLoader';

export default function ApiKeysManager({ keys, loading, onCreateKey, onRevokeKey, onUpdateKey, hasOwnDevice = false }) {
  const [keyName, setKeyName] = useState('');
  const [allowedDomains, setAllowedDomains] = useState('*');
  const [createdKey, setCreatedKey] = useState(null);
  const [copiedKeyId, setCopiedKeyId] = useState(null);
  const [copiedNewKey, setCopiedNewKey] = useState(false);
  const [copiedCurl, setCopiedCurl] = useState(false);
  const [snippetTab, setSnippetTab] = useState('powershell');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [editingKeyId, setEditingKeyId] = useState(null);
  const [editingOriginValue, setEditingOriginValue] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [revealedKeyIds, setRevealedKeyIds] = useState(new Set());

  const getRawKeyForId = (k) => {
    if (k.raw_key) return k.raw_key;
    try {
      const cached = JSON.parse(localStorage.getItem('wh_key_cache') || '{}');
      if (cached[k.id]) return cached[k.id];
    } catch {}
    return k.key_prefix;
  };

  const toggleRevealKey = (id) => {
    setRevealedKeyIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const result = await onCreateKey(keyName.trim() || 'Production Key', allowedDomains.trim() || '*');
      if (result && result.apiKey) {
        setCreatedKey(result.apiKey);
        setKeyName('');
        setAllowedDomains('*');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopy = (textToCopy, id) => {
    if (!textToCopy) return;
    navigator.clipboard.writeText(textToCopy);
    setCopiedKeyId(id);
    setTimeout(() => setCopiedKeyId(null), 2000);
  };

  const handleStartEditOrigin = (k) => {
    setEditingKeyId(k.id);
    setEditingOriginValue(k.allowed_origins || '*');
  };

  const handleSaveEditOrigin = async (id) => {
    if (!onUpdateKey) return;
    setIsSavingEdit(true);
    try {
      await onUpdateKey(id, { allowed_origins: editingOriginValue.trim() || '*' });
      setEditingKeyId(null);
    } finally {
      setIsSavingEdit(false);
    }
  };

  const sampleKey = createdKey || (keys.length > 0 ? getRawKeyForId(keys[0]) : 'wh_live_your_api_key');
  const snippets = {
    powershell: `Invoke-RestMethod -Uri "https://wapi.5araang.in/api/v1/send" -Method Post -Headers @{ "X-API-Key" = "${sampleKey}" } -ContentType "application/json" -Body '{"phone":"+919876543210","message":"Hello from Whape!"}'`,
    curl: `curl -X POST https://wapi.5araang.in/api/v1/send -H "Content-Type: application/json" -H "X-API-Key: ${sampleKey}" -d '{"phone":"+919876543210","message":"Hello from Whape!"}'`,
    node: `await fetch("https://wapi.5araang.in/api/v1/send", {\n  method: "POST",\n  headers: { "Content-Type": "application/json", "X-API-Key": "${sampleKey}" },\n  body: JSON.stringify({ phone: "+919876543210", message: "Hello from Whape!" })\n});`
  };
  const activeSnippet = snippets[snippetTab];

  return (
    <div className="space-y-6">
      {/* Header & Routing Status Banner */}
      <div className="border border-[#E5E5E5] rounded-2xl p-6 bg-white shadow-2xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#1A1916]">
                API Keys
              </h2>
              <span className="text-xs font-mono font-medium px-2.5 py-0.5 rounded-full bg-[#F5F5F5] border border-[#E5E5E5] text-[#6B6860]">
                {keys.length} active
              </span>
              <span className={`inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold px-2.5 py-0.5 rounded-full border ${
                hasOwnDevice
                  ? 'bg-[#ECFBF3] text-[#0F9B4B] border-[#25D366]/30'
                  : 'bg-[#FAFAFA] text-[#6B6860] border-[#E5E5E5]'
              }`}>
                {hasOwnDevice ? <Smartphone className="w-3 h-3" /> : <Server className="w-3 h-3" />}
                {hasOwnDevice ? 'Bound to Your Own WhatsApp' : 'Routed via Shared Admin Pool'}
              </span>
            </div>
            <p className="text-[13px] text-[#6B6860] max-w-2xl">
              {hasOwnDevice
                ? 'Every key below is strictly isolated to your own connected WhatsApp session.'
                : 'Authenticate requests with the X-API-Key header. Connect your own WhatsApp to send directly from your number.'}
            </p>
          </div>
        </div>

        {/* Create New Key Bar */}
        <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-2 border-t border-[#F0F0F0]">
          <input
            type="text"
            placeholder="Key label (e.g. Production Backend)"
            value={keyName}
            onChange={(e) => setKeyName(e.target.value)}
            className="sm:col-span-5 px-3.5 py-2.5 bg-[#FAFAFA] focus:bg-white border border-[#E5E5E5] rounded-xl font-sans text-xs text-[#1A1916] outline-none focus:border-[#1A1916] transition-all"
          />
          <input
            type="text"
            placeholder="Allowed domains (* for any)"
            value={allowedDomains}
            onChange={(e) => setAllowedDomains(e.target.value)}
            className="sm:col-span-4 px-3.5 py-2.5 bg-[#FAFAFA] focus:bg-white border border-[#E5E5E5] rounded-xl font-mono text-xs text-[#1A1916] outline-none focus:border-[#1A1916] transition-all"
          />
          <button
            type="submit"
            disabled={isSubmitting}
            className="sm:col-span-3 px-4 py-2.5 rounded-xl bg-[#1A1916] hover:bg-[#2C2B27] disabled:opacity-50 text-white font-semibold text-xs flex items-center justify-center gap-1.5 shadow-xs transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isSubmitting ? 'Creating...' : 'Create API Key'}</span>
          </button>
        </form>

        {/* Freshly Created Key Alert */}
        {createdKey && (
          <div className="p-4 rounded-xl bg-[#ECFBF3] border border-[#25D366]/35 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#0F9B4B]" />
                <span className="text-xs font-semibold text-[#0F9B4B]">New Secret Key Generated — Copy it now</span>
              </div>
              <button
                onClick={() => setCreatedKey(null)}
                className="text-xs text-[#0F9B4B] hover:text-[#1A1916] font-medium cursor-pointer"
              >
                Dismiss
              </button>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={createdKey}
                className="w-full px-3 py-2 rounded-lg bg-white border border-[#25D366]/40 font-mono text-xs text-[#1A1916] select-all outline-none"
              />
              <button
                onClick={() => {
                  navigator.clipboard.writeText(createdKey);
                  setCopiedNewKey(true);
                  setTimeout(() => setCopiedNewKey(false), 2000);
                }}
                className="px-4 py-2 rounded-lg bg-[#1A1916] hover:bg-[#2C2B27] text-white font-medium text-xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                {copiedNewKey ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedNewKey ? 'Copied!' : 'Copy'}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* API Key Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : keys.length === 0 ? (
        <div className="border border-dashed border-[#D8D8D8] rounded-2xl py-12 px-6 text-center bg-white">
          <Key className="w-7 h-7 text-[#B0AEA8] mx-auto mb-2.5" />
          <p className="text-sm font-semibold text-[#1A1916]">No API keys yet</p>
          <p className="text-xs text-[#8E8B82] mt-1">Create your first API key above to start sending WhatsApp messages.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {keys.map((k) => {
            const fullKey = getRawKeyForId(k);
            const isRevealed = revealedKeyIds.has(k.id);
            const isEditing = editingKeyId === k.id;
            const isCopied = copiedKeyId === k.id;

            return (
              <div
                key={k.id}
                className="border border-[#E5E5E5] hover:border-[#CFCFCF] rounded-2xl p-5 bg-white shadow-2xs transition-all space-y-3.5"
              >
                {/* Row 1: Label + Meta + Revoke */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#F5F5F5] border border-[#E5E5E5] flex items-center justify-center text-[#1A1916]">
                      <Key className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-[#1A1916]">{k.name}</div>
                      <div className="text-[11px] font-mono text-[#8E8B82]">
                        Created {new Date(k.created_at).toLocaleDateString()} · Last used {k.last_used_at ? new Date(k.last_used_at).toLocaleDateString() : 'Never'}
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => onRevokeKey(k.id)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#8E8B82] hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                    title="Revoke Key"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Revoke</span>
                  </button>
                </div>

                {/* Row 2: Key Value + Copy/Reveal + Allowed Domains */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2 border-t border-[#F4F4F4]">
                  <div className="flex items-center gap-2 flex-wrap">
                    <code className="font-mono text-xs text-[#1A1916] bg-[#FAFAFA] px-3 py-1.5 rounded-lg border border-[#E5E5E5] select-all break-all">
                      {isRevealed ? fullKey : k.key_prefix}
                    </code>
                    <button
                      onClick={() => toggleRevealKey(k.id)}
                      className="p-1.5 rounded-lg border border-[#E5E5E5] text-[#6B6860] hover:text-[#1A1916] hover:bg-[#F5F5F5] transition-colors cursor-pointer"
                      title={isRevealed ? 'Hide key' : 'Reveal key'}
                    >
                      {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      onClick={() => handleCopy(fullKey, k.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        isCopied
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          : 'bg-[#1A1916] hover:bg-[#2C2B27] text-white'
                      }`}
                    >
                      {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{isCopied ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>

                  {/* Allowed Origins Inline Editor */}
                  <div className="flex items-center gap-2 text-xs">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#8E8B82] shrink-0" />
                    <span className="text-[#8E8B82]">Domains:</span>
                    {isEditing ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={editingOriginValue}
                          onChange={(e) => setEditingOriginValue(e.target.value)}
                          placeholder="*, myapp.com"
                          className="px-2 py-1 rounded-md border border-[#1A1916] font-mono text-[11px] text-[#1A1916] outline-none w-40"
                          autoFocus
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveEditOrigin(k.id);
                            if (e.key === 'Escape') setEditingKeyId(null);
                          }}
                        />
                        <button
                          onClick={() => handleSaveEditOrigin(k.id)}
                          disabled={isSavingEdit}
                          className="p-1 rounded bg-[#1A1916] text-white cursor-pointer"
                        >
                          <Check className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => setEditingKeyId(null)}
                          className="p-1 rounded bg-[#F0F0F0] text-[#6B6860] cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[11px] bg-[#F5F5F5] text-[#1A1916] px-2 py-0.5 rounded border border-[#E5E5E5]">
                          {k.allowed_origins || '*'}
                        </span>
                        <button
                          onClick={() => handleStartEditOrigin(k)}
                          className="p-1 text-[#8E8B82] hover:text-[#1A1916] rounded cursor-pointer"
                          title="Edit Allowed Domains"
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Quick Start Request Card */}
      <div className="border border-[#E5E5E5] rounded-2xl p-5 bg-[#1A1916] text-white space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Terminal className="w-3.5 h-3.5 text-[#25D366]" />
            <div className="flex items-center gap-1 bg-white/10 p-0.5 rounded-lg text-[11px] font-mono">
              {[
                { id: 'powershell', label: 'PowerShell' },
                { id: 'curl', label: 'cURL' },
                { id: 'node', label: 'Node.js' }
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSnippetTab(t.id)}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    snippetTab === t.id ? 'bg-white text-[#1A1916] font-semibold' : 'text-white/70 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <button
            onClick={() => {
              navigator.clipboard.writeText(activeSnippet);
              setCopiedCurl(true);
              setTimeout(() => setCopiedCurl(false), 2000);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-white transition-colors cursor-pointer"
          >
            {copiedCurl ? <Check className="w-3 h-3 text-[#25D366]" /> : <Copy className="w-3 h-3" />}
            <span>{copiedCurl ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
        <pre className="font-mono text-[11.5px] text-white/85 overflow-x-auto leading-relaxed whitespace-pre-wrap break-all">
          {activeSnippet}
        </pre>
      </div>
    </div>
  );
}
