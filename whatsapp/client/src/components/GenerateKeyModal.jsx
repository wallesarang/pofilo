import React, { useState } from 'react';
import { Key, Copy, Check, X, ShieldAlert } from 'lucide-react';

export default function GenerateKeyModal({ isOpen, onClose, onCreateKey }) {
  const [keyName, setKeyName] = useState('Production Key');
  const [allowedDomains, setAllowedDomains] = useState('*');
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
      const res = await onCreateKey(keyName.trim() || 'Production Key', allowedDomains.trim() || '*');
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
    setAllowedDomains('*');
    setError(null);
    onClose();
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A1916]/50 backdrop-blur-sm animate-in fade-in"
      onClick={(e) => { if (e.target === e.currentTarget) handleClose(); }}
    >
      <div className="bg-white border border-[#E5E5E5] rounded-xl w-full max-w-md p-6 sm:p-7 shadow-2xl relative">
        <button
          onClick={handleClose}
          className="absolute top-5 right-5 text-[#8E8B82] hover:text-[#1A1916] transition-colors p-1"
        >
          <X className="w-5 h-5" />
        </button>

        {!createdKey ? (
          <div>
            <div className="flex items-center gap-2 mb-2 text-[#1A1916]">
              <div className="w-8 h-8 rounded-lg bg-[#F5F5F5] border border-[#E5E5E5] flex items-center justify-center">
                <Key className="w-4 h-4 text-[#1A1916]" />
              </div>
              <h3 className="text-[18px] font-semibold">Generate New API Key</h3>
            </div>
            <p className="text-[13px] text-[#6B6860] mb-5 leading-relaxed font-normal">
              Create a secret key to authenticate your server's requests to Whape.
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="font-mono text-[11px] text-[#6B6860] block mb-1.5 uppercase tracking-wider">
                  Key Identifier / Label
                </label>
                <input
                  type="text"
                  placeholder="e.g. Production Server, Staging, CLI"
                  value={keyName}
                  onChange={(e) => setKeyName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-[#E5E5E5] rounded-lg text-[13.5px] text-[#1A1916] outline-none focus:border-[#1A1916] transition-colors"
                  autoFocus
                />
              </div>

              <div>
                <label className="font-mono text-[11px] text-[#6B6860] block mb-1.5 uppercase tracking-wider">
                  Allowed Domains / Origins
                </label>
                <input
                  type="text"
                  placeholder="e.g. myapp.com, localhost:3000 (or * for all)"
                  value={allowedDomains}
                  onChange={(e) => setAllowedDomains(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-[#E5E5E5] rounded-lg font-mono text-[13px] text-[#1A1916] outline-none focus:border-[#1A1916] transition-colors"
                />
                <p className="text-[11px] text-[#8E8B82] mt-1">
                  Enforces server-side Origin &amp; Referer checks on all dispatches.
                </p>
              </div>

              {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-mono text-red-600">
                  {error}
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2 text-[13px] text-[#6B6860] hover:text-[#1A1916] transition-colors font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2 rounded-lg bg-[#1A1916] hover:bg-[#2C2B27] disabled:opacity-50 text-white text-[13px] font-medium transition-all shadow-sm"
                >
                  {loading ? 'Creating...' : 'Generate API Key'}
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-[#0F9B4B]">
              <div className="w-8 h-8 rounded-full bg-[#ECFBF3] border border-[rgba(37,211,102,0.3)] flex items-center justify-center">
                <Check className="w-4 h-4 text-[#0F9B4B]" />
              </div>
              <h3 className="text-[17px] font-semibold text-[#1A1916]">API Key Generated</h3>
            </div>

            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-amber-900 text-[12px] leading-relaxed">
              <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                Please copy your key now. For your security, this key will <strong>never be shown again</strong>.
              </span>
            </div>

            <div className="space-y-1.5">
              <label className="font-mono text-[10.5px] text-[#8E8B82] uppercase tracking-wider">
                Your Secret Key
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={createdKey}
                  className="w-full px-3 py-2 bg-[#FAFAFA] border border-[#E5E5E5] rounded-lg font-mono text-[12.5px] text-[#1A1916] select-all outline-none"
                />
                <button
                  onClick={handleCopy}
                  className="px-3.5 py-2 rounded-lg bg-[#1A1916] hover:bg-[#2C2B27] text-white font-mono text-xs flex items-center gap-1.5 transition-colors shrink-0 shadow-sm"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <div className="pt-3 border-t border-[#E5E5E5] flex justify-end">
              <button
                onClick={handleClose}
                className="px-5 py-2 rounded-lg bg-[#F5F5F5] hover:bg-[#EBEBEB] text-[#1A1916] text-[13px] font-medium transition-colors"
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
