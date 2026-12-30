import React, { useState } from 'react';
import { Key, Sparkles, Copy, Check, X, ShieldAlert } from 'lucide-react';

export default function GenerateKeyModal({ isOpen, onClose, onCreateKey, defaultScope = 'whatsapp' }) {
  const [keyName, setKeyName] = useState('Production Key');
  const [scope, setScope] = useState(defaultScope);
  const [createdKey, setCreatedKey] = useState(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const fallback = scope === 'ai' ? 'AI API Key' : 'WhatsApp Send Key';
      const res = await onCreateKey(keyName.trim() || fallback, scope);
      if (res && res.apiKey) {
        setCreatedKey(res.apiKey);
      } else {
        setError('Failed to generate key. Please try again.');
      }
    } catch (err) {
      setError(err.message || 'Error creating key');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (!createdKey) return;
    navigator.clipboard.writeText(createdKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleClose = () => {
    setCreatedKey(null);
    setKeyName('Production Key');
    setScope(defaultScope);
    setError(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A1916]/50 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="bg-white border border-[#E5E3DC] rounded-2xl w-full max-w-md p-6 shadow-2xl relative">
        <button
          type="button"
          onClick={handleClose}
          className="absolute top-5 right-5 text-[#8E8B82] hover:text-[#1A1916] transition-colors p-1 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {!createdKey ? (
          <div>
            <div className="flex items-center gap-2.5 mb-2 text-[#1A1916]">
              <div className="w-9 h-9 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] flex items-center justify-center">
                <Key className="w-4 h-4 text-[#1A1916]" />
              </div>
              <h3 className="text-base font-semibold">Generate Salted API Key</h3>
            </div>
            <p className="text-xs text-[#6B6860] mb-5 leading-relaxed">
              Keys are protected with a unique per-key cryptographic salt and never stored in plaintext.
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-[11px] font-semibold text-[#6B6860] block mb-1.5 uppercase tracking-wider">
                  Key Type
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setScope('whatsapp')}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      scope === 'whatsapp'
                        ? 'bg-[#171614] text-white border-[#171614]'
                        : 'bg-[#FAF9F6] text-[#171614] border-[#E5E3DC]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <Key className="w-3.5 h-3.5" />
                      <span>WhatsApp Send</span>
                    </div>
                    <p className={`text-[10.5px] mt-0.5 ${scope === 'whatsapp' ? 'text-white/70' : 'text-[#7D7A72]'}`}>
                      Send messages only
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setScope('ai')}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      scope === 'ai'
                        ? 'bg-[#171614] text-white border-[#171614]'
                        : 'bg-[#FAF9F6] text-[#171614] border-[#E5E3DC]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <Sparkles className="w-3.5 h-3.5 text-[#25D366]" />
                      <span>AI API Key</span>
                    </div>
                    <p className={`text-[10.5px] mt-0.5 ${scope === 'ai' ? 'text-white/70' : 'text-[#7D7A72]'}`}>
                      Whape AI completions
                    </p>
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-[#6B6860] block mb-1.5 uppercase tracking-wider">
                  Key Label
                </label>
                <input
                  type="text"
                  placeholder={scope === 'ai' ? 'e.g. App AI Assistant' : 'e.g. Production Backend'}
                  value={keyName}
                  onChange={(e) => setKeyName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#FAF9F6] focus:bg-white border border-[#DEDCD4] rounded-xl text-xs text-[#1A1916] outline-none focus:border-[#1A1916]"
                  autoFocus
                />
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-600">
                  {error}
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2 text-xs text-[#6B6860] hover:text-[#1A1916] font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2.5 rounded-xl bg-[#1A1916] hover:bg-[#2C2B27] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                >
                  {loading ? 'Creating...' : 'Generate Key'}
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-[#0F9B4B]">
              <div className="w-8 h-8 rounded-full bg-[#ECFBF3] border border-[#CBEFD9] flex items-center justify-center">
                <Check className="w-4 h-4 text-[#0F9B4B]" />
              </div>
              <h3 className="text-base font-semibold text-[#1A1916]">API Key Generated</h3>
            </div>

            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-amber-900 text-xs leading-relaxed">
              <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                Copy this secret key now. For security, it is stored as a salted hash and <strong>will never be shown again</strong>.
              </span>
            </div>

            <div className="space-y-1.5">
              <label className="font-mono text-[10.5px] text-[#8E8B82] uppercase tracking-wider">
                Secret Key
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={createdKey}
                  className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E5E3DC] rounded-xl font-mono text-xs text-[#1A1916] select-all outline-none"
                />
                <button
                  type="button"
                  onClick={handleCopy}
                  className="px-3.5 py-2 rounded-xl bg-[#1A1916] hover:bg-[#2C2B27] text-white font-mono text-xs inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <div className="pt-3 border-t border-[#EAE8E1] flex justify-end">
              <button
                type="button"
                onClick={handleClose}
                className="px-5 py-2 rounded-xl bg-[#F5F5F5] hover:bg-[#EBEBEB] text-[#1A1916] text-xs font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
