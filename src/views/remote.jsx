'use client';

import { useState, useEffect } from 'react';
import { FiCopy, FiCheck, FiDownload, FiSmartphone, FiCpu, FiCloud, FiLock, FiTerminal, FiBookOpen } from 'react-icons/fi';
import TrackedLink from '@/components/TrackedLink';
import Cursor from '@/components/Cursor';

export default function RemoteView() {
  const [dbSettings, setDbSettings] = useState({
    apkUrl: 'https://backup.sarang-space.site/apks/remote.apk',
    cnameDomain: 'https://yourdomain.com',
    agentUser: '',
    agentPassword: '',
    deviceName: 'MyDesktop',
  });

  const [formValues, setFormValues] = useState({
    cnameDomain: '',
    agentUser: '',
    agentPassword: '',
    deviceName: '',
  });

  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch('/api/settings?key=remote_connect_settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.value) {
          setDbSettings({
            ...data.value,
            apkUrl: data.value.apkUrl || 'https://backup.sarang-space.site/apks/remote.apk',
          });
          setFormValues({
            cnameDomain: data.value.cnameDomain || 'https://yourdomain.com',
            agentUser: '', // Secured dummy default
            agentPassword: '', // Secured dummy default
            deviceName: data.value.deviceName || 'MyDesktop',
          });
        } else {
          setFormValues({
            cnameDomain: 'https://yourdomain.com',
            agentUser: '',
            agentPassword: '',
            deviceName: 'MyDesktop',
          });
        }
        setLoading(false)
      })
      .catch(() => {
        setFormValues({
          cnameDomain: 'https://yourdomain.com',
          agentUser: '',
          agentPassword: '',
          deviceName: 'MyDesktop',
        });
        setLoading(false);
      });
  }, []);

  const envText = `# Desktop Agent Environment Configuration
PORT=9678
NODE_ENV=production

# JWT Secrets (Run "node generate-secrets.js" to populate these automatically with secure keys)
JWT_ACCESS_SECRET=
JWT_REFRESH_SECRET=
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_EXPIRY=7d

# User Login Setup (Customize these credentials for pairing)
AGENT_USER=${formValues.agentUser || 'admin'}
AGENT_PASSWORD=${formValues.agentPassword || 'admin@123'}

# Device Configuration
DEVICE_NAME=${formValues.deviceName || 'MyDesktop'}
DEVICE_ID=

# Private Service Domain Config
CUSTOM_URL=${formValues.cnameDomain || 'https://yourdomain.com'}
USE_CLOUDFLARE_TUNNEL=false

# Screen Capture
DEFAULT_FPS=30
DEFAULT_QUALITY=high

# File Manager
MAX_UPLOAD_SIZE_MB=50000000

# Security
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX=1000
SESSION_EXPIRY_DAYS=7`;

  const handleCopy = () => {
    navigator.clipboard.writeText(envText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#080808]">
        <div className="w-8 h-8 border-4 border-[#ff6b1a]/20 border-t-[#ff6b1a] rounded-full animate-spin" />
      </main>
    );
  }

  const apkUrl = dbSettings.apkUrl || '';
  const qrCodeUrl = apkUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(apkUrl)}&color=ffffff&bgcolor=0e0e0e`
    : null;

  return (
    <main className="min-h-screen pt-32 pb-20 px-6 md:px-20 flex flex-col items-center justify-center relative overflow-hidden bg-[#080808]">
      <Cursor />
      
      {/* Background glow overlay */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-[#ff6b1a]/5 rounded-full blur-[120px] pointer-events-none" />

      <div className="relative z-10 max-w-6xl w-full space-y-12">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto space-y-4">
          <div className="w-16 h-16 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-center mx-auto mb-2">
            <FiSmartphone size={32} className="text-[#ff6b1a]" />
          </div>
          <h1 className="text-white text-4xl md:text-6xl font-black tracking-tight leading-none">
            RemoteConnect <br/>
            <span className="text-white/30 text-3xl md:text-5xl font-extrabold">Desktop & Mobile Link</span>
          </h1>
          <p className="text-white/50 text-sm font-light leading-relaxed">
            RemoteConnect is a robust, production-ready, open-source remote desktop, background input injector, and file manager suite. Setup the Android client and Windows agent below.
          </p>
        </div>

        {/* Dynamic Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          
          {/* Left Side: Setup Guide & Download Cards */}
          <div className="space-y-6">
            
            {/* Step-by-Step Instructions */}
            <div className="bg-white/[0.02] border border-white/5 rounded-3xl p-6 space-y-6">
              <h2 className="text-white font-bold text-lg flex items-center gap-2 border-b border-white/5 pb-3">
                <FiBookOpen className="text-[#ff6b1a]" />
                Setup Guide
              </h2>

              <div className="space-y-6">
                {/* Step 1 */}
                <div className="flex gap-4">
                  <div className="shrink-0 w-8 h-8 rounded-xl bg-sky-500/10 flex items-center justify-center text-sky-400 text-xs font-bold font-mono">
                    01
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-white font-bold text-sm">Download Mobile App</h3>
                    <p className="text-white/40 text-xs leading-relaxed">
                      Download the APK build using the card below or scan the QR Code on your Android device to install the client.
                    </p>
                  </div>
                </div>

                {/* Step 2 */}
                <div className="flex gap-4">
                  <div className="shrink-0 w-8 h-8 rounded-xl bg-purple-500/10 flex items-center justify-center text-purple-400 text-xs font-bold font-mono">
                    02
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-white font-bold text-sm">Configure Cloudflare Tunnel (CNAME)</h3>
                    <p className="text-white/40 text-xs leading-relaxed">
                      Go to Cloudflare Zero Trust Dashboard → Networks → Tunnels. Create a tunnel, download the Windows <code>cloudflared.exe</code> agent, and run the service installation command provided by Cloudflare: <code className="block mt-1 p-1 bg-white/5 rounded text-[9px] text-purple-300">cloudflared.exe service install YOUR_TOKEN</code> Then, add a Public Hostname mapping your domain (e.g., <code>{formValues.cnameDomain || 'yourdomain.com'}</code>) to your local agent service <code>http://localhost:9678</code>.
                    </p>
                  </div>
                </div>

                {/* Step 3 */}
                <div className="flex gap-4">
                  <div className="shrink-0 w-8 h-8 rounded-xl bg-green-500/10 flex items-center justify-center text-green-400 text-xs font-bold font-mono">
                    03
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-white font-bold text-sm">Deploy Agent Server (Windows Host)</h3>
                    <p className="text-white/40 text-xs leading-relaxed">
                      Download and run our 1-click auto-installer <code>setup-agent.bat</code> (run as Administrator) to automate dependencies, cloning, secrets, and autostart registration. Or set it up manually using the interactive <code>.env</code> file generated on the right.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Download Client & Scan QR Code */}
            <div className="bg-white/[0.02] border border-white/5 rounded-3xl p-6 flex flex-col md:flex-row items-center gap-6">
              <div className="flex-1 space-y-4 text-center md:text-left">
                <h3 className="text-white text-lg font-bold">Android APK Client</h3>
                <p className="text-white/40 text-xs leading-relaxed">
                  Install the latest package build directly. Ensure you allow installations from unknown sources in your device security settings.
                </p>
                
                {apkUrl ? (
                  <TrackedLink
                    href={apkUrl}
                    isExternal={true}
                    target="_blank"
                    rel="noopener noreferrer"
                    label="Open Source Download"
                    className="inline-flex items-center gap-2 bg-white text-black hover:opacity-90 px-6 py-3 rounded-xl font-bold text-xs uppercase tracking-widest transition-all cursor-pointer"
                  >
                    <FiDownload size={14} />
                    Download APK Client
                  </TrackedLink>
                ) : (
                  <p className="text-yellow-500/60 text-xs italic">
                    APK build is currently being updated. Please check back shortly.
                  </p>
                )}
              </div>

              {qrCodeUrl ? (
                <div className="bg-[#0e0e0e] p-4 border border-white/10 rounded-2xl flex flex-col items-center gap-2 shrink-0 select-none">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={qrCodeUrl} alt="APK Download QR Code" className="w-[120px] h-[120px] rounded-lg" />
                  <span className="text-[9px] text-white/40 tracking-wider uppercase font-bold">Scan to Download</span>
                </div>
              ) : (
                <div className="w-[152px] h-[152px] bg-white/[0.01] border border-dashed border-white/10 rounded-2xl flex items-center justify-center text-center text-white/20 text-xs p-4 shrink-0">
                  QR Code not available
                </div>
              )}
            </div>

            {/* Windows 1-Click Auto-Installer */}
            <div className="bg-white/[0.02] border border-white/5 rounded-3xl p-6 space-y-4">
              <h3 className="text-white text-lg font-bold flex items-center gap-2">
                <FiTerminal className="text-[#ff6b1a]" />
                Windows 1-Click Auto-Installer
              </h3>
              <p className="text-white/40 text-xs leading-relaxed">
                We provide a pre-configured <code>setup-agent.bat</code> batch script to simplify host setup. The script automatically handles checking/installing requirements (Git, Node.js via winget), cloning files, installing npm modules, generating JWT secrets, and installing Windows Startup autostart registry logs.
              </p>
              <div className="pt-2">
                <TrackedLink
                  href="/setup-agent.bat"
                  isExternal={true}
                  download="setup-agent.bat"
                  label="Agent Installer Download"
                  className="inline-flex items-center gap-2 bg-[#ff6b1a]/10 border border-[#ff6b1a]/20 text-[#ff6b1a] hover:bg-[#ff6b1a]/20 px-6 py-3 rounded-xl font-bold text-xs uppercase tracking-widest transition-all cursor-pointer"
                >
                  <FiDownload size={14} />
                  Download setup-agent.bat
                </TrackedLink>
              </div>
            </div>

          </div>

          {/* Right Side: Interactive .env Builder */}
          <div className="space-y-6">
            
            {/* Form Builder */}
            <div className="bg-white/[0.02] border border-white/5 rounded-3xl p-6 space-y-4">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-8 h-8 rounded-xl bg-[#ff6b1a]/10 flex items-center justify-center text-[#ff6b1a]">
                  <FiCpu size={16} />
                </div>
                <h2 className="text-white text-lg font-bold">Local Env Configurer</h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[9px] text-white/30 uppercase tracking-widest mb-1.5 font-bold">
                    Cloudflare CNAME / Domain URL
                  </label>
                  <input
                    type="url"
                    placeholder="https://yourdomain.com"
                    value={formValues.cnameDomain}
                    onChange={(e) => setFormValues({ ...formValues, cnameDomain: e.target.value })}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-white text-xs focus:outline-none focus:border-[#ff6b1a] transition-all"
                  />
                </div>

                <div>
                  <label className="block text-[9px] text-white/30 uppercase tracking-widest mb-1.5 font-bold">
                    Device Name
                  </label>
                  <input
                    type="text"
                    placeholder="MyDesktop"
                    value={formValues.deviceName}
                    onChange={(e) => setFormValues({ ...formValues, deviceName: e.target.value })}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-white text-xs focus:outline-none focus:border-[#ff6b1a] transition-all"
                  />
                </div>

                <div>
                  <label className="block text-[9px] text-white/30 uppercase tracking-widest mb-1.5 font-bold">
                    Agent Pairing Username
                  </label>
                  <input
                    type="text"
                    placeholder="admin"
                    value={formValues.agentUser}
                    onChange={(e) => setFormValues({ ...formValues, agentUser: e.target.value })}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-white text-xs focus:outline-none focus:border-[#ff6b1a] transition-all"
                  />
                </div>

                <div>
                  <label className="block text-[9px] text-white/30 uppercase tracking-widest mb-1.5 font-bold">
                    Agent Pairing Password
                  </label>
                  <input
                    type="text"
                    placeholder="admin@123"
                    value={formValues.agentPassword}
                    onChange={(e) => setFormValues({ ...formValues, agentPassword: e.target.value })}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-white text-xs focus:outline-none focus:border-[#ff6b1a] transition-all"
                  />
                </div>
              </div>
            </div>

            {/* Code Output Block */}
            <div className="bg-[#0b0b0b] border border-white/5 rounded-3xl flex flex-col overflow-hidden h-[460px]">
              <div className="px-6 py-3.5 border-b border-white/5 flex items-center justify-between bg-white/[0.01]">
                <div className="flex items-center gap-2">
                  <FiTerminal className="text-white/40" />
                  <span className="text-[10px] text-white/50 tracking-wider font-mono font-bold">agent-setup/.env</span>
                </div>
                <button
                  onClick={handleCopy}
                  className="p-1.5 bg-white/5 border border-white/10 hover:bg-white/10 text-white/60 hover:text-white rounded-lg transition-all cursor-pointer flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest"
                >
                  {copied ? <FiCheck className="text-green-400" /> : <FiCopy />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <div className="flex-1 p-6 overflow-y-auto font-mono text-[10px] text-white/70 leading-relaxed bg-[#060606] custom-scroll select-all">
                <pre className="whitespace-pre-wrap">{envText}</pre>
              </div>
            </div>

          </div>

        </div>
      </div>
    </main>
  );
}
