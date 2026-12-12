"use client";
import { useState } from "react";
import { FiShare2, FiLink, FiTwitter, FiCheck } from "react-icons/fi";
import { FaWhatsapp } from "react-icons/fa";

export default function ShareButton({ title, slug }) {
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false);

  const url = `https://5araang.in/blog/${slug}`;
  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(title);

  const copyLink = async () => {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const nativeShare = async () => {
    if (navigator.share) {
      await navigator.share({ title, url }).catch(() => {});
    } else {
      setOpen(v => !v);
    }
  };

  return (
    <div className="relative">
      <button
        onClick={nativeShare}
        className="flex items-center gap-2 px-5 py-2.5 rounded-full border border-white/15 text-white/60 hover:text-white hover:border-white/40 transition-all text-sm font-medium"
      >
        <FiShare2 size={15} />
        Share
      </button>

      {/* Fallback dropdown for desktop */}
      {open && (
        <div className="absolute bottom-full mb-3 left-0 bg-[#111] border border-white/10 rounded-2xl p-3 flex flex-col gap-1 min-w-[200px] shadow-2xl z-50">
          <button
            onClick={copyLink}
            className="flex items-center gap-3 px-4 py-2.5 rounded-xl hover:bg-white/5 text-white/70 hover:text-white transition-colors text-sm text-left"
          >
            {copied ? <FiCheck size={15} className="text-green-500" /> : <FiLink size={15} />}
            {copied ? "Copied!" : "Copy Link"}
          </button>
          <a
            href={`https://twitter.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 px-4 py-2.5 rounded-xl hover:bg-white/5 text-white/70 hover:text-white transition-colors text-sm"
          >
            <FiTwitter size={15} />
            Share on X
          </a>
          <a
            href={`https://wa.me/?text=${encodedTitle}%20${encodedUrl}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 px-4 py-2.5 rounded-xl hover:bg-white/5 text-white/70 hover:text-white transition-colors text-sm"
          >
            <FaWhatsapp size={15} />
            Share on WhatsApp
          </a>
        </div>
      )}
    </div>
  );
}
