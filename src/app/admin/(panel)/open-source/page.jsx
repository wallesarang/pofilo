'use client';
import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { FiPlus, FiTrash2, FiImage, FiCheckCircle, FiEye, FiEyeOff, FiEdit3, FiX, FiExternalLink, FiSearch, FiGithub } from "react-icons/fi";

const CATEGORIES = [
  "Code",
  "Videos",
  "Templates",
  "Designs"
];

const EMPTY_FORM = {
  title: '',
  description: '',
  github_repo: '',
  download_url: '',
  demo_url: '',
  category: 'Code',
  image_url: '',
  sort_order: 0,
  visible: true
};

const convertToWebP = (file) => {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      return resolve(file);
    }
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (e) => {
      const img = new Image();
      img.src = e.target.result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        canvas.toBlob((blob) => {
          if (!blob) return reject(new Error('Canvas empty'));
          const newFile = new File([blob], file.name.replace(/\.[^/.]+$/, "") + ".webp", {
            type: "image/webp",
            lastModified: Date.now(),
          });
          resolve(newFile);
        }, 'image/webp', 0.9);
      };
      img.onerror = reject;
    };
    reader.onerror = reject;
  });
};

export default function OpenSourceAdmin() {
  const [projects, setProjects] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saveError, setSaveError] = useState('');
  const fileRef = useRef(null);
  const router = useRouter();

  const load = () => {
    fetch('/api/open-source?all=true')
      .then(async (r) => {
        if (r.status === 401) { router.push('/admin/login'); return null; }
        if (!r.ok) return null;
        try { return await r.json(); } catch { return null; }
      })
      .then((data) => {
        const sorted = (data || []).sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
        setProjects(sorted);
        setFiltered(sorted);
        setLoading(false);
      });
  };

  useEffect(load, [router]);

  useEffect(() => {
    const results = projects.filter(p =>
      p.title.toLowerCase().includes(search.toLowerCase()) ||
      p.category.toLowerCase().includes(search.toLowerCase()) ||
      p.description.toLowerCase().includes(search.toLowerCase())
    );
    setFiltered(results);
  }, [search, projects]);

  const openNew = () => {
    setForm(EMPTY_FORM);
    setEditing(null);
    setSaveError('');
    setShowForm(true);
  };

  const openEdit = (project) => {
    setForm(project);
    setEditing(project.id);
    setSaveError('');
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setForm(EMPTY_FORM);
    setEditing(null);
    setSaveError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveError('');
    try {
      const url = editing ? `/api/open-source/${editing}` : '/api/open-source';
      const method = editing ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setSaveError(data.error || `Server error ${res.status}`);
        return;
      }
      closeForm();
      load();
    } catch {
      setSaveError('Network error — check your connection.');
    } finally {
      setSaving(false);
    }
  };

  const toggleVisible = async (id, visible) => {
    await fetch(`/api/open-source/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visible: !visible }),
    });
    load();
  };

  const remove = async (id) => {
    if (!confirm('Delete this open-source project?')) return;
    await fetch(`/api/open-source/${id}`, { method: 'DELETE' });
    load();
  };

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const webpFile = await convertToWebP(file);
      const fd = new FormData();
      fd.append('file', webpFile);
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (data.url) setForm(f => ({ ...f, image_url: data.url }));
    } catch (err) {
      console.error(err);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const field = (key) => ({
    value: form[key] || '',
    onChange: (e) => setForm({ ...form, [key]: e.target.value }),
    className: 'w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm placeholder-white/25 focus:outline-none focus:border-[#ff6b1a]/50 transition-colors'
  });

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-white text-2xl font-bold mb-1">Open Source Projects</h1>
          <p className="text-white/30 text-sm">{projects.length} project{projects.length !== 1 ? 's' : ''} total</p>
        </div>
        <button
          onClick={showForm ? closeForm : openNew}
          className="bg-[#ff6b1a] text-black font-bold px-5 py-2.5 rounded-xl text-sm uppercase tracking-widest hover:bg-[#ff8c42] transition-colors flex items-center gap-2"
        >
          {showForm ? <FiX size={16} /> : <FiPlus size={16} />}
          {showForm ? 'Cancel' : 'New Project'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-[#111] border border-white/5 rounded-2xl p-6 mb-8 max-w-4xl">
          <h2 className="text-white font-semibold mb-5">{editing ? 'Edit Project' : 'New Open Source Project'}</h2>

          {saveError && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl text-sm mb-5">
              {saveError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-white/50 text-[10px] uppercase tracking-widest mb-1.5 font-medium">Title *</label>
              <input required placeholder="Project title" {...field('title')} />
            </div>

            <div>
              <label className="block text-white/50 text-[10px] uppercase tracking-widest mb-1.5 font-medium">Category *</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-[#ff6b1a]/50 transition-colors"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat} style={{ background: '#111' }}>{cat}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="mb-4">
            <label className="block text-white/50 text-[10px] uppercase tracking-widest mb-1.5 font-medium">Description *</label>
            <textarea
              required
              placeholder="Provide a brief summary of the project..."
              rows={3}
              {...field('description')}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm placeholder-white/25 focus:outline-none focus:border-[#ff6b1a]/50 transition-colors resize-none"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-white/50 text-[10px] uppercase tracking-widest mb-1.5 font-medium">GitHub Repository (e.g. username/repo)</label>
              <input placeholder="5araang/nextjs-cinematic-portfolio" {...field('github_repo')} />
            </div>

            <div>
              <label className="block text-white/50 text-[10px] uppercase tracking-widest mb-1.5 font-medium">Download URL</label>
              <input placeholder="Direct zip or external file link (optional)" {...field('download_url')} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-white/50 text-[10px] uppercase tracking-widest mb-1.5 font-medium">Demo/Preview URL</label>
              <input placeholder="https://..." {...field('demo_url')} />
            </div>

            <div>
              <label className="block text-white/50 text-[10px] uppercase tracking-widest mb-1.5 font-medium">Sort Order</label>
              <input type="number" placeholder="0" {...field('sort_order')} />
            </div>
          </div>

          <div className="mb-6">
            <label className="block text-white/50 text-[10px] uppercase tracking-widest mb-1.5 font-medium">Thumbnail Image</label>
            <div className="flex gap-4 items-center">
              <input placeholder="Image URL (auto filled on upload)" {...field('image_url')} className="flex-1" />
              <input type="file" accept="image/*" ref={fileRef} className="hidden" onChange={handleUpload} />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="bg-white/5 border border-white/10 hover:border-white/20 text-white font-bold px-4 py-3 rounded-xl text-xs uppercase tracking-widest transition-colors flex items-center gap-2 shrink-0 disabled:opacity-50"
              >
                <FiImage size={14} />
                {uploading ? 'Uploading…' : 'Upload'}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="bg-[#ff6b1a] text-black font-bold px-6 py-3 rounded-xl text-sm uppercase tracking-widest hover:bg-[#ff8c42] transition-colors disabled:opacity-50"
          >
            {saving ? 'Saving…' : editing ? 'Update Project' : 'Save Project'}
          </button>
        </form>
      )}

      <div className="mb-6 flex gap-4">
        <div className="relative flex-1">
          <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30" />
          <input
            type="text"
            placeholder="Search projects..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-white/5 border border-white/10 rounded-2xl pl-11 pr-4 py-3 text-white text-sm placeholder-white/20 focus:outline-none focus:border-[#ff6b1a]/30 transition-colors"
          />
        </div>
      </div>

      {loading ? (
        <div className="text-white/20 text-sm">Loading projects…</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20 text-white/15 bg-white/[0.01] border border-white/5 rounded-2xl">
          No open-source projects found.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((proj) => (
            <div key={proj.id} className="bg-white/[0.02] border border-white/5 hover:border-white/10 rounded-2xl p-5 flex gap-4 transition-all group">
              {proj.image_url ? (
                <img src={proj.image_url} alt={proj.title} className="w-20 h-20 rounded-xl object-cover border border-white/10 shrink-0" />
              ) : (
                <div className="w-20 h-20 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                  <FiGithub size={24} className="text-white/20" />
                </div>
              )}
              <div className="flex-1 min-w-0 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <h3 className="text-white font-bold text-base truncate">{proj.title}</h3>
                    <span className="text-[9px] uppercase tracking-wider bg-white/5 border border-white/10 text-white/60 px-2 py-0.5 rounded">
                      {proj.category}
                    </span>
                  </div>
                  <p className="text-white/40 text-xs line-clamp-2 leading-relaxed mb-3">{proj.description}</p>
                </div>
                <div className="flex items-center justify-between border-t border-white/5 pt-3">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => toggleVisible(proj.id, proj.visible)}
                      className={`p-2 rounded-lg border transition-colors ${
                        proj.visible
                          ? 'border-green-500/20 text-green-400 bg-green-500/5 hover:bg-green-500/10'
                          : 'border-white/5 text-white/30 hover:text-white hover:bg-white/5'
                      }`}
                      title={proj.visible ? 'Visible on site' : 'Hidden on site'}
                    >
                      {proj.visible ? <FiEye size={14} /> : <FiEyeOff size={14} />}
                    </button>
                    <button
                      onClick={() => openEdit(proj)}
                      className="p-2 rounded-lg border border-white/5 text-white/40 hover:text-white hover:bg-white/5 transition-colors"
                      title="Edit"
                    >
                      <FiEdit3 size={14} />
                    </button>
                    <button
                      onClick={() => remove(proj.id)}
                      className="p-2 rounded-lg border border-red-500/10 text-red-400/70 hover:text-red-400 hover:bg-red-400/5 transition-colors"
                      title="Delete"
                    >
                      <FiTrash2 size={14} />
                    </button>
                  </div>
                  <div className="flex gap-2">
                    {proj.github_repo && (
                      <a
                        href={`https://github.com/${proj.github_repo}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-white/40 hover:text-white p-1"
                        title="GitHub Repo"
                      >
                        <FiGithub size={15} />
                      </a>
                    )}
                    {proj.demo_url && (
                      <a
                        href={proj.demo_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-white/40 hover:text-white p-1"
                        title="Live Demo"
                      >
                        <FiExternalLink size={15} />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
