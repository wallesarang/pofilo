import React, { useState, useEffect } from 'react';
import {
  Plus,
  Copy,
  Check,
  Trash2,
  Key,
  ShieldCheck,
  CheckCircle2,
  Smartphone,
  Sparkles,
  AlertTriangle,
  Edit3,
  X
} from 'lucide-react';
import { SkeletonCard } from './SkeletonLoader';

export default function ApiKeysManager({
  keys = [],
  loading = false,
  scope = 'whatsapp', // 'whatsapp' | 'ai'
  onCreateKey,
  onRevokeKey,
  onUpdateKey,
  hasOwnDevice = false
}) {
  const isAi = scope === 'ai';
  const [keyName, setKeyName] = useState('');
  const [createdKey, setCreatedKey] = useState(null);
  const [copiedNewKey, setCopiedNewKey] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingKeyId, setEditingKeyId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [savingName, setSavingName] = useState(false);

  useEffect(() => {
    try {
      localStorage.removeItem('wh_key_cache');
    } catch { }
  }, []);

  const scopedKeys = keys.filter((k) => {
    const kScope = k.scope || (String(k.key_prefix || '').startsWith('wh_ai_') ? 'ai' : 'whatsapp');
    return kScope === scope;
  });

  const handleCreate = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const defaultLabel = isAi ? 'Whape AI Key' : 'WhatsApp Send Key';
      const result = await onCreateKey(keyName.trim() || defaultLabel, scope);
      if (result && result.apiKey) {
        setCreatedKey(result.apiKey);
        setKeyName('');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveRename = async (id) => {
    if (!onUpdateKey || !editingName.trim()) {
      setEditingKeyId(null);
      return;
    }
    setSavingName(true);
    try {
      await onUpdateKey(id, { name: editingName.trim() });
      setEditingKeyId(null);
    } finally {
      setSavingName(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Create Key Card */}
      <div className="rounded-2xl border border-[#E5E3DC] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h3 className="text-sm font-semibold text-[#171614]">
              {isAi ? 'Create AI API Key' : 'Create WhatsApp API Key'}
            </h3>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#EDF9F2] text-[#128C4A] border border-[#CBEFD9]">
              <ShieldCheck className="w-3 h-3" />
              Salted Key Hash
            </span>
            {!isAi && (
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${
                  hasOwnDevice
                    ? 'bg-[#FAF9F6] text-[#171614] border-[#E5E3DC]'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                <Smartphone className="w-3 h-3" />
                {hasOwnDevice ? 'Send-Only · WhatsApp Ready' : 'Connect WhatsApp to send'}
              </span>
            )}
            {isAi && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#FAF9F6] text-[#171614] border border-[#E5E3DC]">
                <Sparkles className="w-3 h-3 text-[#128C4A]" />
                Scoped to /api/v1/ai/chat
              </span>
            )}
          </div>
          <span className="text-[11px] font-mono text-[#7D7A72]">
            {scopedKeys.length} active · {keys.length}/25 total
          </span>
        </div>

        <form onSubmit={handleCreate} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            placeholder={
              isAi
                ? 'Key name (e.g. Support Assistant, App Backend)'
                : 'Key name (e.g. Order Notifications, Backend Server)'
            }
            value={keyName}
            onChange={(e) => setKeyName(e.target.value)}
            className="flex-1 px-3.5 py-2.5 bg-[#FAF9F6] focus:bg-white border border-[#DEDCD4] rounded-xl text-xs text-[#171614] outline-none focus:border-[#171614] transition-all"
          />
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-5 py-2.5 rounded-xl bg-[#171614] hover:bg-[#2B2A27] disabled:opacity-50 text-white font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isSubmitting ? 'Generating...' : isAi ? 'Generate AI Key' : 'Generate WhatsApp Key'}</span>
          </button>
        </form>

        {/* Show-Once Generated Key Banner */}
        {createdKey && (
          <div className="p-4 rounded-xl bg-[#EDF9F2] border border-[#25D366]/45 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#128C4A] shrink-0" />
                <span className="text-xs font-semibold text-[#128C4A]">
                  Secret Key Created — copy it now (shown only once)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCreatedKey(null)}
                className="text-xs text-[#128C4A] hover:text-[#171614] font-medium cursor-pointer"
              >
                Dismiss
              </button>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={createdKey}
                className="w-full px-3 py-2 rounded-lg bg-white border border-[#25D366]/40 font-mono text-xs text-[#171614] select-all outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(createdKey);
                  setCopiedNewKey(true);
                  setTimeout(() => setCopiedNewKey(false), 2000);
                }}
                className="px-4 py-2 rounded-lg bg-[#171614] hover:bg-[#2B2A27] text-white font-medium text-xs inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                {copiedNewKey ? <Check className="w-3.5 h-3.5 text-[#25D366]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedNewKey ? 'Copied' : 'Copy Secret'}</span>
              </button>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-[#0F763E]">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>Protected with a unique per-key cryptographic salt. We never store raw keys in plaintext.</span>
            </div>
          </div>
        )}
      </div>

      {/* Keys List */}
      {loading && scopedKeys.length === 0 ? (
        <div className="grid grid-cols-1 gap-3">
          <SkeletonCard />
        </div>
      ) : scopedKeys.length === 0 ? (
        <div className="border border-dashed border-[#D8D5CC] rounded-2xl py-10 px-6 text-center bg-white">
          <div className="w-10 h-10 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] flex items-center justify-center mx-auto mb-2.5 text-[#7D7A72]">
            {isAi ? <Sparkles className="w-4.5 h-4.5" /> : <Key className="w-4.5 h-4.5" />}
          </div>
          <p className="text-sm font-semibold text-[#171614]">
            {isAi ? 'No AI API keys yet' : 'No WhatsApp API keys yet'}
          </p>
          <p className="text-xs text-[#7D7A72] mt-1">
            {isAi
              ? 'Generate a salted wh_ai_ key above to call Whape AI from your app.'
              : 'Generate a salted wh_live_ key above to send WhatsApp messages via REST API.'}
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#E5E3DC] bg-white divide-y divide-[#F0EFEA] overflow-hidden">
          {scopedKeys.map((k) => {
            const isEditing = editingKeyId === k.id;
            return (
              <div
                key={k.id}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAF9F6]/60 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                    isAi
                      ? 'bg-[#EDF9F2] border-[#CBEFD9] text-[#128C4A]'
                      : 'bg-[#FAF9F6] border-[#E5E3DC] text-[#171614]'
                  }`}>
                    {isAi ? <Sparkles className="w-4 h-4" /> : <Key className="w-4 h-4" />}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      {isEditing ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            className="px-2 py-0.5 rounded-md border border-[#171614] text-xs font-medium text-[#171614] outline-none w-44"
                            autoFocus
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveRename(k.id);
                              if (e.key === 'Escape') setEditingKeyId(null);
                            }}
                          />
                          <button
                            type="button"
                            disabled={savingName}
                            onClick={() => handleSaveRename(k.id)}
                            className="p-1 rounded bg-[#171614] text-white cursor-pointer"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingKeyId(null)}
                            className="p-1 rounded bg-[#F0EFEA] text-[#66635B] cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <span className="text-sm font-semibold text-[#171614] truncate">{k.name}</span>
                          {onUpdateKey && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingKeyId(k.id);
                                setEditingName(k.name || '');
                              }}
                              className="p-0.5 text-[#9A968C] hover:text-[#171614] cursor-pointer"
                              title="Rename key"
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                          )}
                        </>
                      )}

                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#FAF9F6] border border-[#E5E3DC] text-[#55524B]">
                        {k.salted ? 'Salted v2' : 'Active'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5 flex-wrap text-[11px] font-mono text-[#7D7A72]">
                      <code className="px-2 py-0.5 rounded bg-[#FAF9F6] border border-[#EAE8E1] text-[#171614]">
                        {k.key_prefix}••••••••
                      </code>
                      <span>Created {new Date(k.created_at).toLocaleDateString()}</span>
                      <span>·</span>
                      <span>Last used {k.last_used_at ? new Date(k.last_used_at).toLocaleDateString() : 'Never'}</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onRevokeKey(k.id)}
                  className="self-start sm:self-center inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-[#7D7A72] hover:text-red-600 hover:bg-red-50 border border-transparent hover:border-red-200 transition-colors cursor-pointer shrink-0"
                  title="Revoke Key"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Revoke</span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
