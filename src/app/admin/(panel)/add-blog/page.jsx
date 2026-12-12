"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { FiArrowLeft, FiImage, FiCheckCircle, FiFileText, FiLink, FiMessageSquare } from "react-icons/fi";

export default function AddBlogPage() {
  const [form, setForm] = useState({
    title: "",
    slug: "",
    meta_title: "",
    meta_description: "",
    content: "",
    final_thoughts: "",
    image_url: "",
    project_id: "",
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [projects, setProjects] = useState([]);

  useEffect(() => {
    fetch('/api/works')
      .then(res => res.ok ? res.json() : [])
      .then(data => setProjects(data))
      .catch(err => console.error("Error fetching projects", err));
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => {
      const next = { ...prev, [name]: value };
      if (name === "title" && !prev.slug) {
        next.slug = value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
      }
      return next;
    });
  };

  const handleSingleImage = (e) => {
    const file = e.target.files[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setForm(prev => ({ ...prev, image_url: url, image_file: file }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitError("");
    try {
      const uploadFile = async (file) => {
        if (!file) return null;
        const fd = new FormData();
        fd.append('file', file);
        const res = await fetch('/api/upload-blog', { method: 'POST', body: fd });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Image upload failed');
        return data.url;
      };

      const final_image_url = form.image_file ? await uploadFile(form.image_file) : form.image_url;

      // Combine main content + Final Thoughts into one content string
      let fullContent = form.content.trim();
      if (form.final_thoughts.trim()) {
        fullContent += `\n\n## Final Thoughts\n\n${form.final_thoughts.trim()}`;
      }

      // Ensure the slug is URL-safe; server will auto-append -2/-3 if still taken
      const safeSlug = (form.slug || form.title)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '');

      const payload = {
        title: form.title,
        slug: safeSlug,
        meta_title: form.meta_title || form.title,
        meta_description: form.meta_description,
        content: fullContent,
        image_url: final_image_url || "",
        project_id: form.project_id || null,
        visible: true,
      };

      const res = await fetch('/api/blogs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || `Server error ${res.status}`);

      setSubmitted(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      console.error('[add-blog]', error);
      setSubmitError(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center min-h-[70vh]">
        <div className="w-20 h-20 bg-green-500/20 text-green-500 rounded-full flex items-center justify-center mb-6">
          <FiCheckCircle size={40} />
        </div>
        <h2 className="text-3xl font-bold text-white mb-4">Blog Published!</h2>
        <p className="text-white/60 mb-8 max-w-md">Your new blog post has been successfully published.</p>
        <div className="flex gap-4">
          <button
            onClick={() => { setSubmitted(false); setForm({ title: "", slug: "", meta_title: "", meta_description: "", content: "", final_thoughts: "", image_url: "", project_id: "" }); }}
            className="px-6 py-3 bg-[#ff6b1a] text-black font-bold rounded-full hover:bg-white transition-colors"
          >
            Write Another
          </button>
          <Link href="/admin/blogs" className="px-6 py-3 bg-white/10 text-white font-bold rounded-full hover:bg-white/20 transition-colors">
            View All Blogs
          </Link>
        </div>
      </div>
    );
  }

  const inputClass = "w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[#ff6b1a] transition-colors";
  const labelClass = "block text-sm font-medium text-white/60 mb-2 uppercase tracking-wider text-[10px]";

  return (
    <div className="max-w-5xl mx-auto p-6 md:p-10 pb-32">
      <div className="flex items-center justify-between mb-12">
        <div>
          <Link href="/admin/blogs" className="inline-flex items-center gap-2 text-white/40 hover:text-white transition-colors mb-4">
            <FiArrowLeft size={16} />
            <span className="text-sm font-medium uppercase tracking-wider">Back to Blogs</span>
          </Link>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-white">Write New Blog</h1>
        </div>
        <button
          onClick={handleSubmit}
          disabled={isSubmitting}
          className="hidden md:flex items-center gap-2 px-8 py-3 bg-[#ff6b1a] text-black font-bold rounded-full hover:bg-white transition-colors disabled:opacity-50"
        >
          {isSubmitting ? "Publishing..." : "Publish Post"}
        </button>
      </div>

      {submitError && (
        <div className="mb-6 p-4 bg-red-500/10 border border-red-500/30 rounded-2xl text-red-400 text-sm">
          <strong>Error:</strong> {submitError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-10">

        <div className="lg:col-span-8 space-y-8">

          {/* Content */}
          <div className="bg-white/[0.02] border border-white/5 rounded-[2rem] p-8 md:p-10 space-y-8">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-8 h-8 rounded-lg bg-[#ff6b1a]/10 flex items-center justify-center text-[#ff6b1a]">
                <FiFileText size={16} />
              </div>
              <h2 className="text-lg font-bold tracking-tight">Content</h2>
            </div>

            <div>
              <label className={labelClass}>Blog Title *</label>
              <input required name="title" value={form.title} onChange={handleInputChange} placeholder="e.g. Modern UI Design Trends in 2026" className={inputClass} />
            </div>

            <div>
              <label className={labelClass}>Article Content * (Supports Markdown — use ## for headings, **bold**)</label>
              <textarea required name="content" value={form.content} onChange={handleInputChange} rows={15} placeholder="Start writing your amazing article..." className={`${inputClass} resize-y font-mono text-sm leading-relaxed`} />
            </div>
          </div>

          {/* Final Thoughts */}
          <div className="bg-[#ff6b1a]/5 border border-[#ff6b1a]/20 rounded-[2rem] p-8 md:p-10 space-y-4">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-8 h-8 rounded-lg bg-[#ff6b1a]/20 flex items-center justify-center text-[#ff6b1a]">
                <FiMessageSquare size={16} />
              </div>
              <div>
                <h2 className="text-lg font-bold tracking-tight text-[#ff6b1a]">Final Thoughts</h2>
                <p className="text-xs text-white/40 mt-0.5">This will appear as a highlighted orange section at the end of your article.</p>
              </div>
            </div>
            <textarea
              name="final_thoughts"
              value={form.final_thoughts}
              onChange={handleInputChange}
              rows={5}
              placeholder="Summarize the key takeaway or leave a closing thought for your readers..."
              className="w-full bg-black/40 border border-[#ff6b1a]/20 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[#ff6b1a] transition-colors resize-y"
            />
          </div>

          {/* SEO */}
          <div className="bg-white/[0.02] border border-white/5 rounded-[2rem] p-8 md:p-10 space-y-8">
            <h2 className="text-lg font-bold tracking-tight mb-2">SEO / AEO / GEO</h2>
            <p className="text-xs text-white/40 -mt-6">These fields feed Google, AI answer engines (ChatGPT, Perplexity) and local search.</p>
            <div>
              <label className={labelClass}>URL Slug *</label>
              <input required name="slug" value={form.slug} onChange={handleInputChange} placeholder="e.g. modern-ui-design-trends" className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Meta Title — Google &amp; AI engines (60 chars ideal)</label>
              <input name="meta_title" value={form.meta_title} onChange={handleInputChange} placeholder="e.g. Top Modern UI Design Trends 2026 | Sarang" className={inputClass} />
              <p className="text-[10px] text-white/30 mt-1">{form.meta_title.length}/60</p>
            </div>
            <div>
              <label className={labelClass}>Meta Description — snippet shown in Google (160 chars ideal)</label>
              <textarea name="meta_description" value={form.meta_description} onChange={handleInputChange} rows={3} placeholder="A clear, keyword-rich description that answers what this article is about..." className={inputClass} />
              <p className="text-[10px] text-white/30 mt-1">{form.meta_description.length}/160</p>
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="lg:col-span-4 space-y-8">
          {/* Cover Image */}
          <div className="bg-white/[0.02] border border-white/5 rounded-[2rem] p-6">
            <h2 className="text-sm font-bold tracking-tight mb-2 uppercase text-white/40">Cover Image</h2>
            <p className="text-[10px] text-white/30 mb-4">Auto-converted to WebP · 4:5 portrait crop</p>
            <div className="relative aspect-[4/5] rounded-xl border-2 border-dashed border-white/10 bg-black/50 overflow-hidden group flex items-center justify-center cursor-pointer hover:border-[#ff6b1a]/50 transition-colors">
              <input type="file" accept="image/*" onChange={handleSingleImage} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" />
              {form.image_url ? (
                <img src={form.image_url} alt="Cover" className="w-full h-full object-cover" />
              ) : (
                <div className="text-center">
                  <FiImage className="w-8 h-8 mx-auto mb-2 text-white/20 group-hover:text-[#ff6b1a]/50 transition-colors" />
                  <span className="text-xs text-white/40 font-medium">Upload Cover</span>
                </div>
              )}
            </div>
          </div>

          {/* Link Project */}
          <div className="bg-white/[0.02] border border-white/5 rounded-[2rem] p-6">
            <h2 className="text-sm font-bold tracking-tight mb-2 uppercase text-white/40 flex items-center gap-2">
              <FiLink /> Link Related Project
            </h2>
            <p className="text-xs text-white/40 mb-4">
              Attach a project from your portfolio to this article.
            </p>
            <select
              name="project_id"
              value={form.project_id}
              onChange={handleInputChange}
              className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[#ff6b1a] transition-colors appearance-none"
            >
              <option value="">No project linked</option>
              {projects.map(p => (
                <option key={p.id} value={p.id}>{p.title}</option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full md:hidden py-4 bg-[#ff6b1a] text-black font-bold rounded-2xl hover:bg-white transition-colors disabled:opacity-50"
          >
            {isSubmitting ? "Publishing..." : "Publish Post"}
          </button>
        </div>
      </form>
    </div>
  );
}
