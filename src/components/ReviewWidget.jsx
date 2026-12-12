"use client";
import React, { useState, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/* ── Clean SVG Icons (no external icon dependencies) ── */
function StarSvg({ filled = true, className = "w-3.5 h-3.5" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={filled ? "0" : "1.8"}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  );
}

function XSvg({ className = "w-3 h-3" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function CheckSvg({ className = "w-5 h-5" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function getOrCreateDeviceId() {
  if (typeof window === "undefined") return "";
  try {
    let id = localStorage.getItem("sarang_device_id");
    if (!id) {
      id =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : "dev_" + Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
      localStorage.setItem("sarang_device_id", id);
      document.cookie = `sarang_device_id=${id}; path=/; max-age=31536000; SameSite=Lax`;
    }
    return id;
  } catch {
    return "";
  }
}

export default function ReviewWidget() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const [isScrolling, setIsScrolling] = useState(false);
  const [deviceId, setDeviceId] = useState("");
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [name, setName] = useState("");
  const [content, setContent] = useState("");
  const [status, setStatus] = useState("idle"); // idle | loading | success | already_submitted
  const [errorMessage, setErrorMessage] = useState("");
  const [existingReview, setExistingReview] = useState(null);

  const scrollTimerRef = useRef(null);

  const isAdminPage = pathname?.startsWith("/admin");

  // Load session dismissal & device ID
  useEffect(() => {
    if (isAdminPage) return;

    try {
      if (sessionStorage.getItem("sarang_review_dismissed") === "true") {
        setIsDismissed(true);
      }
      const cached = localStorage.getItem("sarang_user_review");
      if (cached) {
        setExistingReview(JSON.parse(cached));
      }
    } catch {}

    const id = getOrCreateDeviceId();
    setDeviceId(id);
  }, [isAdminPage]);

  // Hide while scrolling, reappear when scrolling stops
  useEffect(() => {
    if (isAdminPage || isDismissed) return;

    const onScroll = () => {
      setIsScrolling(true);
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
      scrollTimerRef.current = setTimeout(() => {
        setIsScrolling(false);
      }, 450);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    };
  }, [isAdminPage, isDismissed]);

  // Check remote status when modal opens
  useEffect(() => {
    if (!isOpen || !deviceId || existingReview) return;

    let active = true;
    fetch(`/api/reviews/check?deviceId=${encodeURIComponent(deviceId)}`)
      .then((res) => (res.ok ? res.json() : { alreadyReviewed: false }))
      .then((data) => {
        if (!active) return;
        if (data.alreadyReviewed && data.review) {
          setExistingReview(data.review);
          try {
            localStorage.setItem("sarang_user_review", JSON.stringify(data.review));
          } catch {}
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [isOpen, deviceId, existingReview]);

  // Close on Escape key
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape" && isOpen) setIsOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen]);

  if (isAdminPage || isDismissed) return null;

  const handleDismiss = () => {
    setIsDismissed(true);
    try {
      sessionStorage.setItem("sarang_review_dismissed", "true");
    } catch {}
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage("");

    if (!name.trim()) {
      setErrorMessage("Please enter your name.");
      return;
    }
    if (!content.trim() || content.trim().length < 3) {
      setErrorMessage("Please write at least 3 characters.");
      return;
    }

    setStatus("loading");

    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          author: name.trim(),
          content: content.trim(),
          rating,
          deviceId,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (res.status === 409 || data.alreadyReviewed) {
          const past = data.review || {
            author: name.trim(),
            rating,
            content: content.trim(),
            createdAt: new Date().toISOString(),
          };
          setExistingReview(past);
          try {
            localStorage.setItem("sarang_user_review", JSON.stringify(past));
          } catch {}
          setStatus("already_submitted");
          setErrorMessage(data.error || "You have already submitted a review from this device.");
          return;
        }
        throw new Error(data.error || "Failed to submit review.");
      }

      const submitted = {
        author: name.trim(),
        content: content.trim(),
        rating,
        createdAt: new Date().toISOString(),
      };
      setExistingReview(submitted);
      try {
        localStorage.setItem("sarang_user_review", JSON.stringify(submitted));
      } catch {}

      setStatus("success");
    } catch (err) {
      setErrorMessage(err.message || "Failed to submit. Please try again.");
      setStatus("idle");
    }
  };

  const activeStars = hoverRating || rating;

  return (
    <>
      {/* ── Compact Floating Pill (Bottom-Right, Hides on Scroll, With X button) ── */}
      <aside
        aria-label="Review widget"
        className={`fixed bottom-5 right-5 z-40 transition-all duration-300 ${
          isScrolling ? "opacity-0 translate-y-3 pointer-events-none" : "opacity-100 translate-y-0"
        }`}
      >
        <div className="review-pill-clean flex items-center rounded-full text-white text-xs select-none">
          {/* Main button to open modal */}
          <button
            type="button"
            onClick={() => {
              setIsOpen(true);
              setErrorMessage("");
            }}
            className="flex items-center gap-1.5 pl-3 pr-2 py-1.5 hover:text-white/90 text-white/80 transition-colors focus:outline-none"
            aria-label={existingReview ? "View your review" : "Write a review"}
          >
            <StarSvg filled={true} className="w-3.5 h-3.5 text-amber-400" />
            <span className="font-medium tracking-tight">
              {existingReview ? "Your review" : "Review"}
            </span>
          </button>

          {/* Divider */}
          <span className="w-px h-3.5 bg-white/10" aria-hidden="true" />

          {/* Dismiss 'X' button */}
          <button
            type="button"
            onClick={handleDismiss}
            className="pl-1.5 pr-2.5 py-1.5 text-white/40 hover:text-white transition-colors focus:outline-none"
            title="Dismiss"
            aria-label="Dismiss review widget"
          >
            <XSvg className="w-3 h-3" />
          </button>
        </div>
      </aside>

      {/* ── Simple, Matte Modal Overlay ── */}
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="review-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsOpen(false);
          }}
        >
          <div className="review-modal-clean relative w-full max-w-[390px] rounded-xl p-5 md:p-6 text-white">
            {/* Close Button */}
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="absolute top-3.5 right-3.5 p-1 text-white/40 hover:text-white rounded-md transition-colors"
              aria-label="Close modal"
            >
              <XSvg className="w-4 h-4" />
            </button>

            {/* ── Case 1: Successfully Submitted ── */}
            {status === "success" ? (
              <div className="text-center py-4">
                <div className="w-10 h-10 mx-auto mb-3 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white">
                  <CheckSvg className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-semibold text-white mb-1">
                  Thank you, {name}!
                </h3>
                <p className="text-xs text-white/60 mb-4 leading-relaxed">
                  Your review has been received and saved.
                </p>
                <div className="flex justify-center gap-1 mb-5 text-amber-400">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <StarSvg
                      key={s}
                      filled={s <= rating}
                      className="w-4 h-4"
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="review-btn-primary w-full py-2 rounded-lg text-xs font-semibold"
                >
                  Done
                </button>
              </div>
            ) : existingReview || status === "already_submitted" ? (
              /* ── Case 2: Already Reviewed ── */
              <div className="py-1">
                <div className="flex items-center gap-2 mb-3">
                  <StarSvg filled={true} className="w-4 h-4 text-amber-400" />
                  <h3 className="text-sm font-semibold text-white">
                    Review already submitted
                  </h3>
                </div>

                <div className="p-3 rounded-lg bg-white/[0.03] border border-white/10 mb-3 text-xs">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-medium text-white">
                      {existingReview?.author || "Your Submission"}
                    </span>
                    <div className="flex gap-0.5 text-amber-400">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <StarSvg
                          key={s}
                          filled={s <= (existingReview?.rating || 5)}
                          className="w-3 h-3"
                        />
                      ))}
                    </div>
                  </div>
                  {existingReview?.content && (
                    <p className="text-white/70 italic text-[11px] leading-relaxed">
                      "{existingReview.content}"
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="w-full py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-medium transition-colors"
                >
                  Close
                </button>
              </div>
            ) : (
              /* ── Case 3: Review Form ── */
              <form onSubmit={handleSubmit} className="space-y-3 pt-1">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Leave a review
                  </h3>
                  <p className="text-[11px] text-white/50">
                    Quick feedback on working with Sarang
                  </p>
                </div>

                {errorMessage && (
                  <p className="text-[11px] text-red-400 bg-red-500/10 border border-red-500/20 px-2.5 py-1.5 rounded">
                    {errorMessage}
                  </p>
                )}

                {/* Rating Stars */}
                <div className="py-2 border-y border-white/5 flex items-center justify-between">
                  <span className="text-[11px] text-white/60">Rating</span>
                  <div
                    className="flex items-center gap-1"
                    onMouseLeave={() => setHoverRating(0)}
                  >
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        onMouseEnter={() => setHoverRating(star)}
                        className="p-1 text-white/30 hover:text-amber-400 focus:outline-none transition-colors"
                        aria-label={`${star} star`}
                      >
                        <StarSvg
                          filled={star <= activeStars}
                          className={`w-4 h-4 ${
                            star <= activeStars ? "text-amber-400" : "text-white/20"
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                {/* Name */}
                <div>
                  <label htmlFor="rev-name" className="block text-[11px] text-white/60 mb-1">
                    Name *
                  </label>
                  <input
                    id="rev-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    maxLength={60}
                    required
                    className="review-input-clean w-full px-2.5 py-1.5 rounded-lg text-xs text-white placeholder-white/25 focus:outline-none"
                  />
                </div>

                {/* Content */}
                <div>
                  <label htmlFor="rev-msg" className="block text-[11px] text-white/60 mb-1">
                    Review *
                  </label>
                  <textarea
                    id="rev-msg"
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Write your review here..."
                    maxLength={400}
                    rows={3}
                    required
                    className="review-input-clean w-full px-2.5 py-1.5 rounded-lg text-xs text-white placeholder-white/25 focus:outline-none resize-none"
                  />
                </div>

                {/* Submit */}
                <button
                  type="submit"
                  disabled={status === "loading"}
                  className="review-btn-primary w-full py-2 rounded-lg text-xs font-semibold mt-1 transition-all disabled:opacity-50"
                >
                  {status === "loading" ? "Submitting..." : "Submit review"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
