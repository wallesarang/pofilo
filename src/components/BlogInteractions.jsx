"use client";

import { useState, useEffect } from "react";
import { FiHeart, FiMessageSquare } from "react-icons/fi";
import { createClient } from "@supabase/supabase-js";

// Client-side Supabase for real-time and interactions
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

export default function BlogInteractions({ blogId, initialLikes, isFallback, initialComments }) {
  const [likes, setLikes] = useState(initialLikes || 0);
  const [hasLiked, setHasLiked] = useState(false);
  const [comments, setComments] = useState(initialComments || []);
  const [newComment, setNewComment] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [replyTo, setReplyTo] = useState(null);

  useEffect(() => {
    if (localStorage.getItem(`liked_${blogId}`)) {
      setHasLiked(true);
    }
  }, [blogId]);

  // Only fetch if no server-side comments were provided
  useEffect(() => {
    if (isFallback || !supabase || (initialComments && initialComments.length >= 0)) return;

    const fetchComments = async () => {
      const { data } = await supabase
        .from("comments")
        .select("*")
        .eq("blog_id", blogId)
        .order("created_at", { ascending: true });
      if (data) setComments(data);
    };

    fetchComments();
  }, [blogId, isFallback, initialComments]);



  const handleLike = async () => {
    if (hasLiked) return;
    setLikes(prev => prev + 1);
    setHasLiked(true);
    localStorage.setItem(`liked_${blogId}`, 'true');

    if (!isFallback) {
      await fetch(`/api/blogs/${blogId}/like`, { method: 'POST' });
    }
  };

  const submitComment = async (e) => {
    e.preventDefault();
    if (!name.trim() || !newComment.trim() || isSubmitting) return;

    setIsSubmitting(true);



    const commentObj = {
      author_name: name.trim(),
      email: email.trim(),
      content: newComment.trim(),
      parent_id: replyTo,
    };

    if (isFallback) {
      setComments(prev => [...prev, { ...commentObj, id: Math.random().toString(), created_at: new Date().toISOString() }]);
      setNewComment("");
      setReplyTo(null);
      setIsSubmitting(false);
      return;
    }

    try {
      const res = await fetch(`/api/blogs/${blogId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(commentObj)
      });
      if (res.ok) {
        const data = await res.json();
        setComments(prev => [...prev, data]);
        setNewComment("");
        setReplyTo(null);
      } else {
        const errorData = await res.json();
        alert('Error posting comment: ' + (errorData.error || res.statusText));
      }
    } catch (err) {
      console.error(err);
      alert('Error posting comment: ' + err.message);
    }
    
    setIsSubmitting(false);
  };

  // Group comments into parents and replies
  const parentComments = comments.filter(c => !c.parent_id);
  const getReplies = (parentId) => comments.filter(c => c.parent_id === parentId);

  return (
    <div className="space-y-10 mb-10">
      {/* Like Button */}
      <div className="flex items-center gap-4">
        <button 
          onClick={handleLike}
          disabled={hasLiked}
          className={`flex items-center justify-center w-full gap-3 px-6 py-4 rounded-2xl border transition-all ${hasLiked ? 'bg-[#ff6b1a]/15 border-[#ff6b1a]/30 text-[#ff6b1a]' : 'bg-white/[0.03] border-white/10 hover:border-white/20 text-white'}`}
        >
          <FiHeart className={`w-5 h-5 ${hasLiked ? 'fill-current scale-110' : ''} transition-all`} />
          <span className="font-semibold text-lg">{likes} {likes === 1 ? 'Like' : 'Likes'}</span>
        </button>
      </div>

      {/* Comments Section */}
      <div className="bg-[#111] sm:bg-white/[0.03] sm:border sm:border-white/10 p-5 sm:p-8 rounded-3xl -mx-5 sm:mx-0">
        <h3 className="flex items-center gap-3 text-lg md:text-xl font-bold mb-6 text-white">
          <FiMessageSquare />
          Comments ({comments.length})
        </h3>

        {/* Comment List */}
        <div className="space-y-4 mb-10">
          {comments.length === 0 ? (
            <p className="text-white/40 text-sm text-center py-8 bg-black/20 rounded-2xl border border-white/5">No comments yet. Be the first to share your thoughts!</p>
          ) : (
            parentComments.map(comment => {
              // eslint-disable-next-line react-doctor/rendering-hydration-mismatch-time
              const commentDate = new Date(comment.created_at).toLocaleDateString();
              return (
                <div key={comment.id} className="bg-black/40 border border-white/5 rounded-2xl p-5">
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-bold text-white/90 flex items-center gap-2 text-sm md:text-base">
                      {comment.author_name}
                      {comment.is_admin && <span className="bg-[#ff6b1a]/20 text-[#ff6b1a] px-2 py-0.5 rounded text-[10px] uppercase tracking-wider font-bold">Admin</span>}
                    </span>
                    <span className="text-[11px] text-white/40 font-medium" suppressHydrationWarning>
                      {commentDate}
                    </span>
                  </div>
                  <p className={`text-[13px] md:text-sm mb-4 leading-relaxed ${comment.is_admin ? 'text-white/80' : 'text-white/60'}`}>{comment.content}</p>
                  
                  <button 
                    onClick={() => {
                      setReplyTo(comment.id);
                      document.getElementById('mobile-comment-form')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="text-[11px] md:text-xs font-bold text-[#ff6b1a] hover:text-[#ff8c47] transition-colors uppercase tracking-widest"
                  >
                    Reply
                  </button>

                  {/* Replies */}
                  {getReplies(comment.id).map(reply => {
                    // eslint-disable-next-line react-doctor/rendering-hydration-mismatch-time
                    const replyDate = new Date(reply.created_at).toLocaleDateString();
                    return (
                      <div key={reply.id} className="mt-4 pt-4 pl-4 ml-2 border-l-2 border-[#ff6b1a]/40 bg-white/[0.02] py-3 pr-4 rounded-r-2xl">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs md:text-sm font-bold text-white/90 flex items-center gap-2">
                            {reply.author_name}
                            {reply.is_admin && <span className="bg-[#ff6b1a]/20 text-[#ff6b1a] px-2 py-0.5 rounded text-[10px] uppercase tracking-wider font-bold">Admin</span>}
                          </span>
                          <span className="text-[10px] text-white/30 font-medium" suppressHydrationWarning>
                            {replyDate}
                          </span>
                        </div>
                        <p className={`text-[13px] md:text-sm leading-relaxed ${reply.is_admin ? 'text-white/80' : 'text-white/50'}`}>{reply.content}</p>
                      </div>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>

        {/* Comment Form */}
        <form id="mobile-comment-form" onSubmit={submitComment} className="bg-black/30 border border-white/5 rounded-3xl p-5 md:p-8 space-y-6">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-base md:text-lg text-white">{replyTo ? 'Leave a reply' : 'Leave a comment'}</h4>
            {replyTo && (
              <button type="button" onClick={() => setReplyTo(null)} className="text-xs font-bold text-white/50 hover:text-white uppercase tracking-widest">Cancel Reply</button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <input 
                required
                value={name}
                onChange={e => setName(e.target.value)}
                className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3.5 text-sm md:text-base text-white focus:outline-none focus:border-[#ff6b1a]/50 focus:bg-white/[0.05] transition-all"
                placeholder="Your Name *"
              />
            </div>
            <div>
              <input 
                type="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3.5 text-sm md:text-base text-white focus:outline-none focus:border-[#ff6b1a]/50 focus:bg-white/[0.05] transition-all"
                placeholder="Your Email *"
              />
            </div>
          </div>
          <div>
            <textarea 
              required
              value={newComment}
              onChange={e => setNewComment(e.target.value)}
              rows={4}
              className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3.5 text-sm md:text-base text-white focus:outline-none focus:border-[#ff6b1a]/50 focus:bg-white/[0.05] transition-all resize-none"
              placeholder="What do you think? *"
            />
          </div>
          <button 
            type="submit"
            disabled={isSubmitting || !name.trim() || !newComment.trim()}
            className="w-full sm:w-auto px-8 py-3.5 md:py-4 bg-[#ff6b1a] text-black text-sm md:text-base font-black rounded-xl hover:bg-[#ff8c42] disabled:opacity-50 disabled:cursor-not-allowed transition-all uppercase tracking-widest flex justify-center"
          >
            {isSubmitting ? 'Posting...' : 'Post Comment'}
          </button>
        </form>
      </div>
    </div>
  );
}
