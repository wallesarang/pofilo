"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { FiPlus, FiTrash2, FiEye, FiEyeOff, FiEdit, FiBarChart2 } from "react-icons/fi";

export default function BlogsAdminPage() {
  const [blogs, setBlogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchBlogs();
  }, []);

  const fetchBlogs = async () => {
    try {
      const res = await fetch("/api/blogs");
      if (!res.ok) throw new Error("Failed to fetch blogs");
      const data = await res.json();
      setBlogs(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const deleteBlog = async (id) => {
    if (!confirm("Are you sure you want to delete this blog post?")) return;
    try {
      const res = await fetch(`/api/blogs/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error("Failed to delete");
      setBlogs(blogs.filter(b => b.id !== id));
    } catch (err) {
      alert(err.message);
    }
  };

  const toggleVisibility = async (id, currentVisible) => {
    try {
      const res = await fetch(`/api/blogs/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visible: !currentVisible })
      });
      if (!res.ok) throw new Error("Failed to update visibility");
      setBlogs(blogs.map(b => b.id === id ? { ...b, visible: !currentVisible } : b));
    } catch (err) {
      alert(err.message);
    }
  };

  return (
      <div className="max-w-7xl mx-auto p-6 md:p-10">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-white mb-2">Blogs</h1>
            <p className="text-white/40">Manage your SEO blog posts and articles.</p>
          </div>
          <Link 
            href="/admin/add-blog"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#ff6b1a] text-black font-bold rounded-full hover:bg-white transition-colors"
          >
            <FiPlus />
            New Blog
          </Link>
        </div>

        {loading ? (
          <div className="text-center text-white/40 py-20">Loading blogs...</div>
        ) : error ? (
          <div className="text-center text-red-500 py-20">{error}</div>
        ) : blogs.length === 0 ? (
          <div className="bg-white/[0.02] border border-white/5 rounded-[2rem] p-12 text-center">
            <h3 className="text-xl font-bold text-white mb-2">No blogs found</h3>
            <p className="text-white/40 mb-6">Start writing your first SEO-optimized blog post.</p>
            <Link 
              href="/admin/add-blog"
              className="inline-flex items-center gap-2 px-6 py-3 bg-white/10 text-white font-bold rounded-full hover:bg-white/20 transition-colors"
            >
              Write Blog
            </Link>
          </div>
        ) : (
          <div className="grid gap-4">
            {blogs.map((blog) => {
              const formattedDate = new Date(blog.created_at).toLocaleDateString();
              return (
                <div 
                  key={blog.id}
                  className="bg-white/[0.02] border border-white/5 rounded-2xl p-6 flex flex-col md:flex-row gap-6 items-start md:items-center justify-between group hover:bg-white/[0.04] transition-colors"
                >
                  <div className="flex items-center gap-6">
                    {blog.image_url ? (
                      <img src={blog.image_url} alt={blog.title} className="w-24 h-24 object-cover rounded-xl bg-black" />
                    ) : (
                      <div className="w-24 h-24 bg-white/5 rounded-xl flex items-center justify-center text-white/20">
                        No Image
                      </div>
                    )}
                    <div>
                      <h3 className="text-xl font-bold text-white mb-1 group-hover:text-[#ff6b1a] transition-colors">
                        <Link href={`/blog/${blog.slug}`} target="_blank">{blog.title}</Link>
                      </h3>
                      <p className="text-white/40 text-sm mb-2">/{blog.slug}</p>
                      <div className="flex gap-4 text-xs font-medium text-white/30">
                        <span suppressHydrationWarning>{formattedDate}</span>
                        <span>•</span>
                        <span>{blog.views || 0} Views</span>
                        <span>•</span>
                        <span>{blog.likes || 0} Likes</span>
                        <span>•</span>
                        <span className={blog.visible ? "text-green-500" : "text-orange-500"}>
                          {blog.visible ? "Published" : "Hidden"}
                        </span>
                      </div>
                    </div>
                  </div>

                <div className="flex items-center gap-2">
                  <Link
                    href={`/admin/blogs/${blog.id}/analytics`}
                    className="p-3 bg-white/5 hover:bg-[#ff6b1a]/10 rounded-xl text-white/60 hover:text-[#ff6b1a] transition-colors"
                    title="View Analytics"
                  >
                    <FiBarChart2 />
                  </Link>
                  <button 
                    onClick={() => toggleVisibility(blog.id, blog.visible)}
                    className="p-3 bg-white/5 hover:bg-white/10 rounded-xl text-white/60 hover:text-white transition-colors"
                    title={blog.visible ? "Hide Blog" : "Publish Blog"}
                  >
                    {blog.visible ? <FiEye /> : <FiEyeOff />}
                  </button>
                  <button 
                    onClick={() => deleteBlog(blog.id)}
                    className="p-3 bg-white/5 hover:bg-red-500/20 rounded-xl text-white/60 hover:text-red-500 transition-colors"
                    title="Delete Blog"
                  >
                    <FiTrash2 />
                  </button>
                </div>
              </div>
            );
          })}
          </div>
        )}
      </div>
  );
}
