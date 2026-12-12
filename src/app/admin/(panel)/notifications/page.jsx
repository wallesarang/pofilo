'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  FiSend,
  FiBell,
  FiTrash2,
  FiEye,
  FiEyeOff,
  FiExternalLink,
  FiPlay,
  FiCheckCircle,
  FiLayers,
  FiBookOpen,
  FiGithub,
  FiStar,
  FiZap,
  FiArrowUpRight,
  FiX,
  FiCopy,
  FiCheck,
  FiRefreshCw,
  FiGlobe
} from 'react-icons/fi';
import { slugify } from '@/lib/slugify';

const NOTIF_TYPES = [
  { id: 'project', label: 'Project', icon: FiLayers, color: 'text-[#ff6b1a] bg-[#ff6b1a]/15 border-[#ff6b1a]/30' },
  { id: 'open_source', label: 'Open Source', icon: FiGithub, color: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30' },
  { id: 'blog', label: 'Blog Article', icon: FiBookOpen, color: 'text-sky-400 bg-sky-500/15 border-sky-500/30' },
  { id: 'work', label: 'Client Work', icon: FiStar, color: 'text-amber-400 bg-amber-500/15 border-amber-500/30' },
  { id: 'announcement', label: 'Notice', icon: FiBell, color: 'text-purple-400 bg-purple-500/15 border-purple-500/30' },
  { id: 'custom', label: 'Custom Alert', icon: FiZap, color: 'text-rose-400 bg-rose-500/15 border-rose-500/30' },
];

const TEMPLATES = [
  {
    title: 'QRWALLA — My New Free Service',
    type: 'announcement',
    message: 'Create free custom QR codes & Smart App Opener links with zero ads at qrwalla.in',
    link: 'https://qrwalla.in',
    image_url: '',
  },
  {
    title: 'E-Commerce Storefront',
    type: 'project',
    message: 'High-speed headless Shopify storefront with GSAP animations.',
    link: '/projects',
    image_url: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?q=80&w=400&auto=format&fit=crop',
  },
  {
    title: 'Cinematic 3D Shaders',
    type: 'open_source',
    message: 'Free open source Three.js background effects & post-processing filters.',
    link: '/open-source',
    image_url: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?q=80&w=400&auto=format&fit=crop',
  },
  {
    title: 'Next.js 15 Performance Architecture',
    type: 'blog',
    message: 'Deep dive into server components, image optimization, and sub-second load times.',
    link: '/blog',
    image_url: '',
  },
  {
    title: 'Available for New Projects',
    type: 'announcement',
    message: 'Now accepting Q2/Q3 freelance web development and Shopify builds.',
    link: '/contact',
    image_url: '',
  },
];

export default function AdminNotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedSql, setCopiedSql] = useState(false);

  // Form State
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [type, setType] = useState('project');
  const [link, setLink] = useState('');
  const [imageUrl, setImageUrl] = useState('');

  // Existing Content Options
  const [contentOptions, setContentOptions] = useState({
    works: [],
    openSource: [],
    blogs: [],
    projects: [],
  });
  const [selectedPresetKey, setSelectedPresetKey] = useState('');

  // Fetch notifications
  const loadNotifications = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/notifications?all=true', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        // Domain migration notifications are kept only in SQL/backend, hidden from admin panel UI
        const filtered = (Array.isArray(data) ? data : []).filter(
          (n) =>
            n.type !== 'domain_update' &&
            n.type !== 'domain_welcome' &&
            n.type !== 'domain_migration' &&
            !n.title?.toLowerCase().includes('5araang') &&
            !n.title?.toLowerCase().includes('sarang-space')
        );
        setNotifications(filtered);
      }
    } catch (err) {
      console.error('Failed to load notifications:', err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch existing projects, works, open source & blogs for auto-complete
  const loadExistingContent = async () => {
    try {
      const [worksRes, osRes, blogsRes, projRes] = await Promise.allSettled([
        fetch('/api/works?all=true').then(r => r.ok ? r.json() : []),
        fetch('/api/open-source?all=true').then(r => r.ok ? r.json() : []),
        fetch('/api/blogs').then(r => r.ok ? r.json() : []),
        fetch('/api/projects?all=true').then(r => r.ok ? r.json() : []),
      ]);

      setContentOptions({
        works: worksRes.status === 'fulfilled' && Array.isArray(worksRes.value) ? worksRes.value : [],
        openSource: osRes.status === 'fulfilled' && Array.isArray(osRes.value) ? osRes.value : [],
        blogs: blogsRes.status === 'fulfilled' && Array.isArray(blogsRes.value) ? blogsRes.value : [],
        projects: projRes.status === 'fulfilled' && Array.isArray(projRes.value) ? projRes.value : [],
      });
    } catch (err) {
      console.warn('Could not load content options:', err);
    }
  };

  useEffect(() => {
    loadNotifications();
    loadExistingContent();
  }, []);

  const handleSelectContentItem = (e) => {
    const key = e.target.value;
    setSelectedPresetKey(key);
    if (!key) return;

    const [category, id] = key.split('::');

    if (category === 'preset') {
      if (id === 'qrwalla_service') {
        setTitle('QRWALLA — My New Free Service');
        setType('announcement');
        setLink('https://qrwalla.in');
        setMessage('Create free custom QR codes & Smart App Opener links with zero ads at qrwalla.in');
        setImageUrl('');
      } else if (id === 'domain_update') {
        setTitle('We moved to www.5araang.in');
        setType('announcement');
        setLink('https://www.5araang.in');
        setMessage('Official launch of our new domain 5araang.in!');
        setImageUrl('');
      }
      return;
    }

    if (category === 'page') {
      const PAGES = {
        'home': { title: 'Sarang Space Portfolio', link: '/', type: 'custom' },
        'projects': { title: 'Featured Projects', link: '/projects', type: 'project' },
        'work': { title: 'Client Works', link: '/work', type: 'work' },
        'open-source': { title: 'Open Source Resources', link: '/open-source', type: 'open_source' },
        'blog': { title: 'Web Engineering Blog', link: '/blog', type: 'blog' },
        'contact': { title: 'Contact & Inquiries', link: '/contact', type: 'announcement' },
      };
      const p = PAGES[id];
      if (p) {
        setTitle(p.title);
        setType(p.type);
        setLink(p.link);
        setMessage(`${p.title} new arrived`);
        setImageUrl('');
      }
      return;
    }

    let found = null;
    let computedType = 'project';
    let computedLink = '/projects';

    if (category === 'work') {
      found = contentOptions.works.find(w => String(w.id) === id);
      computedType = 'work';
      computedLink = found?.link?.startsWith('http') || found?.link?.startsWith('/') ? found.link : '/work';
    } else if (category === 'project') {
      found = contentOptions.projects.find(p => String(p.id) === id);
      computedType = 'project';
      computedLink = found ? `/project/${slugify(found.title)}` : '/projects';
    } else if (category === 'openSource') {
      found = contentOptions.openSource.find(o => String(o.id) === id);
      computedType = 'open_source';
      computedLink = found ? `/open-source/${slugify(found.title)}` : '/open-source';
    } else if (category === 'blog') {
      found = contentOptions.blogs.find(b => String(b.id) === id);
      computedType = 'blog';
      computedLink = found ? `/blog/${found.slug}` : '/blog';
    }

    if (found) {
      setTitle(found.title || '');
      setType(computedType);
      setLink(computedLink);
      setImageUrl(found.image_url || found.imageUrl || '');
      setMessage(`${found.title || 'Item'} new arrived`);
    }
  };

  const handleApplyTemplate = (tpl) => {
    setTitle(tpl.title);
    setType(tpl.type);
    setMessage(tpl.message);
    setLink(tpl.link);
    setImageUrl(tpl.image_url || '');
    setSelectedPresetKey('');
  };

  // Test live popup locally on admin screen
  const handleTestPopup = (overrideNotif = null) => {
    const testData = overrideNotif || {
      id: 'preview-' + Date.now(),
      title: title || 'New Interactive Project',
      message: message || `${title || 'New Interactive Project'} new arrived`,
      type,
      link: link || '/projects',
      image_url: imageUrl || '',
      created_at: new Date().toISOString(),
    };

    window.dispatchEvent(
      new CustomEvent('sarang:new-notification', { detail: testData })
    );
  };

  // Submit custom notification
  const handleSendNotification = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('Please enter a notification title.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const res = await fetch('/api/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          message: message.trim() || `${title.trim()} new arrived`,
          type,
          link: link.trim(),
          image_url: imageUrl.trim(),
          visible: true,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to send notification');
      }

      setSuccessMsg('Notification broadcast created successfully!');
      
      // Trigger live popup on screen immediately so admin sees it in real time
      handleTestPopup(data);

      // Reset form
      setTitle('');
      setMessage('');
      setLink('');
      setImageUrl('');

      // Refresh list
      loadNotifications();

      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err) {
      setErrorMsg(err.message || 'Error sending notification');
    } finally {
      setSubmitting(false);
    }
  };

  // Delete notification
  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this notification?')) return;
    try {
      const res = await fetch(`/api/notifications/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setNotifications((prev) => prev.filter((n) => n.id !== id));
      }
    } catch (err) {
      console.error('Delete failed:', err);
    }
  };

  // Toggle visible
  const handleToggleVisible = async (id, currentVal) => {
    try {
      const res = await fetch(`/api/notifications/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visible: !currentVal }),
      });
      if (res.ok) {
        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, visible: !currentVal } : n))
        );
      }
    } catch (err) {
      console.error('Toggle failed:', err);
    }
  };

  const copySqlNotice = () => {
    const sql = `CREATE TABLE IF NOT EXISTS notifications (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  type TEXT NOT NULL DEFAULT 'custom',
  link TEXT DEFAULT '',
  image_url TEXT DEFAULT '',
  visible BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notifications_public_read" ON notifications FOR SELECT USING (visible = TRUE);
CREATE POLICY "notifications_service_all" ON notifications USING (auth.role() = 'service_role');`;
    navigator.clipboard.writeText(sql);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2500);
  };

  const activeTypeConfig = NOTIF_TYPES.find((t) => t.id === type) || NOTIF_TYPES[0];

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      {/* ── Page Header ────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-[#ff6b1a]/10 text-[#ff6b1a] border border-[#ff6b1a]/20">
              <FiBell size={22} />
            </div>
            <div>
              <h1 className="text-white font-black text-2xl md:text-3xl tracking-tight">
                Notifications Sender
              </h1>
              <p className="text-white/40 text-sm mt-0.5">
                Broadcast popups to site visitors from the left. Shows whenever projects, blogs, or open-source items arrive.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => handleTestPopup()}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/80 hover:text-white border border-white/10 text-xs font-semibold transition-colors"
            title="Preview popup animation in your browser right now"
          >
            <FiPlay size={14} className="text-[#ff6b1a]" />
            <span>Test Popup Animation</span>
          </button>

          <button
            onClick={loadNotifications}
            className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white/50 hover:text-white border border-white/10 transition-colors"
            title="Refresh list"
          >
            <FiRefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* ── Sender Form & Live Preview Grid ────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Left: Custom Notification Sender Form (7 cols) */}
        <div className="lg:col-span-7 bg-[#0d0d0d] border border-white/5 rounded-3xl p-6 shadow-xl space-y-6">
          <div>
            <h2 className="text-white font-bold text-lg tracking-tight">Create & Broadcast Notification</h2>
            <p className="text-white/40 text-xs mt-1">
              Visitors will see this notification pill at the top right displaying <span className="text-[#ff6b1a] font-mono">&#123;title&#125; new arrived</span>.
            </p>
          </div>

          <form onSubmit={handleSendNotification} className="space-y-4">
            {/* Auto-Fill / Content Selector */}
            <div className="p-4 rounded-2xl bg-[#ff6b1a]/5 border border-[#ff6b1a]/20 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#ff6b1a] flex items-center gap-2">
                  <FiLayers size={13} />
                  <span>Choose Content to Announce (Projects, Works, Blogs, Open Source)</span>
                </label>
                <span className="text-[10px] text-white/40">Auto-fills all fields below</span>
              </div>

              <select
                value={selectedPresetKey}
                onChange={handleSelectContentItem}
                className="w-full px-4 py-2.5 bg-[#101010] border border-white/10 rounded-xl text-white text-xs focus:outline-none focus:border-[#ff6b1a] transition-colors cursor-pointer"
              >
                <option value="" className="bg-[#101010] text-white/50">
                  -- Select an item or choose custom below --
                </option>

                <optgroup label="🚀 New Free Services & Launches" className="bg-[#151515] text-emerald-400 font-semibold">
                  <option value="preset::qrwalla_service" className="bg-[#101010] text-emerald-400 font-normal">⚡ QRWALLA — My New Free Service (https://qrwalla.in)</option>
                  <option value="preset::domain_update" className="bg-[#101010] text-white font-normal">✨ Domain Updated: 5araang.in (Official Launch)</option>
                </optgroup>

                {contentOptions.works.length > 0 && (
                  <optgroup label="💼 Client Works & Storefronts" className="bg-[#151515] text-[#ff6b1a] font-semibold">
                    {contentOptions.works.map((w) => (
                      <option key={`work::${w.id}`} value={`work::${w.id}`} className="bg-[#101010] text-white font-normal">
                        {w.title} ({w.category || 'Work'})
                      </option>
                    ))}
                  </optgroup>
                )}

                {contentOptions.projects.length > 0 && (
                  <optgroup label="📁 Portfolio Projects" className="bg-[#151515] text-[#ff6b1a] font-semibold">
                    {contentOptions.projects.map((p) => (
                      <option key={`project::${p.id}`} value={`project::${p.id}`} className="bg-[#101010] text-white font-normal">
                        {p.title}
                      </option>
                    ))}
                  </optgroup>
                )}

                {contentOptions.openSource.length > 0 && (
                  <optgroup label="⚡ Open Source Projects" className="bg-[#151515] text-emerald-400 font-semibold">
                    {contentOptions.openSource.map((o) => (
                      <option key={`openSource::${o.id}`} value={`openSource::${o.id}`} className="bg-[#101010] text-white font-normal">
                        {o.title}
                      </option>
                    ))}
                  </optgroup>
                )}

                {contentOptions.blogs.length > 0 && (
                  <optgroup label="📝 Blog Articles" className="bg-[#151515] text-sky-400 font-semibold">
                    {contentOptions.blogs.map((b) => (
                      <option key={`blog::${b.id}`} value={`blog::${b.id}`} className="bg-[#101010] text-white font-normal">
                        {b.title}
                      </option>
                    ))}
                  </optgroup>
                )}

                <optgroup label="🌐 Main Site Pages" className="bg-[#151515] text-purple-400 font-semibold">
                  <option value="page::projects" className="bg-[#101010] text-white font-normal">/projects — All Projects</option>
                  <option value="page::open-source" className="bg-[#101010] text-white font-normal">/open-source — Open Source Showcase</option>
                  <option value="page::work" className="bg-[#101010] text-white font-normal">/work — Client Works</option>
                  <option value="page::blog" className="bg-[#101010] text-white font-normal">/blog — All Articles</option>
                  <option value="page::contact" className="bg-[#101010] text-white font-normal">/contact — Hire / Inquiries</option>
                  <option value="page::home" className="bg-[#101010] text-white font-normal">/ — Homepage</option>
                </optgroup>
              </select>
            </div>

            {/* Quick Preset Templates */}
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-white/40 mb-2">
                Quick Sample Presets
              </label>
              <div className="flex flex-wrap gap-2">
                {TEMPLATES.map((tpl, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => handleApplyTemplate(tpl)}
                    className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white/70 hover:text-white transition-all text-left"
                  >
                    {tpl.title}
                  </button>
                ))}
              </div>
            </div>

            {/* Category / Type Selector */}
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-white/40 mb-2">
                Notification Type
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {NOTIF_TYPES.map((t) => {
                  const Icon = t.icon;
                  const isSelected = type === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setType(t.id)}
                      className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs font-medium transition-all ${
                        isSelected
                          ? `${t.color} border-current ring-1 ring-current/20 shadow-lg`
                          : 'bg-white/[0.02] border-white/5 text-white/50 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <Icon size={14} />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Title */}
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-white/40 mb-1.5">
                Item Title <span className="text-[#ff6b1a]">*</span>
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Cinematic Studio v3"
                className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder:text-white/20 focus:outline-none focus:border-[#ff6b1a] transition-colors"
              />
              <p className="text-[11px] text-white/30 mt-1">
                Will be displayed as: <span className="text-[#ff6b1a] font-semibold">"{title || 'Item'}" new arrived</span>
              </p>
            </div>

            {/* Custom Message / Description */}
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-white/40 mb-1.5">
                Custom Message / Description <span className="text-white/20">(Optional)</span>
              </label>
              <textarea
                rows={2}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={`Optional details. Defaults to "${title || 'Item'} new arrived"`}
                className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder:text-white/20 focus:outline-none focus:border-[#ff6b1a] transition-colors resize-none"
              />
            </div>

            {/* Target Link */}
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-white/40 mb-1.5">
                Target Link <span className="text-white/20">(e.g. /projects, /work, /blog/slug, or external URL)</span>
              </label>
              <input
                type="text"
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="/projects/example"
                className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder:text-white/20 focus:outline-none focus:border-[#ff6b1a] transition-colors font-mono text-xs"
              />
            </div>

            {/* Status Feedback */}
            {errorMsg && (
              <p className="text-rose-400 text-xs bg-rose-500/10 border border-rose-500/20 rounded-xl p-3">
                {errorMsg}
              </p>
            )}

            {successMsg && (
              <p className="text-emerald-400 text-xs bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-3 flex items-center gap-2">
                <FiCheckCircle size={14} />
                {successMsg}
              </p>
            )}

            {/* Action buttons */}
            <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto flex-1 py-3 px-6 bg-[#ff6b1a] hover:bg-white text-black font-bold text-sm rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-[#ff6b1a]/20 disabled:opacity-50"
              >
                <FiSend size={15} />
                <span>{submitting ? 'Broadcasting...' : 'Broadcast Notification Now'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleTestPopup()}
                className="w-full sm:w-auto py-3 px-4 bg-white/5 hover:bg-white/10 text-white/70 hover:text-white font-medium text-xs rounded-xl border border-white/10 transition-colors flex items-center justify-center gap-1.5"
              >
                <FiPlay size={13} />
                <span>Test Live Popup</span>
              </button>
            </div>
          </form>
        </div>

        {/* Right: Live Interactive Preview Card (5 cols) */}
        <div className="lg:col-span-5 bg-[#0d0d0d] border border-white/5 rounded-3xl p-6 shadow-xl space-y-4 sticky top-6">
          <div className="flex items-center justify-between">
            <h3 className="text-white font-bold text-sm tracking-tight flex items-center gap-2">
              <span className="size-2 rounded-full bg-[#ff6b1a]" />
              Live Visual Preview (Top-Right Pill)
            </h3>
            <span className="text-[10px] text-white/30 uppercase tracking-widest font-mono">Real-time</span>
          </div>

          <p className="text-white/40 text-xs leading-relaxed">
            Floating under the top navbar on the right side of the screen:
          </p>

          {/* Interactive Pill Render */}
          <div className="p-8 rounded-2xl bg-black/60 border border-white/10 flex items-center justify-center">
            <div className="flex items-center gap-2 pl-3.5 pr-2 py-1.5 rounded-full bg-[#0d0d0d]/95 border border-white/10 shadow-2xl text-xs">
              <span className="relative flex h-2 w-2 shrink-0">
                <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                  type === 'domain_update' ? 'bg-emerald-400' : 'bg-[#ff6b1a]'
                }`} />
                <span className={`relative inline-flex rounded-full h-2 w-2 ${
                  type === 'domain_update' ? 'bg-emerald-400' : 'bg-[#ff6b1a]'
                }`} />
              </span>

              <div className="flex items-center gap-1.5 text-white/90">
                {type === 'domain_update' && (
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold font-mono uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shrink-0">
                    New Domain
                  </span>
                )}
                <strong className="text-white font-semibold">{title || 'Cinematic Project'}</strong>
                <span className="text-white/50 truncate max-w-[200px]">
                  {message ? message : `${title || 'Item'} new arrived`}
                </span>
                <FiArrowUpRight size={13} className={`shrink-0 ${type === 'domain_update' ? 'text-emerald-400' : 'text-[#ff6b1a]'}`} />
              </div>

              <div className="p-1 rounded-full text-white/30 hover:text-white transition-colors ml-1">
                <FiX size={12} />
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* ── Sent Notifications History Table ───────────────────────── */}
      <div className="bg-[#0d0d0d] border border-white/5 rounded-3xl p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-white font-bold text-lg tracking-tight">Notification History</h2>
            <p className="text-white/40 text-xs mt-0.5">
              Active and past notifications stored in Supabase database.
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-white/5 text-white/50 text-xs font-mono">
            {notifications.length} total
          </span>
        </div>

        {loading ? (
          <div className="py-12 text-center text-white/40 text-xs">
            Loading notifications...
          </div>
        ) : notifications.length === 0 ? (
          <div className="py-12 text-center space-y-2 border border-dashed border-white/10 rounded-2xl">
            <div className="size-10 rounded-full bg-white/5 flex items-center justify-center text-white/30 mx-auto">
              <FiBell size={18} />
            </div>
            <p className="text-white/50 text-xs">No notifications recorded yet.</p>
            <p className="text-white/30 text-[11px]">Use the sender form above to broadcast your first notification.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/5 text-white/40 font-semibold uppercase tracking-wider text-[10px]">
                  <th className="pb-3 pl-2">Type</th>
                  <th className="pb-3">Title & Message</th>
                  <th className="pb-3">Target Link</th>
                  <th className="pb-3">Date</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3 text-right pr-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {notifications.map((item) => {
                  const cfg = NOTIF_TYPES.find((t) => t.id === item.type) || NOTIF_TYPES[0];
                  return (
                    <tr key={item.id} className="hover:bg-white/[0.015] transition-colors">
                      <td className="py-3 pl-2 align-top">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold uppercase border ${cfg.color}`}>
                          {cfg.label}
                        </span>
                      </td>

                      <td className="py-3 pr-4 align-top max-w-xs">
                        <p className="text-white font-semibold text-xs leading-snug">
                          {item.title}
                        </p>
                        <p className="text-white/50 text-[11px] line-clamp-1 mt-0.5">
                          {item.message}
                        </p>
                      </td>

                      <td className="py-3 pr-4 align-top">
                        {item.link ? (
                          <Link
                            href={item.link}
                            target="_blank"
                            className="text-[#ff6b1a] hover:underline font-mono text-[11px] inline-flex items-center gap-1"
                          >
                            <span>{item.link}</span>
                            <FiExternalLink size={10} />
                          </Link>
                        ) : (
                          <span className="text-white/20">—</span>
                        )}
                      </td>

                      <td className="py-3 pr-4 align-top text-white/40 font-mono text-[11px] whitespace-nowrap">
                        {item.created_at ? new Date(item.created_at).toLocaleDateString() : '—'}
                      </td>

                      <td className="py-3 pr-4 align-top whitespace-nowrap">
                        <button
                          onClick={() => handleToggleVisible(item.id, item.visible)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-medium border transition-colors ${
                            item.visible
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20'
                              : 'bg-white/5 text-white/40 border-white/10 hover:bg-white/10'
                          }`}
                        >
                          {item.visible ? <FiEye size={11} /> : <FiEyeOff size={11} />}
                          <span>{item.visible ? 'Active' : 'Hidden'}</span>
                        </button>
                      </td>

                      <td className="py-3 pr-2 text-right align-top whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleTestPopup(item)}
                            className="p-1.5 rounded-lg text-white/40 hover:text-[#ff6b1a] hover:bg-white/5 transition-colors"
                            title="Preview this notification"
                          >
                            <FiPlay size={13} />
                          </button>
                          <button
                            onClick={() => handleDelete(item.id)}
                            className="p-1.5 rounded-lg text-white/40 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                            title="Delete notification"
                          >
                            <FiTrash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
