'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function AdminCommentsPage() {
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [replyText, setReplyText] = useState('');
  const [replyingTo, setReplyingTo] = useState(null);
  const router = useRouter();

  useEffect(() => {
    fetchComments();
  }, []);

  const fetchComments = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/comments');
      if (res.status === 401) {
        router.push('/admin/login');
        return;
      }
      if (!res.ok) throw new Error('Failed to fetch comments');
      const data = await res.json();
      setComments(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const deleteComment = async (id) => {
    if (!confirm('Are you sure you want to delete this comment?')) return;
    
    try {
      const res = await fetch(`/api/admin/comments/${id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        fetchComments();
      } else {
        alert('Failed to delete comment');
      }
    } catch (e) {
      console.error(e);
      alert('Error deleting comment');
    }
  };

  const submitReply = async (parentId, blogId) => {
    if (!replyText.trim()) return;

    try {
      const res = await fetch(`/api/blogs/${blogId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          author_name: 'Admin - Sarang',
          email: 'sarangwalle@gmail.com',
          content: replyText,
          parent_id: parentId,
          is_admin: true
        })
      });

      if (res.ok) {
        setReplyText('');
        setReplyingTo(null);
        fetchComments();
      } else {
        alert('Failed to send reply');
      }
    } catch (e) {
      console.error(e);
      alert('Error sending reply');
    }
  };

  return (
    <div className="p-8">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-white">Comments</h1>
          <p className="text-white/40 mt-1">Manage and reply to blog comments</p>
        </div>
      </div>

      <div className="bg-[#111] rounded-2xl border border-white/5 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-white/50">Loading comments...</div>
        ) : comments.length === 0 ? (
          <div className="p-8 text-center text-white/50">No comments found.</div>
        ) : (
          <div className="divide-y divide-white/5">
            {comments.map((comment) => {
              const formattedDate = new Date(comment.created_at).toLocaleString();
              return (
                <div key={comment.id} className="p-6 hover:bg-white/[0.02] transition-colors">
                  <div className="flex justify-between items-start gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-1">
                        <span className="font-semibold text-white flex items-center gap-2">
                          {comment.author_name}
                          {comment.is_admin && <span className="text-[10px] uppercase tracking-wider bg-[#ff6b1a]/20 text-[#ff6b1a] px-2 py-0.5 rounded-full">Admin</span>}
                        </span>
                        <span className="text-white/30 text-sm" suppressHydrationWarning>{formattedDate}</span>
                      </div>
                    {comment.email && (
                      <div className="text-sm text-white/40 mb-3">{comment.email}</div>
                    )}
                    
                    {comment.parent_id && (
                      <div className="text-xs text-white/30 bg-white/5 p-2 rounded mb-2 border-l-2 border-white/20">
                        In reply to another comment...
                      </div>
                    )}
                    
                    <p className="text-white/80 whitespace-pre-wrap">{comment.content}</p>
                    
                    <div className="mt-3 flex items-center gap-2 text-sm text-[#ff6b1a]">
                      <span>On blog: {comment.blogs?.title || comment.blog_id}</span>
                    </div>

                    {replyingTo === comment.id ? (
                      <div className="mt-4 bg-black/40 p-4 rounded-xl border border-white/10">
                        <textarea
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder="Type your admin reply..."
                          className="w-full bg-[#1a1a1a] border border-white/10 rounded-lg px-4 py-3 text-white placeholder-white/30 focus:outline-none focus:border-[#ff6b1a]/50 min-h-[100px] mb-3"
                        />
                        <div className="flex gap-2 justify-end">
                          <button
                            onClick={() => { setReplyingTo(null); setReplyText(''); }}
                            className="px-4 py-2 text-sm text-white/50 hover:text-white"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={() => submitReply(comment.id, comment.blog_id)}
                            className="px-4 py-2 text-sm bg-[#ff6b1a] text-black font-semibold rounded-lg hover:bg-[#ff8533]"
                          >
                            Send Reply
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-4 flex gap-4">
                        <button
                          onClick={() => setReplyingTo(comment.id)}
                          className="text-sm text-white/40 hover:text-[#ff6b1a] transition-colors flex items-center gap-1"
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 10 20 15 15 20"></polyline><path d="M4 4v7a4 4 0 0 0 4 4h12"></path></svg>
                          Reply
                        </button>
                        <button
                          onClick={() => deleteComment(comment.id)}
                          className="text-sm text-white/40 hover:text-red-400 transition-colors"
                        >
                          Delete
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
      </div>
    </div>
  );
}
