"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { FiArrowLeft, FiMonitor, FiSmartphone, FiTablet, FiGlobe, FiMail, FiSearch, FiShare2, FiExternalLink } from "react-icons/fi";

const SOURCE_ICON = {
  email:    <FiMail   size={14} />, 
  social:   <FiShare2 size={14} />, 
  search:   <FiSearch size={14} />, 
  direct:   <FiGlobe  size={14} />, 
  referral: <FiExternalLink size={14} />,
};
const SOURCE_COLOR = {
  email:    "text-blue-400   bg-blue-400/10",
  social:   "text-pink-400   bg-pink-400/10",
  search:   "text-green-400  bg-green-400/10",
  direct:   "text-white/50   bg-white/5",
  referral: "text-orange-400 bg-orange-400/10",
};
function getDeviceIcon(dev) {
  const d = (dev || '').toLowerCase();
  if (d.includes('ipad') || d.includes('tablet')) return <FiTablet size={14} />;
  if (
    d.includes('iphone') || 
    d.includes('mobile') || 
    d.includes('samsung') || 
    d.includes('xiaomi') || 
    d.includes('realme') || 
    d.includes('oneplus') || 
    d.includes('oppo') || 
    d.includes('vivo') || 
    d.includes('pixel') || 
    d.includes('huawei') || 
    d.includes('motorola') || 
    d.includes('asus')
  ) {
    return <FiSmartphone size={14} />;
  }
  return <FiMonitor size={14} />;
}


function StatBar({ label, value, total, color = "bg-[#ff6b1a]" }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div className="mb-3">
      <div className="flex justify-between text-sm mb-1">
        <span className="text-white/70">{label}</span>
        <span className="text-white/50">{value} <span className="text-white/30 text-xs">({pct}%)</span></span>
      </div>
      <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
        <div className={`h-full ${color} rounded-full transition-all duration-700`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export default function BlogAnalyticsPage() {
  const { id } = useParams();
  const [data, setData]       = useState(null);
  const [blog, setBlog]       = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    Promise.all([
      fetch(`/api/blogs/${id}/view`).then(r => r.json()),
      fetch(`/api/blogs`).then(r => r.json()).then(list => list.find(b => b.id === id)),
    ]).then(([analytics, blogData]) => {
      setData(analytics);
      setBlog(blogData);
    }).finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-2 border-[#ff6b1a] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const total = data?.total || 0;

  return (
    <div className="max-w-5xl mx-auto p-6 md:p-10 pb-24">
      <Link href="/admin/blogs" className="inline-flex items-center gap-2 text-white/40 hover:text-white transition-colors mb-8">
        <FiArrowLeft size={16} />
        <span className="text-sm uppercase tracking-wider font-medium">Back to Blogs</span>
      </Link>

      {blog && (
        <div className="mb-10">
          <p className="text-[#ff6b1a] text-xs uppercase tracking-widest mb-2">Blog Analytics</p>
          <h1 className="text-2xl md:text-3xl font-bold leading-tight">{blog.title}</h1>
          <p className="text-white/30 text-sm mt-1">/{blog.slug}</p>
        </div>
      )}

      {/* Top Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
        {[
          { label: "Total Views",  value: blog?.views || 0,  sub: "all time" },
          { label: "Total Likes",  value: blog?.likes || 0,  sub: "all time" },
          { label: "Countries",    value: Object.keys(data?.byCountry || {}).length, sub: "reached" },
          { label: "From Email",   value: data?.bySource?.email || 0, sub: "newsletter clicks" },
        ].map(s => (
          <div key={s.label} className="bg-white/[0.02] border border-white/5 rounded-2xl p-5">
            <p className="text-3xl font-bold text-white">{s.value}</p>
            <p className="text-xs text-white/40 mt-1 uppercase tracking-wider">{s.label}</p>
            <p className="text-[10px] text-white/20 mt-0.5">{s.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 mb-10">
        {/* Traffic Source */}
        <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-6">
          <h2 className="text-sm font-bold uppercase tracking-wider text-white/40 mb-5">Traffic Source</h2>
          {total === 0 ? (
            <p className="text-white/20 text-sm">No data yet</p>
          ) : (
            Object.entries(data?.bySource || {})
              .sort((a, b) => b[1] - a[1])
              .map(([src, count]) => (
                <StatBar key={src} label={
                  <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs ${SOURCE_COLOR[src] || "text-white/50 bg-white/5"}`}>
                    {SOURCE_ICON[src] || <FiGlobe size={12} />} {src}
                  </span>
                } value={count} total={total} />
              ))
          )}
        </div>

        {/* Device */}
        <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-6">
          <h2 className="text-sm font-bold uppercase tracking-wider text-white/40 mb-5">Device Type</h2>
          {total === 0 ? (
            <p className="text-white/20 text-sm">No data yet</p>
          ) : (
            Object.entries(data?.byDevice || {})
              .sort((a, b) => b[1] - a[1])
              .map(([dev, count]) => (
                <StatBar key={dev} label={
                  <span className="inline-flex items-center gap-1.5 text-white/60">
                    {getDeviceIcon(dev)} {dev}
                  </span>
                } value={count} total={total} color="bg-white/30" />
              ))
          )}
        </div>

        {/* Country */}
        <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-6">
          <h2 className="text-sm font-bold uppercase tracking-wider text-white/40 mb-5">Top Countries</h2>
          {Object.keys(data?.byCountry || {}).length === 0 ? (
            <p className="text-white/20 text-sm">No location data yet<br /><span className="text-[10px] text-white/10">(Only available in production)</span></p>
          ) : (
            Object.entries(data?.byCountry || {})
              .sort((a, b) => b[1] - a[1])
              .slice(0, 8)
              .map(([country, count]) => (
                <StatBar key={country} label={country || "Unknown"} value={count} total={total} color="bg-emerald-500/60" />
              ))
          )}
        </div>

        {/* Continent */}
        <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-6">
          <h2 className="text-sm font-bold uppercase tracking-wider text-white/40 mb-5">Top Continents</h2>
          {Object.keys(data?.byContinent || {}).length === 0 ? (
            <p className="text-white/20 text-sm">No continent data yet</p>
          ) : (
            Object.entries(data?.byContinent || {})
              .sort((a, b) => b[1] - a[1])
              .slice(0, 8)
              .map(([continent, count]) => (
                <StatBar key={continent} label={continent || "Unknown"} value={count} total={total} color="bg-blue-500/60" />
              ))
          )}
        </div>

        {/* State / Region */}
        <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-6">
          <h2 className="text-sm font-bold uppercase tracking-wider text-white/40 mb-5">Top States</h2>
          {Object.keys(data?.byState || {}).length === 0 ? (
            <p className="text-white/20 text-sm">No state data yet<br /><span className="text-[10px] text-white/10">(Only available in production)</span></p>
          ) : (
            Object.entries(data?.byState || {})
              .sort((a, b) => b[1] - a[1])
              .slice(0, 8)
              .map(([state, count]) => (
                <StatBar key={state} label={state || "Unknown"} value={count} total={total} color="bg-violet-500/60" />
              ))
          )}
        </div>
      </div>

      {/* Recent Views */}
      <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-6">
        <h2 className="text-sm font-bold uppercase tracking-wider text-white/40 mb-5">Recent Views</h2>
        {(data?.recent || []).length === 0 ? (
          <p className="text-white/20 text-sm">No views logged yet</p>
        ) : (
          <div className="space-y-2">
            {(data?.recent || []).map((v, i) => {
              // eslint-disable-next-line react-doctor/rendering-hydration-mismatch-time
              const formattedDate = new Date(v.viewed_at).toLocaleString();
              return (
                <div key={i} className="flex items-center gap-3 text-sm py-2 border-b border-white/5 last:border-0">
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs ${SOURCE_COLOR[v.source] || "text-white/50 bg-white/5"}`}>
                    {SOURCE_ICON[v.source]} {v.source}
                  </span>
                  <span className="text-white/40 flex items-center gap-1">
                    {getDeviceIcon(v.device_type)} {v.device_type}
                  </span>
                  {(v.country || v.state) && (
                    <span className="text-white/30 text-xs">
                      {[v.country, v.state].filter(Boolean).join(" · ")}
                    </span>
                  )}
                  <span className="ml-auto text-white/20 text-xs" suppressHydrationWarning>{formattedDate}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
