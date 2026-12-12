import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Package,
  Handshake,
  MessageSquare,
  ShoppingBag,
  CheckCircle2,
  Bell,
  Heart,
  User,
  Plus,
  Trash2,
  LogOut,
  Wallet,
  ChevronRight,
} from 'lucide-react';
import { apiRequest, formatPaise, formatRelativeDate } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { ListingCard } from '../components/ListingCard';
import { EmptyState } from '../components/EmptyState';

export function DashboardPage() {
  const { user, refreshUser } = useAuth();
  const { data: stats, isLoading } = useQuery({
    queryKey: ['dashboard-overview'],
    queryFn: () => apiRequest<Record<string, number>>('/users/me/dashboard'),
  });
  const { data: meProfile, refetch: refetchProfile } = useQuery({
    queryKey: ['me-profile'],
    queryFn: () => apiRequest<any>('/users/me'),
  });

  const [upiSheetOpen, setUpiSheetOpen] = useState(false);
  const [upiInput, setUpiInput] = useState('');
  const [upiSaving, setUpiSaving] = useState(false);
  const [upiErr, setUpiErr] = useState('');

  const missingUpi = Boolean(meProfile && !String(meProfile.upi_id || '').trim());

  useEffect(() => {
    if (missingUpi) {
      setUpiSheetOpen(true);
    }
  }, [missingUpi]);

  const handlePasteUpi = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) setUpiInput(clip.trim());
    } catch {
      // Clipboard permission denied — user can paste manually
    }
  };

  const handleSaveQuickUpi = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = upiInput.trim();
    if (!/^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/.test(cleaned)) {
      setUpiErr('Enter a valid UPI ID (e.g. name@okaxis or 9876543210@ybl)');
      return;
    }
    setUpiErr('');
    setUpiSaving(true);
    try {
      await apiRequest('/users/me', {
        method: 'PATCH',
        body: JSON.stringify({ upi_id: cleaned }),
      });
      await Promise.all([refetchProfile(), refreshUser()]);
      setUpiSheetOpen(false);
    } catch (err: any) {
      setUpiErr(err.message || 'Could not save UPI ID');
    } finally {
      setUpiSaving(false);
    }
  };

  const cards = [
    { label: 'Active Listings', value: stats?.active_listings ?? 0, to: '/my-listings', icon: Package },
    { label: 'Pending Offers', value: stats?.pending_offers ?? 0, to: '/offers', icon: Handshake },
    { label: 'Unread Messages', value: stats?.unread_messages ?? 0, to: '/messages', icon: MessageSquare },
    { label: 'Active Orders', value: stats?.active_orders ?? 0, to: '/my-orders', icon: ShoppingBag },
    { label: 'Completed Deals', value: stats?.completed_transactions ?? 0, to: '/my-orders', icon: CheckCircle2 },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      {/* Compact, Clean App Top Bar (No Header, No Verbose Description) */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-full bg-[#1B4332] text-white font-semibold text-sm flex items-center justify-center shrink-0">
            {user?.full_name?.charAt(0).toUpperCase()}
          </div>
          <h1 className="text-lg font-bold text-[#1C2420] truncate">
            {user?.full_name}
          </h1>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Link
            to="/saved"
            title="Saved"
            className="p-2 rounded-full bg-white border border-[#E3E8E5] text-[#3C4942] hover:bg-[#F2F7F4]"
          >
            <Heart className="w-4 h-4" />
          </Link>
          <Link
            to="/notifications"
            title="Notifications"
            className="relative p-2 rounded-full bg-white border border-[#E3E8E5] text-[#3C4942] hover:bg-[#F2F7F4]"
          >
            <Bell className="w-4 h-4" />
            {(stats?.unread_notifications ?? 0) > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-amber-500" />
            )}
          </Link>
          <Link
            to="/profile"
            title="Profile & Settings"
            className="p-2 rounded-full bg-white border border-[#E3E8E5] text-[#3C4942] hover:bg-[#F2F7F4]"
          >
            <User className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* Complete Profile UPI Banner if missing */}
      {missingUpi && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-amber-950">Complete your profile — Add UPI ID</p>
            <p className="text-xs text-amber-800 mt-0.5">
              UPI ID is required to receive seller payouts (within 3h–24h).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setUpiSheetOpen(true)}
            className="px-4 py-2 rounded-xl bg-[#1B4332] text-white text-xs font-semibold hover:bg-[#163829]"
          >
            Add UPI ID Now
          </button>
        </div>
      )}

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.label}
              to={c.to}
              className="bg-white rounded-2xl border border-[#E3E8E5] p-4 hover:border-[#2D6A4F]/50 transition"
            >
              <div className="w-8 h-8 rounded-xl bg-[#F2F7F4] text-[#1B4332] flex items-center justify-center mb-2.5">
                <Icon className="w-4 h-4" />
              </div>
              <div className="text-2xl font-extrabold text-[#1C2420]">{isLoading ? '—' : c.value}</div>
              <div className="text-xs text-[#5A6660] mt-0.5">{c.label}</div>
            </Link>
          );
        })}
      </div>

      {/* Quick Sections */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {[
          { to: '/my-listings', title: 'My Listings', desc: 'Manage items you posted', icon: Package },
          { to: '/my-purchases', title: 'Purchases', desc: 'Orders & UPI payments', icon: ShoppingBag },
          { to: '/my-sales', title: 'Sales & Payouts', desc: 'Incoming orders & payouts', icon: Wallet },
        ].map((s) => {
          const Icon = s.icon;
          return (
            <Link
              key={s.to}
              to={s.to}
              className="bg-white rounded-2xl border border-[#E3E8E5] p-4 hover:border-[#1B4332] transition flex items-center gap-3"
            >
              <div className="w-10 h-10 rounded-xl bg-[#F2F7F4] text-[#1B4332] flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-semibold text-sm">{s.title}</h3>
                <p className="text-xs text-[#5A6660] mt-0.5">{s.desc}</p>
              </div>
              <ChevronRight className="w-4 h-4 text-[#9AA59F] shrink-0" />
            </Link>
          );
        })}
      </div>

      {/* Bottom Sheet: Complete Profile — Add UPI ID */}
      {missingUpi && upiSheetOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 space-y-4 shadow-2xl border border-[#E3E8E5]">
            <div className="w-10 h-1 rounded-full bg-[#DCE3DF] mx-auto sm:hidden" />
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#1C2420]">Add your UPI ID</h2>
                <p className="text-xs text-[#5A6660] mt-0.5">
                  Required to complete your profile and receive seller payouts.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUpiSheetOpen(false)}
                className="text-xs text-[#5A6660] hover:text-[#1C2420]"
              >
                Later
              </button>
            </div>

            <div className="rounded-xl bg-[#F2F7F4] border border-[#DCE5DF] p-3.5 text-xs text-[#3C4942] space-y-1.5">
              <p className="font-semibold text-[#1B4332]">Where to find your UPI ID:</p>
              <p>1. Open <strong>GPay, PhonePe, or Paytm</strong> on your phone.</p>
              <p>2. Tap your <strong>profile photo</strong> (top corner).</p>
              <p>3. Copy your UPI ID (e.g. <span className="font-mono">name@okaxis</span> or <span className="font-mono">phone@ybl</span>) and paste it below.</p>
              <a
                href="upi://pay"
                className="inline-block mt-1 text-[#1B4332] font-semibold underline"
              >
                Open UPI App →
              </a>
            </div>

            <form onSubmit={handleSaveQuickUpi} className="space-y-3">
              {upiErr && <p className="text-xs text-red-600">{upiErr}</p>}
              <div>
                <label className="block text-xs font-semibold text-[#1C2420] mb-1">Your UPI ID *</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={upiInput}
                    onChange={(e) => setUpiInput(e.target.value)}
                    placeholder="yourname@okaxis"
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#DCE3DF] text-sm"
                  />
                  <button
                    type="button"
                    onClick={handlePasteUpi}
                    className="px-3.5 py-2.5 rounded-xl border border-[#DCE3DF] bg-[#F7F8F5] text-xs font-semibold text-[#1B4332] hover:bg-[#EEF2F0]"
                  >
                    Paste
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={upiSaving}
                className="w-full py-2.5 rounded-xl bg-[#1B4332] text-white text-sm font-semibold hover:bg-[#163829] disabled:opacity-50"
              >
                {upiSaving ? 'Saving...' : 'Save UPI ID'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export function MyListingsPage() {
  const [status, setStatus] = useState('all');
  const { data: listings = [], isLoading, refetch } = useQuery({
    queryKey: ['my-listings', status],
    queryFn: () => apiRequest<any[]>(`/listings/me/listings?status=${status}`),
  });

  const updateStatus = async (id: string, nextStatus: string) => {
    await apiRequest(`/listings/${id}`, { method: 'PATCH', body: JSON.stringify({ status: nextStatus }) });
    refetch();
  };

  const removeListing = async (id: string) => {
    if (!window.confirm('Remove this listing?')) return;
    await apiRequest(`/listings/${id}`, { method: 'DELETE' });
    refetch();
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold">My Listings</h1>
          <p className="text-sm text-[#5A6660]">Manage all items you have posted on THAROO.</p>
        </div>
        <Link to="/sell" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1B4332] text-white text-sm font-semibold">
          <Plus className="w-4 h-4" /> New Listing
        </Link>
      </div>

      <div className="flex flex-wrap gap-1.5 mb-6 text-xs">
        {['all', 'active', 'pending_approval', 'reserved', 'sold', 'draft', 'expired'].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatus(s)}
            className={`px-3 py-1.5 rounded-lg capitalize font-medium ${
              status === s ? 'bg-[#1B4332] text-white' : 'bg-white border border-[#DCE3DF]'
            }`}
          >
            {s.replace('_', ' ')}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="text-sm text-[#5A6660]">Loading...</div>
      ) : listings.length === 0 ? (
        <EmptyState
          title="No listings in this view"
          description="Publish reusable goods, surplus materials, or free items to start receiving offers."
          action={<Link to="/sell" className="px-4 py-2 rounded-xl bg-[#1B4332] text-white text-sm font-semibold">Publish Listing</Link>}
        />
      ) : (
        <div className="space-y-3">
          {listings.map((l: any) => (
            <div key={l.id} className="bg-white rounded-2xl border border-[#E3E8E5] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize bg-[#F2F7F4] text-[#1B4332]">
                    {String(l.status).replace('_', ' ')}
                  </span>
                  <span className="text-xs text-[#7A8780]">{l.category_name}</span>
                </div>
                <Link to={`/listing/${l.id}`} className="font-semibold text-base hover:text-[#1B4332]">
                  {l.title}
                </Link>
                <p className="text-xs text-[#5A6660] mt-0.5">
                  {l.pricing_type === 'free' ? 'Free' : formatPaise(l.price_paise)} • {l.quantity} {l.measurement_unit} •{' '}
                  {l.view_count} views • {formatRelativeDate(l.created_at)}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                {l.status !== 'active' && l.status !== 'pending_approval' && (
                  <button
                    type="button"
                    onClick={() => updateStatus(l.id, 'active')}
                    className="px-3 py-1.5 rounded-lg bg-[#E6F0EB] text-[#1B4332] text-xs font-semibold"
                  >
                    Activate
                  </button>
                )}
                {l.status === 'active' && (
                  <button
                    type="button"
                    onClick={() => updateStatus(l.id, 'sold')}
                    className="px-3 py-1.5 rounded-lg border border-[#DCE3DF] text-xs font-medium"
                  >
                    Mark Sold
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => removeListing(l.id)}
                  className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                  title="Remove"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function SavedPage() {
  const { data: items = [], isLoading, refetch } = useQuery({
    queryKey: ['my-favourites'],
    queryFn: () => apiRequest<any[]>('/listings/me/favourites'),
  });

  const handleUnfav = async (id: string) => {
    await apiRequest(`/listings/${id}/favourite`, { method: 'POST' });
    refetch();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-1">Saved Items</h1>
      <p className="text-sm text-[#5A6660] mb-6">Listings you bookmarked for quick access.</p>
      {isLoading ? (
        <div className="text-sm text-[#5A6660]">Loading...</div>
      ) : items.length === 0 ? (
        <EmptyState
          title="No saved items yet"
          description="Tap the heart icon on any listing to save it here."
          action={<Link to="/explore" className="px-4 py-2 rounded-xl bg-[#1B4332] text-white text-sm font-semibold">Explore Listings</Link>}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {items.map((item: any) => (
            <ListingCard key={item.id} listing={item} isFavourited onToggleFavourite={handleUnfav} />
          ))}
        </div>
      )}
    </div>
  );
}

export function NotificationsPage() {
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => apiRequest<{ items: any[]; unread_count: number }>('/notifications'),
  });

  const markRead = async (id: string) => {
    await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' });
    refetch();
  };

  const markAll = async () => {
    await apiRequest('/notifications/read-all', { method: 'POST' });
    refetch();
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Notifications</h1>
        </div>
        {(data?.unread_count ?? 0) > 0 && (
          <button type="button" onClick={markAll} className="px-3.5 py-2 rounded-xl border border-[#DCE3DF] bg-white text-xs font-semibold">
            Mark all as read
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="text-sm text-[#5A6660]">Loading...</div>
      ) : (data?.items?.length ?? 0) === 0 ? (
        <EmptyState
          title="No notifications yet"
          icon={<Bell className="w-6 h-6" />}
        />
      ) : (
        <div className="space-y-2.5">
          {data!.items.map((n: any) => (
            <div
              key={n.id}
              onClick={() => !n.is_read && markRead(n.id)}
              className={`bg-white rounded-2xl border p-4 cursor-pointer transition ${
                n.is_read ? 'border-[#E3E8E5]' : 'border-[#1B4332]/40 bg-[#F2F7F4]/60'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-sm text-[#1C2420]">{n.title}</p>
                  <p className="text-xs text-[#3C4942] mt-0.5">{n.body}</p>
                  <div className="mt-2 flex items-center gap-3 text-[11px] text-[#7A8780]">
                    <span>{formatRelativeDate(n.created_at)}</span>
                    {n.whatsapp_status && n.whatsapp_status !== 'skipped' && (
                      <span>WhatsApp: {n.whatsapp_status}</span>
                    )}
                  </div>
                </div>
                {n.link_url && (
                  <Link to={n.link_url} className="text-xs font-semibold text-[#1B4332] hover:underline shrink-0">
                    Open
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ProfileSettingsPage() {
  const { user, refreshUser, logout } = useAuth();
  const [form, setForm] = useState({
    full_name: user?.full_name || '',
    full_address: user?.address?.full_address || '',
    pin_code: user?.address?.pin_code || '',
    district: user?.address?.district || '',
    state: user?.address?.state || 'Kerala',
    upi_id: user?.upi_id || '',
    bank_details: user?.bank_details || '',
  });
  const [prefs, setPrefs] = useState({
    whatsapp_offers: true,
    whatsapp_orders: true,
    whatsapp_payments: true,
    whatsapp_messages: false,
    whatsapp_listings: true,
  });
  const [msg, setMsg] = useState('');

  const { data: prefsData } = useQuery({
    queryKey: ['notification-prefs'],
    queryFn: () => apiRequest<Record<string, number>>('/users/me/notification-preferences'),
  });

  useEffect(() => {
    if (prefsData) {
      setPrefs({
        whatsapp_offers: Boolean(prefsData.whatsapp_offers),
        whatsapp_orders: Boolean(prefsData.whatsapp_orders),
        whatsapp_payments: Boolean(prefsData.whatsapp_payments),
        whatsapp_messages: Boolean(prefsData.whatsapp_messages),
        whatsapp_listings: Boolean(prefsData.whatsapp_listings),
      });
    }
  }, [prefsData]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    await apiRequest('/users/me', { method: 'PATCH', body: JSON.stringify(form) });
    await refreshUser();
    setMsg('Profile updated successfully.');
  };

  const handleSavePrefs = async (next: typeof prefs) => {
    setPrefs(next);
    await apiRequest('/users/me/notification-preferences', { method: 'PATCH', body: JSON.stringify(next) });
  };

  const handleLogoutAll = async () => {
    await apiRequest('/auth/logout-all', { method: 'POST' });
    await logout();
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Profile &amp; Settings</h1>
        <p className="text-sm text-[#5A6660]">Update your contact address, seller payout UPI details, and WhatsApp alerts.</p>
      </div>

      {msg && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{msg}</div>}

      <form onSubmit={handleSaveProfile} className="bg-white rounded-2xl border border-[#E3E8E5] p-6 space-y-4">
        <h2 className="font-semibold text-base">Account &amp; Payout Details</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium mb-1">Full Name</label>
            <input
              type="text"
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3DF] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Mobile Number (Login ID)</label>
            <input type="text" disabled value={user?.mobile_number || ''} className="w-full px-3.5 py-2.5 rounded-xl border border-[#EEF2F0] bg-[#F7F8F5] text-sm text-[#5A6660]" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Email Address (Login ID)</label>
            <input type="text" disabled value={user?.email || ''} className="w-full px-3.5 py-2.5 rounded-xl border border-[#EEF2F0] bg-[#F7F8F5] text-sm text-[#5A6660]" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium mb-1">Full Address</label>
            <textarea
              rows={2}
              value={form.full_address}
              onChange={(e) => setForm({ ...form, full_address: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-[#DCE3DF] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">District</label>
            <input type="text" value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3DF] text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">PIN Code</label>
            <input type="text" maxLength={6} value={form.pin_code} onChange={(e) => setForm({ ...form, pin_code: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3DF] text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Seller Payout UPI ID *</label>
            <input
              type="text"
              required
              value={form.upi_id}
              onChange={(e) => setForm({ ...form, upi_id: e.target.value })}
              placeholder="name@upi"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3DF] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Bank Account Details (optional)</label>
            <input
              type="text"
              value={form.bank_details}
              onChange={(e) => setForm({ ...form, bank_details: e.target.value })}
              placeholder="A/C number, IFSC"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3DF] text-sm"
            />
          </div>
        </div>
        <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#1B4332] text-white text-sm font-semibold">
          Save Changes
        </button>
      </form>

      <div className="bg-white rounded-2xl border border-[#E3E8E5] p-6 space-y-3">
        <h2 className="font-semibold text-base">WhatsApp Notification Preferences</h2>
        <p className="text-xs text-[#5A6660]">Choose which marketplace events send WhatsApp alerts in addition to website notifications.</p>
        {([
          { key: 'whatsapp_offers', label: 'New offers, counteroffers, and offer decisions' },
          { key: 'whatsapp_orders', label: 'New order updates' },
          { key: 'whatsapp_payments', label: 'Payment verification & seller payout updates' },
          { key: 'whatsapp_listings', label: 'Listing approval & moderation notices' },
          { key: 'whatsapp_messages', label: 'New chat messages (batched to avoid spam)' },
        ] as const).map((item) => (
          <label key={item.key} className="flex items-center justify-between py-1.5 text-sm cursor-pointer">
            <span>{item.label}</span>
            <input
              type="checkbox"
              checked={prefs[item.key]}
              onChange={(e) => handleSavePrefs({ ...prefs, [item.key]: e.target.checked })}
            />
          </label>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-red-200 p-6 flex items-center justify-between gap-4">
        <div>
          <h2 className="font-semibold text-sm text-red-700">Session Security</h2>
          <p className="text-xs text-[#5A6660]">Sign out from all browsers and devices where your account is active.</p>
        </div>
        <button
          type="button"
          onClick={handleLogoutAll}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-red-300 text-red-700 text-xs font-semibold hover:bg-red-50"
        >
          <LogOut className="w-4 h-4" /> Logout All Devices
        </button>
      </div>
    </div>
  );
}
