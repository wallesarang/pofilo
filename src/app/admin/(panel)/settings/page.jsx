'use client';
import { useState, useEffect } from 'react';
import LoginAlertsPanel from '@/components/admin/LoginAlertsPanel';

export default function AdminSettings() {
  // Password change state
  const [current, setCurrent]   = useState('');
  const [newPass, setNewPass]   = useState('');
  const [confirm, setConfirm]   = useState('');
  const [status, setStatus]     = useState('idle');
  const [message, setMessage]   = useState('');
  const [newValue, setNewValue] = useState('');

  // Trusted Brands state
  const [brandsText, setBrandsText]     = useState('');
  const [savingBrands, setSavingBrands] = useState(false);
  const [brandsMessage, setBrandsMessage] = useState('');
  const [loadingBrands, setLoadingBrands] = useState(true);

  // IP Blocking state
  const [blockedIps, setBlockedIps] = useState([]);
  const [loadingIps, setLoadingIps] = useState(true);
  const [ipName, setIpName] = useState('');
  const [ipVal, setIpVal] = useState('');
  const [ipMessage, setIpMessage] = useState('');
  const [savingIp, setSavingIp] = useState(false);

  // Monetization & Ad settings state
  const [adEnabled, setAdEnabled] = useState(true);
  const [adDuration, setAdDuration] = useState('5');
  const [adProvider, setAdProvider] = useState('Google AdSense / Rewarded Web');
  const [publisherId, setPublisherId] = useState('');
  const [payoutAddress, setPayoutAddress] = useState('');
  const [savingAdSettings, setSavingAdSettings] = useState(false);
  const [adSettingsMsg, setAdSettingsMsg] = useState('');

  // Live Visitor Webhook & WSS settings state
  const [webhookEnabled, setWebhookEnabled] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');
  const [savingWebhook, setSavingWebhook] = useState(false);
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [webhookMsg, setWebhookMsg] = useState('');

  useEffect(() => {
    // Load brands
    fetch('/api/settings?key=trusted_brands')
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data?.value && Array.isArray(data.value)) {
          setBrandsText(data.value.join(', '));
        }
        setLoadingBrands(false);
      })
      .catch(() => setLoadingBrands(false));

    // Load blocked IPs
    fetch('/api/settings?key=blocked_ips')
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data?.value && Array.isArray(data.value)) {
          setBlockedIps(data.value);
        }
        setLoadingIps(false);
      })
      .catch(() => setLoadingIps(false));

    // Load monetization config
    fetch('/api/settings?key=monetization_config')
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data?.value && typeof data.value === 'object') {
          if (data.value.adEnabled !== undefined) setAdEnabled(data.value.adEnabled);
          if (data.value.adDuration) setAdDuration(data.value.adDuration);
          if (data.value.adProvider) setAdProvider(data.value.adProvider);
          if (data.value.publisherId) setPublisherId(data.value.publisherId);
          if (data.value.payoutAddress) setPayoutAddress(data.value.payoutAddress);
        }
      })
      .catch(() => {});

    // Load live visitor webhook config
    fetch('/api/settings?key=visitor_webhook')
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data?.value && typeof data.value === 'object') {
          if (data.value.enabled !== undefined) setWebhookEnabled(Boolean(data.value.enabled));
          if (data.value.url) setWebhookUrl(data.value.url);
          if (data.value.secret) setWebhookSecret(data.value.secret);
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');

    if (newPass !== confirm) {
      setStatus('error');
      setMessage('New passwords do not match.');
      return;
    }
    if (newPass.length < 12) {
      setStatus('error');
      setMessage('New password must be at least 12 characters.');
      return;
    }

    setStatus('loading');
    const res = await fetch('/api/admin/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword: current, newPassword: newPass }),
    });

    const data = await res.json();
    if (res.ok) {
      setStatus('success');
      setNewValue('');
      setMessage(data.message);
      setCurrent(''); setNewPass(''); setConfirm('');
    } else {
      setStatus('error');
      setMessage(data.error || 'Something went wrong.');
    }
  };

  const handleSaveBrands = async (e) => {
    e.preventDefault();
    setSavingBrands(true);
    setBrandsMessage('');

    // Parse comma-separated text into a clean array of upper-cased trimmed strings
    const parsedBrands = brandsText
      .split(',')
      .map(b => b.trim())
      .filter(b => b.length > 0);

    const res = await fetch('/api/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: 'trusted_brands', value: parsedBrands }),
    });

    if (res.ok) {
      setBrandsMessage('Brands updated successfully!');
    } else {
      setBrandsMessage('Failed to update brands. Please try again.');
    }
    setSavingBrands(false);
  };

  const saveBlockedIps = async (newIpsList) => {
    setSavingIp(true);
    setIpMessage('');
    const res = await fetch('/api/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: 'blocked_ips', value: newIpsList }),
    });

    if (res.ok) {
      setBlockedIps(newIpsList);
      setIpMessage('IP blocking list updated successfully!');
      setTimeout(() => setIpMessage(''), 3000);
    } else {
      setIpMessage('Failed to update IP blocking list. Please try again.');
    }
    setSavingIp(false);
  };

  const handleAddIp = async (e) => {
    e.preventDefault();
    if (!ipName.trim() || !ipVal.trim()) return;

    // Validate IP address format (simple regex check for IPv4 or IPv6)
    const ipPattern = /^([0-9a-fA-F:.]+)$/;
    if (!ipPattern.test(ipVal.trim())) {
      setIpMessage('Please enter a valid IP address.');
      return;
    }

    // Check for duplicates
    if (blockedIps.some(item => item.ip.trim() === ipVal.trim())) {
      setIpMessage('This IP address is already blocked.');
      return;
    }

    const updatedIpsList = [...blockedIps, { name: ipName.trim(), ip: ipVal.trim() }];
    await saveBlockedIps(updatedIpsList);
    setIpName('');
    setIpVal('');
  };

  const handleDeleteIp = async (ipToDelete) => {
    const updatedIpsList = blockedIps.filter(item => item.ip !== ipToDelete);
    await saveBlockedIps(updatedIpsList);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-5xl">
      {/* Left Column: Admin Credentials & IP Blocking */}
      <div className="w-full flex flex-col gap-8">
        {/* Admin Credentials */}
        <div>
          <h1 className="text-white font-black text-2xl tracking-tight mb-1">Settings</h1>
          <p className="text-white/30 text-sm mb-8">Manage your admin credentials.</p>

          <div className="bg-[#111] border border-white/5 rounded-2xl p-6">
            <h2 className="text-white font-bold text-base mb-1">Change Password</h2>
            <p className="text-white/30 text-xs mb-5">
              After changing, update <code className="text-[#ff6b1a] bg-white/5 px-1.5 py-0.5 rounded">ADMIN_PASSWORD</code> in your <code className="text-[#ff6b1a] bg-white/5 px-1.5 py-0.5 rounded">.env.local</code> file and redeploy.
            </p>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] text-white/40 tracking-[0.3em] uppercase">Current Password</label>
                <input
                  type="password"
                  value={current}
                  onChange={(e) => setCurrent(e.target.value)}
                  required
                  placeholder="Enter current password"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm placeholder-white/20 focus:outline-none focus:border-[#ff6b1a]/50 transition-colors"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] text-white/40 tracking-[0.3em] uppercase">New Password</label>
                <input
                  type="password"
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  required
                  placeholder="Min. 8 characters"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm placeholder-white/20 focus:outline-none focus:border-[#ff6b1a]/50 transition-colors"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] text-white/40 tracking-[0.3em] uppercase">Confirm New Password</label>
                <input
                  type="password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  required
                  placeholder="Repeat new password"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm placeholder-white/20 focus:outline-none focus:border-[#ff6b1a]/50 transition-colors"
                />
              </div>

              {message && (
                <div className={`rounded-xl px-4 py-3 text-sm ${status === 'success' ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'}`}>
                  {message}
                </div>
              )}

              {status === 'success' && newValue && (
                <div className="bg-[#ff6b1a]/10 border border-[#ff6b1a]/20 rounded-xl px-4 py-3">
                  <p className="text-[10px] text-[#ff6b1a] tracking-widest uppercase mb-2">Set this in .env.local</p>
                  <code className="text-white font-mono text-sm break-all">ADMIN_PASSWORD={newValue}</code>
                </div>
              )}

              <button
                type="submit"
                disabled={status === 'loading'}
                className="w-full bg-[#ff6b1a] text-black font-bold py-3 rounded-xl text-sm uppercase tracking-widest hover:bg-[#ff8c42] transition-colors disabled:opacity-50 disabled:cursor-not-allowed mt-1"
              >
                {status === 'loading' ? 'Verifying…' : 'Change Password'}
              </button>
            </form>
          </div>
        </div>

        {/* IP Blocking */}
        <div>
          <h1 className="text-white font-black text-2xl tracking-tight mb-1">IP Blocking</h1>
          <p className="text-white/30 text-sm mb-8">Exclude specific IPs from Clarity tracking.</p>

          <div className="bg-[#111] border border-white/5 rounded-2xl p-6">
            <h2 className="text-white font-bold text-base mb-1">Exclude IP Address</h2>
            <p className="text-white/30 text-xs mb-5">
              Prevent specific visits (like your team members) from cluttering Clarity dashboards.
            </p>

            <form onSubmit={handleAddIp} className="flex flex-col gap-4 mb-6">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] text-white/40 tracking-[0.3em] uppercase">Friendly Name</label>
                <input
                  type="text"
                  value={ipName}
                  onChange={(e) => setIpName(e.target.value)}
                  placeholder="e.g. My Laptop, Office WiFi"
                  required
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm placeholder-white/20 focus:outline-none focus:border-[#ff6b1a]/50 transition-colors"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] text-white/40 tracking-[0.3em] uppercase">IP Address</label>
                <input
                  type="text"
                  value={ipVal}
                  onChange={(e) => setIpVal(e.target.value)}
                  placeholder="e.g. 157.51.216.190"
                  required
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm placeholder-white/20 focus:outline-none focus:border-[#ff6b1a]/50 transition-colors"
                />
              </div>

              {ipMessage && (
                <div className={`rounded-xl px-4 py-3 text-sm ${ipMessage.includes('successfully') ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'}`}>
                  {ipMessage}
                </div>
              )}

              <button
                type="submit"
                disabled={savingIp || !ipName.trim() || !ipVal.trim()}
                className="w-full bg-[#ff6b1a] text-black font-bold py-3 rounded-xl text-sm uppercase tracking-widest hover:bg-[#ff8c42] transition-colors disabled:opacity-50 mt-1 cursor-pointer"
              >
                {savingIp ? 'Adding...' : 'Add IP Address'}
              </button>
            </form>

            {/* List of Blocked IPs */}
            <div className="border-t border-white/5 pt-6">
              <h3 className="text-white font-bold text-sm mb-3">Blocked IP Addresses</h3>
              {loadingIps ? (
                <div className="text-white/20 text-xs py-2 animate-pulse">Loading blocked IPs...</div>
              ) : blockedIps.length === 0 ? (
                <div className="text-white/20 text-xs py-4 text-center border border-dashed border-white/5 rounded-xl">
                  No IP addresses are currently blocked.
                </div>
              ) : (
                <div className="flex flex-col gap-2 max-h-60 overflow-y-auto pr-1">
                  {blockedIps.map((item) => (
                    <div
                      key={item.ip}
                      className="flex items-center justify-between bg-white/[0.02] border border-white/5 rounded-xl px-4 py-3 hover:border-white/10 transition-colors"
                    >
                      <div>
                        <h4 className="text-white text-sm font-semibold">{item.name}</h4>
                        <p className="text-white/40 text-xs font-mono">{item.ip}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteIp(item.ip)}
                        disabled={savingIp}
                        className="text-white/20 hover:text-red-500 hover:bg-red-500/10 p-2 rounded-lg transition-all cursor-pointer"
                        title="Remove IP block"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="3 6 5 6 21 6"></polyline>
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                          <line x1="10" y1="11" x2="10" y2="17"></line>
                          <line x1="14" y1="11" x2="14" y2="17"></line>
                        </svg>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Right Column: Branding */}
      <div className="w-full">
        <h1 className="text-white font-black text-2xl tracking-tight mb-1">Branding</h1>
        <p className="text-white/30 text-sm mb-8">Configure public display settings.</p>

        <div className="bg-[#111] border border-white/5 rounded-2xl p-6 mb-8">
          <h2 className="text-white font-bold text-base mb-1">Trusted By Marquee</h2>
          <p className="text-white/30 text-xs mb-5">
            Manage the brand names, domain names, or product logos that loop in the infinite marquee on the homepage.
          </p>

          {loadingBrands ? (
            <div className="text-white/20 text-sm py-4 animate-pulse">Loading brands configuration…</div>
          ) : (
            <form onSubmit={handleSaveBrands} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] text-white/40 tracking-[0.3em] uppercase">Brands List (Comma Separated)</label>
                <textarea
                  value={brandsText}
                  onChange={(e) => setBrandsText(e.target.value)}
                  placeholder="DANLIYA, COCOTHAI, HOUSE OF DRAPES, KALMEYI"
                  rows={4}
                  required
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm placeholder-white/20 focus:outline-none focus:border-[#ff6b1a]/50 transition-colors resize-none"
                />
              </div>

              {brandsMessage && (
                <div className={`rounded-xl px-4 py-3 text-sm ${brandsMessage.includes('successfully') ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'}`}>
                  {brandsMessage}
                </div>
              )}

              <button
                type="submit"
                disabled={savingBrands}
                className="w-full bg-[#ff6b1a] text-black font-bold py-3 rounded-xl text-sm uppercase tracking-widest hover:bg-[#ff8c42] transition-colors disabled:opacity-50 mt-1 cursor-pointer"
              >
                {savingBrands ? 'Saving…' : 'Save Brands'}
              </button>
            </form>
          )}
        </div>

        {/* Free Utilities Monetization Settings */}
        <h1 className="text-white font-black text-2xl tracking-tight mb-1">Monetization</h1>
        <p className="text-white/30 text-sm mb-8">Configure rewarded ads & payout accounts for free tools.</p>

        <div className="bg-[#111] border border-white/5 rounded-2xl p-6">
          <h2 className="text-white font-bold text-base mb-1">Rewarded Ad Gateway</h2>
          <p className="text-white/30 text-xs mb-5">
            Configure the 5-second sponsor ad that displays when visitors download files from QR Code Studio and PDF Studio.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSavingAdSettings(true);
              setAdSettingsMsg('');
              fetch('/api/settings', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  key: 'monetization_config',
                  value: { adEnabled, adDuration, adProvider, publisherId, payoutAddress }
                })
              }).finally(() => {
                setSavingAdSettings(false);
                setAdSettingsMsg('Monetization settings saved successfully.');
                setTimeout(() => setAdSettingsMsg(''), 3500);
              });
            }}
            className="flex flex-col gap-4"
          >
            {/* Active Toggle */}
            <div className="flex items-center justify-between p-3.5 rounded-xl bg-white/[0.02] border border-white/5">
              <div>
                <p className="text-xs font-bold text-white uppercase tracking-wider">Gateway Status</p>
                <p className="text-[11px] text-white/40">Enable rewarded sponsor modal before download</p>
              </div>
              <button
                type="button"
                onClick={() => setAdEnabled(!adEnabled)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  adEnabled ? 'bg-emerald-500 text-black' : 'bg-white/10 text-white/40'
                }`}
              >
                {adEnabled ? 'ACTIVE' : 'PAUSED'}
              </button>
            </div>

            {/* Duration */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] text-white/40 tracking-[0.3em] uppercase">Ad Countdown Duration</label>
              <select
                value={adDuration}
                onChange={(e) => setAdDuration(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white text-xs outline-none focus:border-[#ff6b1a]/50"
              >
                <option value="3">3 Seconds (Fast)</option>
                <option value="5">5 Seconds (Recommended)</option>
                <option value="10">10 Seconds</option>
              </select>
            </div>

            {/* Provider */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] text-white/40 tracking-[0.3em] uppercase">Ad Provider Engine</label>
              <select
                value={adProvider}
                onChange={(e) => setAdProvider(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white text-xs outline-none focus:border-[#ff6b1a]/50"
              >
                <option value="Google AdSense / Rewarded Web">Google AdSense / Rewarded Web</option>
                <option value="Adsterra Web Rewarded">Adsterra Web Rewarded</option>
                <option value="Direct Sponsor Showcase">Direct Sponsor Showcase</option>
              </select>
            </div>

            {/* Payout Account */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] text-white/40 tracking-[0.3em] uppercase">Payout Account (UPI / PayPal)</label>
              <input
                type="text"
                value={payoutAddress}
                onChange={(e) => setPayoutAddress(e.target.value)}
                placeholder="e.g. username@upi or paypal@domain.com"
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white text-xs placeholder-white/20 outline-none focus:border-[#ff6b1a]/50 font-mono"
              />
            </div>

            {adSettingsMsg && (
              <div className="rounded-xl px-4 py-2.5 text-xs bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                {adSettingsMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={savingAdSettings}
              className="w-full bg-[#ff6b1a] text-black font-bold py-3 rounded-xl text-sm uppercase tracking-widest hover:bg-[#ff8c42] transition-colors mt-2 cursor-pointer disabled:opacity-50"
            >
              {savingAdSettings ? 'Saving…' : 'Save Monetization Settings'}
            </button>
          </form>
        </div>

        {/* Live Visitor Webhook & WSS Alerts */}
        <div className="bg-[#111] border border-white/5 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-white text-sm font-semibold">Live Visitor Webhook &amp; WSS</h2>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/20 font-semibold">
              0 Polling CPU
            </span>
          </div>
          <p className="text-white/30 text-xs mb-5">
            Instant visitor alerts (location, IP, device, source &amp; page) push to your admin dashboard over WSS. Optionally forward every visit to Discord, Slack, or your own webhook URL.
          </p>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSavingWebhook(true);
              setWebhookMsg('');
              try {
                const res = await fetch('/api/settings', {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    key: 'visitor_webhook',
                    value: {
                      enabled: webhookEnabled,
                      url: webhookUrl.trim(),
                      secret: webhookSecret.trim(),
                    },
                  }),
                });
                if (res.ok) {
                  setWebhookMsg('Webhook settings saved! Changes take effect within 60 seconds.');
                } else {
                  setWebhookMsg('Failed to save webhook settings.');
                }
              } catch {
                setWebhookMsg('Error saving webhook settings.');
              } finally {
                setSavingWebhook(false);
              }
            }}
            className="flex flex-col gap-4"
          >
            <div className="flex items-center justify-between p-3.5 rounded-xl bg-white/[0.02] border border-white/5">
              <div>
                <p className="text-xs font-bold text-white uppercase tracking-wider">Webhook Forwarding</p>
                <p className="text-[11px] text-white/40">Auto-formatted for Discord, Slack, or custom JSON endpoints</p>
              </div>
              <button
                type="button"
                onClick={() => setWebhookEnabled(!webhookEnabled)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  webhookEnabled ? 'bg-emerald-500 text-black' : 'bg-white/10 text-white/40'
                }`}
              >
                {webhookEnabled ? 'ENABLED' : 'OFF'}
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] text-white/40 tracking-[0.3em] uppercase">Webhook URL</label>
              <input
                type="url"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://discord.com/api/webhooks/... or https://your-server.com/hook"
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white text-xs placeholder-white/20 outline-none focus:border-[#ff6b1a]/50 font-mono"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] text-white/40 tracking-[0.3em] uppercase">Optional Secret Header (X-Webhook-Secret)</label>
              <input
                type="text"
                value={webhookSecret}
                onChange={(e) => setWebhookSecret(e.target.value)}
                placeholder="Optional shared secret for custom endpoints"
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white text-xs placeholder-white/20 outline-none focus:border-[#ff6b1a]/50 font-mono"
              />
            </div>

            {webhookMsg && (
              <div className="rounded-xl px-4 py-2.5 text-xs bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                {webhookMsg}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5 mt-1">
              <button
                type="submit"
                disabled={savingWebhook}
                className="flex-1 bg-[#ff6b1a] text-black font-bold py-3 rounded-xl text-xs uppercase tracking-widest hover:bg-[#ff8c42] transition-colors cursor-pointer disabled:opacity-50"
              >
                {savingWebhook ? 'Saving…' : 'Save Webhook'}
              </button>
              <button
                type="button"
                disabled={testingWebhook}
                onClick={async () => {
                  setTestingWebhook(true);
                  setWebhookMsg('');
                  try {
                    const res = await fetch('/api/admin/realtime-config', { method: 'POST' });
                    const data = await res.json();
                    if (res.ok && data.ok) {
                      const parts = [
                        `WSS: ${data.wssSent ? 'Delivered' : 'Not sent'}`,
                        webhookEnabled && webhookUrl.trim()
                          ? `Webhook: ${data.webhookSent ? `OK (${data.webhookStatus})` : `Failed (${data.webhookError || 'error'})`}`
                          : 'Webhook: Off',
                      ];
                      setWebhookMsg(parts.join(' · '));
                    } else {
                      setWebhookMsg('Test failed. Check admin session.');
                    }
                  } catch {
                    setWebhookMsg('Test request failed.');
                  } finally {
                    setTestingWebhook(false);
                  }
                }}
                className="px-4 py-3 rounded-xl bg-white/5 border border-white/10 hover:border-white/25 text-white text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50"
              >
                {testingWebhook ? 'Testing…' : 'Test WSS & Webhook'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <LoginAlertsPanel />
    </div>
  );
}
