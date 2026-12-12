'use client';
import { useState, useEffect } from 'react';
import { FiHeart, FiMessageSquare, FiSend, FiEye, FiCornerDownRight } from 'react-icons/fi';
import { createClient } from '@supabase/supabase-js';
import ShareButton from './ShareButton';

const supabase = (() => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && key ? createClient(url, key) : null;
})();

export default function BlogSidebar({ blogId, initialLikes, initialComments, title, slug, views }) {
  const [likes, setLikes]       = useState(initialLikes || 0);
  const [hasLiked, setHasLiked] = useState(false);
  const [comments, setComments] = useState(initialComments || []);
  const [showForm, setShowForm] = useState(false);
  const [name, setName]         = useState('');
  const [email, setEmail]       = useState('');
  const [text, setText]         = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [replyTo, setReplyTo]   = useState(null);

  useEffect(() => {
    if (localStorage.getItem(`liked_${blogId}`)) {
      setHasLiked(true);
    }
    // Intentionally removed local storage caching
  }, [blogId]);

  const handleLike = async () => {
    if (hasLiked) return;
    setLikes(p => p + 1);
    setHasLiked(true);
    localStorage.setItem(`liked_${blogId}`, 'true');
    await fetch(`/api/blogs/${blogId}/like`, { method: 'POST' });
  };

  const submitComment = async (e) => {
    e.preventDefault();
    if (!name.trim() || !text.trim() || submitting) return;
    setSubmitting(true);
    
    // Intentionally removed local storage caching
    const obj = {
      author_name: name.trim(),
      email: email.trim(),
      content: text.trim(),
      parent_id: replyTo,
    };

    try {
      const res = await fetch(`/api/blogs/${blogId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(obj)
      });
      if (res.ok) {
        const newComment = await res.json();
        setComments(prev => [...prev, newComment]);
        setText('');
        setShowForm(false);
        setReplyTo(null);
      } else {
        const errorData = await res.json();
        alert('Error posting comment: ' + (errorData.error || res.statusText));
      }
    } catch (err) {
      console.error(err);
      alert('Error posting comment: ' + err.message);
    }
    setSubmitting(false);
  };

  // Group comments into parents and replies
  const parentComments = comments.filter(c => !c.parent_id);
  const getReplies = (parentId) => comments.filter(c => c.parent_id === parentId);

  return (
    <div className="space-y-3">
      {/* Actions card */}
      <div className="bg-white/[0.03] border border-white/8 rounded-2xl p-5">
        <div className="flex items-center gap-2 text-white/25 text-xs mb-5 pb-4 border-b border-white/5">
          <FiEye size={12} />
          <span>{(views || 0).toLocaleString()} views</span>
        </div>

        <button
          onClick={handleLike}
          disabled={hasLiked}
          className={`w-full flex items-center justify-center gap-2.5 py-3 rounded-xl text-sm font-semibold transition-all mb-3 ${
            hasLiked
              ? 'bg-[#ff6b1a]/15 text-[#ff6b1a] border border-[#ff6b1a]/30'
              : 'bg-white/5 text-white/55 border border-white/10 hover:bg-white/8 hover:text-white hover:border-white/20 active:scale-95'
          }`}
        >
          <FiHeart className={`w-4 h-4 transition-all ${hasLiked ? 'fill-current scale-110' : ''}`} />
          <span>{likes} {likes === 1 ? 'Like' : 'Likes'}</span>
        </button>

        <div className="flex justify-center">
          <ShareButton title={title} slug={slug} />
        </div>
      </div>

      {/* Comments card */}
      <div className="bg-white/[0.03] border border-white/8 rounded-2xl overflow-hidden flex flex-col max-h-[600px]">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/5 shrink-0">
          <div className="flex items-center gap-2 text-sm font-semibold text-white/65">
            <FiMessageSquare size={13} />
            <span>Comments</span>
            <span className="text-white/25 text-xs font-normal">({comments.length})</span>
          </div>
          <button
            onClick={() => {
              setShowForm(v => !v);
              setReplyTo(null);
            }}
            className={`text-xs font-semibold px-3 py-1 rounded-lg transition-colors ${
              showForm
                ? 'text-white/35 hover:text-white/55'
                : 'text-[#ff6b1a] hover:text-[#ff8c47]'
            }`}
          >
            {showForm ? 'Cancel' : '+ Write'}
          </button>
        </div>

        {showForm && (
          <form onSubmit={submitComment} className="px-5 py-4 border-b border-white/5 space-y-2.5 bg-black/20 shrink-0">
            {replyTo && (
              <div className="text-xs text-[#ff6b1a] mb-2 flex justify-between items-center">
                <span>Replying to comment...</span>
                <button type="button" onClick={() => setReplyTo(null)} className="text-white/40 hover:text-white">Cancel</button>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Name *"
                className="w-full bg-white/5 border border-white/8 rounded-lg px-3 py-2 text-sm text-white placeholder-white/20 focus:outline-none focus:border-[#ff6b1a]/40 transition-colors"
              />
              <input
                type="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="Email *"
                className="w-full bg-white/5 border border-white/8 rounded-lg px-3 py-2 text-sm text-white placeholder-white/20 focus:outline-none focus:border-[#ff6b1a]/40 transition-colors"
              />
            </div>
            <textarea
              required
              value={text}
              onChange={e => setText(e.target.value)}
              rows={3}
              placeholder="What do you think?"
              className="w-full bg-white/5 border border-white/8 rounded-lg px-3 py-2 text-sm text-white placeholder-white/20 focus:outline-none focus:border-[#ff6b1a]/40 transition-colors resize-none leading-relaxed"
            />
            <button
              type="submit"
              disabled={submitting || !name.trim() || !text.trim()}
              className="flex items-center gap-2 px-4 py-2 bg-[#ff6b1a] text-white text-xs font-bold rounded-lg hover:bg-[#e55a0f] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <FiSend size={11} />
              {submitting ? 'Posting…' : 'Post Comment'}
            </button>
          </form>
        )}

        <div className="overflow-y-auto flex-1">
          {comments.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <p className="text-white/20 text-xs">No comments yet.</p>
              <p className="text-white/12 text-[10px] mt-1">Be the first to share your thoughts!</p>
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {parentComments.map((c) => {
                // eslint-disable-next-line react-doctor/rendering-hydration-mismatch-time
                const commentDate = new Date(c.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                return (
                  <div key={c.id} className="px-5 py-4">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-semibold text-white/75 flex items-center gap-1.5">
                        {c.author_name}
                        {c.is_admin && <span className="bg-[#ff6b1a]/20 text-[#ff6b1a] px-1.5 py-0.5 rounded text-[9px] uppercase tracking-wider">Admin</span>}
                      </span>
                      <span className="text-[10px] text-white/20" suppressHydrationWarning>
                        {commentDate}
                      </span>
                    </div>
                    <p className={`text-xs leading-relaxed mb-2 ${c.is_admin ? 'text-white/70' : 'text-white/50'}`}>{c.content}</p>
                    
                    <button 
                      onClick={() => {
                        setReplyTo(c.id);
                        setShowForm(true);
                      }}
                      className="text-[10px] text-[#ff6b1a] hover:text-white transition-colors"
                    >
                      Reply
                    </button>

                    {/* Replies */}
                    {getReplies(c.id).map(reply => {
                      // eslint-disable-next-line react-doctor/rendering-hydration-mismatch-time
                      const replyDate = new Date(reply.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                      return (
                        <div key={reply.id} className="mt-3 pl-3 ml-2 border-l-2 border-[#ff6b1a]/30 bg-white/[0.02] py-2 pr-2 rounded-r-lg">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[11px] font-semibold text-white/60 flex items-center gap-1.5">
                              {reply.author_name}
                              {reply.is_admin && <span className="bg-[#ff6b1a]/20 text-[#ff6b1a] px-1.5 py-0.5 rounded text-[9px] uppercase tracking-wider">Admin</span>}
                            </span>
                            <span className="text-[9px] text-white/20" suppressHydrationWarning>
                              {replyDate}
                            </span>
                          </div>
                          <p className={`text-[11px] leading-relaxed ${reply.is_admin ? 'text-white/70' : 'text-white/40'}`}>{reply.content}</p>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
